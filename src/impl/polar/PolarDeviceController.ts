import koffi from 'koffi'
import {
    CharacteristicCallbacks,
    ClockRegressor,
    LslOutlet,
    LslStreamOutlet,
    WindowedClockRegressor,
} from '@neurodevs/node-lsl'

import {
    DeviceControllerBle,
    DeviceControllerBleConstructorOptions,
    DeviceControllerBleOptions,
    Resolve,
} from '../../types.js'
import AbstractDeviceControllerBle from '../abstract/AbstractDeviceControllerBle.js'

export default class PolarDeviceController
    extends AbstractDeviceControllerBle
    implements DeviceControllerBle
{
    public static Class?: PolarControllerConstructor
    public static fallbackDeviceCounter = 1

    public readonly deviceName: PolarDeviceModel

    private readonly ecgOutlet?: LslOutlet
    private readonly accelOutlet?: LslOutlet
    private readonly heartRateOutlet?: LslOutlet
    private readonly rtorOutlet?: LslOutlet

    private clocks = new Map<PolarDataStream, StrapClock>()

    private static readonly heartRateUuid = '2A37'
    private static readonly controlUuid = 'FB005C81-02E7-F387-1CAD-8ACD2D8DF0C8'
    private static readonly dataUuid = 'FB005C82-02E7-F387-1CAD-8ACD2D8DF0C8'

    private static readonly rtorUnitsPerSec = 1024

    private static readonly startOpCode = 2
    private static readonly stopOpCode = 3
    private static readonly replyCode = 0xf0
    private static readonly successStatus = 0
    private static readonly alreadyStartedStatus = 6

    private static readonly frameHeaderLength = 10

    // Settings are lists of [setting, count, value as uint16], where setting 0
    // is the sample rate in Hz, 1 the resolution in bits and 2 the range in g.
    private static readonly dataStreams = {
        ECG: {
            stream: 'ECG' as const,
            dataType: 0,
            frameType: 0,
            settings: [0, 1, 130, 0, 1, 1, 14, 0],
            sampleRateHz: 130,
            samplesPerFrame: 73,
            bytesPerSample: 3,
            decode: (bytes: Buffer, i: number) => [
                bytes.readIntLE(i, 3) / 1000,
            ],
        },
        Accelerometer: {
            stream: 'Accelerometer' as const,
            dataType: 2,
            frameType: 1,
            settings: [2, 1, 8, 0, 0, 1, 50, 0, 1, 1, 16, 0],
            sampleRateHz: 50,
            samplesPerFrame: 36,
            bytesPerSample: 6,
            decode: (bytes: Buffer, i: number) =>
                [0, 2, 4].map((axis) => bytes.readInt16LE(i + axis) / 1000),
        },
    }

    private static readonly heartRateQueries = ['type="HR"', 'type="RR"']

    private static readonly streamQueries = {
        'Polar H10': ['type="ECG"', 'type="ACCEL"', ...this.heartRateQueries],
        'Polar H9': this.heartRateQueries,
    }

    protected constructor(options: PolarControllerConstructorOptions) {
        const {
            deviceName,
            bleOptions,
            ecgOutlet,
            accelOutlet,
            heartRateOutlet,
            rtorOutlet,
            ...rest
        } = options

        const charCallbacks: CharacteristicCallbacks = [
            {
                charUuid: PolarDeviceController.heartRateUuid,
                charName: 'HEART_RATE',
                onData: (data, length, timestampSec) =>
                    this.handleHeartRate(data, length, timestampSec),
            },
            {
                charUuid: PolarDeviceController.controlUuid,
                charName: 'CONTROL',
                onData: (data, length) => this.handleReply(data, length),
            },
            {
                charUuid: PolarDeviceController.dataUuid,
                charName: 'DATA',
                onData: (data, length, timestampSec) =>
                    this.handleFrame(data, length, timestampSec),
            },
        ]

        super({
            ...rest,
            bleOptions: { ...bleOptions, charCallbacks },
        })

        this.deviceName = deviceName
        this.ecgOutlet = ecgOutlet
        this.accelOutlet = accelOutlet
        this.heartRateOutlet = heartRateOutlet
        this.rtorOutlet = rtorOutlet
    }

    public static async Create(options?: PolarControllerOptions) {
        const {
            model = 'Polar H10',
            bleUuid,
            rssiIntervalMs,
            xdfRecordPath,
            txtRecordPath,
            logLevel,
            nickname,
        } = options ?? {}

        const identifier = this.resolveIdentifier(bleUuid)
        const disabled = this.resolveDisabledStreams(options ?? {})

        const isH10 = model === 'Polar H10'

        const ecgOutlet =
            isH10 && !disabled.has('ECG')
                ? await this.EcgOutlet(model, identifier, nickname)
                : undefined

        const accelOutlet =
            isH10 && !disabled.has('Accelerometer')
                ? await this.AccelOutlet(model, identifier, nickname)
                : undefined

        const heartRateOutlet = !disabled.has('HeartRate')
            ? await this.HeartRateOutlet(model, identifier, nickname)
            : undefined

        const rtorOutlet = !disabled.has('RtoR')
            ? await this.RtoROutlet(model, identifier, nickname)
            : undefined

        const recorder = await this.XdfStreamRecorder(
            xdfRecordPath,
            this.streamQueries[model]
        )

        const txtStream = this.TxtRecordStream(txtRecordPath)

        return new (this.Class ?? this)({
            deviceName: model,
            bleOptions: {
                rssiIntervalMs,
                ...(bleUuid
                    ? { deviceUuid: bleUuid }
                    : { deviceNamePrefix: model }),
            },
            ecgOutlet,
            accelOutlet,
            heartRateOutlet,
            rtorOutlet,
            recorder,
            txtStream,
            logLevel,
        })
    }

    protected async handleStartStreaming() {
        this.clocks.clear()

        for (const { dataType, settings } of this.enabledDataStreams) {
            await this.writeCommand([
                PolarDeviceController.startOpCode,
                dataType,
                ...settings,
            ])
        }
    }

    protected async handleStopStreaming() {
        for (const { dataType } of this.enabledDataStreams) {
            await this.writeCommand([
                PolarDeviceController.stopOpCode,
                dataType,
            ])
        }
    }

    private async writeCommand(bytes: number[]) {
        await this.ble.writeCharacteristic(
            PolarDeviceController.controlUuid,
            Buffer.from(bytes)
        )
    }

    private get enabledDataStreams() {
        return this.dataStreams.filter(({ stream }) => this.outletFor(stream))
    }

    private get dataStreams() {
        return Object.values(PolarDeviceController.dataStreams)
    }

    private outletFor(stream: PolarDataStream) {
        return stream === 'ECG' ? this.ecgOutlet : this.accelOutlet
    }

    public get outlets() {
        return [
            this.ecgOutlet,
            this.accelOutlet,
            this.heartRateOutlet,
            this.rtorOutlet,
        ].filter((outlet) => outlet !== undefined)
    }

    public get streamQueries() {
        return PolarDeviceController.streamQueries[this.deviceName]
    }

    protected get deviceId() {
        return this.bleUuid
    }

    // Replies are [0xf0, op code, data type, status, ...]
    private handleReply(data: Buffer, length: number) {
        const [code, opCode, dataType, status] = this.toBytes(data, length)

        const isRejectedStart =
            code === PolarDeviceController.replyCode &&
            opCode === PolarDeviceController.startOpCode &&
            status !== PolarDeviceController.successStatus &&
            status !== PolarDeviceController.alreadyStartedStatus

        if (isRejectedStart) {
            const { stream } =
                this.dataStreams.find((s) => s.dataType === dataType) ?? {}

            this.warn(
                `${this.deviceName} (${this.deviceId}) could not start ${stream}: error ${status}.`
            )
        }
    }

    // Frames are [data type, uint64 ns time of last sample, frame type, ...samples]
    private handleFrame(data: Buffer, length: number, timestampSec: number) {
        if (this.state !== 'streaming') {
            return
        }

        const bytes = this.toBytes(data, length)

        const dataStream = this.enabledDataStreams.find(
            ({ dataType, frameType }) =>
                dataType === bytes[0] && frameType === bytes[9]
        )

        if (!dataStream) {
            return
        }

        const { stream, bytesPerSample, decode } = dataStream

        const samples: number[][] = []

        for (
            let i = PolarDeviceController.frameHeaderLength;
            i + bytesPerSample <= bytes.length;
            i += bytesPerSample
        ) {
            samples.push(decode(bytes, i))
        }

        const clock = this.clockFor(stream)
        const deviceTime = Number(bytes.readBigUInt64LE(1)) / 1e9

        if (samples.length === 0 || deviceTime <= clock.lastDeviceTime) {
            return
        }
        clock.lastDeviceTime = deviceTime

        const timestamps = clock.regressor.deriveTimestamps(
            deviceTime,
            timestampSec,
            samples.length
        )

        const outlet = this.outletFor(stream)

        samples.forEach((sample, i) =>
            outlet?.pushSample(sample, timestamps[i]!)
        )

        const message = `[${timestampSec}] ${stream}: ${JSON.stringify(samples)}`

        this.writeTxt(message)
        this.info(message)
    }

    private clockFor(stream: PolarDataStream) {
        const { sampleRateHz } = PolarDeviceController.dataStreams[stream]

        const clock = this.clocks.get(stream) ?? {
            regressor: WindowedClockRegressor.Create(sampleRateHz),
            lastDeviceTime: -Infinity,
        }
        this.clocks.set(stream, clock)

        return clock
    }

    private toBytes(data: Buffer, length: number) {
        return Buffer.from(koffi.decode(data, 'uint8', length))
    }

    private handleHeartRate(
        data: Buffer,
        length: number,
        timestampSec: number
    ) {
        if (this.state !== 'streaming') {
            return
        }

        const bytes = this.toBytes(data, length)
        const { heartRate, rtors } = this.decodeHeartRate(bytes)

        this.heartRateOutlet?.pushSample([heartRate], timestampSec)
        this.pushRtoRs(rtors, timestampSec)

        const rtorsMs = rtors.map((rtor) => this.toMs(rtor))
        const message = `[${timestampSec}] heart rate: ${heartRate} bpm, R-to-R: ${JSON.stringify(rtorsMs)} ms`

        this.writeTxt(message)
        this.info(message)
    }

    private decodeHeartRate(bytes: Buffer) {
        const flags = bytes[0]!
        const isHeartRate16Bit = Boolean(flags & 0x01)
        const hasEnergyExpended = Boolean(flags & 0x08)
        const hasRtoR = Boolean(flags & 0x10)

        const heartRate = isHeartRate16Bit
            ? bytes.readUInt16LE(1)
            : bytes.readUInt8(1)

        const rtorStart =
            1 + (isHeartRate16Bit ? 2 : 1) + (hasEnergyExpended ? 2 : 0)

        const rtors: number[] = []

        if (hasRtoR) {
            for (let i = rtorStart; i + 1 < bytes.length; i += 2) {
                rtors.push(bytes.readUInt16LE(i))
            }
        }

        return { heartRate, rtors }
    }

    private pushRtoRs(rtors: readonly number[], timestampSec: number) {
        rtors.forEach((rtor, i) => {
            const unitsAfter = rtors
                .slice(i + 1)
                .reduce((sum, later) => sum + later, 0)

            this.rtorOutlet?.pushSample(
                [this.toMs(rtor)],
                timestampSec -
                    unitsAfter / PolarDeviceController.rtorUnitsPerSec
            )
        })
    }

    private toMs(rtor: number) {
        return (rtor / PolarDeviceController.rtorUnitsPerSec) * 1000
    }

    private static resolveIdentifier(bleUuid?: string) {
        return bleUuid
            ? bleUuid.slice(0, 6)
            : `Device-${this.fallbackDeviceCounter++}`
    }

    private static async LslOutlet(
        params: {
            name: string
            type: string
            sourceId: string
            channelNames: string[]
            units: string
            sampleRateHz?: number
            chunkSize?: number
        },
        nickname?: string
    ) {
        return await LslStreamOutlet.Create({
            ...this.describedBy(nickname),
            sampleRateHz: 0,
            chunkSize: 1,
            ...params,
            channelFormat: 'float32',
            manufacturer: 'Polar Electro Oy',
        })
    }

    private static async EcgOutlet(
        model: PolarDeviceModel,
        identifier: string,
        nickname?: string
    ) {
        return await this.LslOutlet(
            {
                name: `${model} ECG (${identifier})`,
                type: 'ECG',
                sourceId: `polar-ecg-${identifier}`,
                channelNames: ['ECG'],
                sampleRateHz: this.dataStreams.ECG.sampleRateHz,
                units: 'millivolt',
                chunkSize: this.dataStreams.ECG.samplesPerFrame,
            },
            nickname
        )
    }

    private static async AccelOutlet(
        model: PolarDeviceModel,
        identifier: string,
        nickname?: string
    ) {
        return await this.LslOutlet(
            {
                name: `${model} Accelerometer (${identifier})`,
                type: 'ACCEL',
                sourceId: `polar-accelerometer-${identifier}`,
                channelNames: ['X', 'Y', 'Z'],
                sampleRateHz: this.dataStreams.Accelerometer.sampleRateHz,
                units: 'g',
                chunkSize: this.dataStreams.Accelerometer.samplesPerFrame,
            },
            nickname
        )
    }

    private static async HeartRateOutlet(
        model: PolarDeviceModel,
        identifier: string,
        nickname?: string
    ) {
        return await this.LslOutlet(
            {
                name: `${model} Heart Rate (${identifier})`,
                type: 'HR',
                sourceId: `polar-heart-rate-${identifier}`,
                channelNames: ['HeartRate'],
                units: 'bpm',
            },
            nickname
        )
    }

    private static async RtoROutlet(
        model: PolarDeviceModel,
        identifier: string,
        nickname?: string
    ) {
        return await this.LslOutlet(
            {
                name: `${model} R-to-R (${identifier})`,
                type: 'RR',
                sourceId: `polar-rtor-${identifier}`,
                channelNames: ['RtoR'],
                units: 'millisecond',
            },
            nickname
        )
    }
}

export type PolarControllerOptions = Resolve<
    DeviceControllerBleOptions<PolarStream> & {
        model?: PolarDeviceModel
    }
>

export type PolarControllerConstructor = new (
    options: PolarControllerConstructorOptions
) => DeviceControllerBle

export interface PolarControllerConstructorOptions extends Omit<
    DeviceControllerBleConstructorOptions,
    'bleOptions'
> {
    deviceName: PolarDeviceModel
    bleOptions: PolarBleOptions
    ecgOutlet?: LslOutlet
    accelOutlet?: LslOutlet
    heartRateOutlet?: LslOutlet
    rtorOutlet?: LslOutlet
}

export type PolarBleOptions = { rssiIntervalMs?: number } & (
    | { deviceUuid: string; deviceNamePrefix?: undefined }
    | { deviceUuid?: undefined; deviceNamePrefix: string }
)

export type PolarDeviceModel = 'Polar H10' | 'Polar H9'

export type PolarStream = PolarDataStream | 'HeartRate' | 'RtoR'

export type PolarDataStream = 'ECG' | 'Accelerometer'

interface StrapClock {
    regressor: ClockRegressor
    lastDeviceTime: number
}
