import {
    FakeBleGatt,
    FakeClockRegressor,
    FakeLslOutlet,
} from '@neurodevs/node-lsl'
import { test, assert } from '@neurodevs/node-tdd'
import { FakeXdfRecorder } from '@neurodevs/node-xdf'

import PolarDeviceController, {
    PolarControllerOptions,
    PolarStream,
} from '../../impl/polar/PolarDeviceController.js'
import SpyPolarController from '../../testDoubles/PolarController/SpyPolarController.js'
import { LogLevel } from '../../types.js'
import AbstractDeviceControllerBleTest from '../AbstractDeviceControllerBleTest.js'

export default class PolarDeviceControllerTest extends AbstractDeviceControllerBleTest {
    protected static instance: SpyPolarController

    private static readonly heartRateUuid = '2A37'
    private static readonly controlUuid = 'FB005C81-02E7-F387-1CAD-8ACD2D8DF0C8'
    private static readonly dataUuid = 'FB005C82-02E7-F387-1CAD-8ACD2D8DF0C8'
    private static readonly timestampSec = 12345

    private static readonly startEcg = [2, 0, 0, 1, 130, 0, 1, 1, 14, 0]
    private static readonly startAccel = [
        2, 2, 2, 1, 8, 0, 0, 1, 50, 0, 1, 1, 16, 0,
    ]
    private static readonly stopEcg = [3, 0]
    private static readonly stopAccel = [3, 2]

    // The start of frames captured from a real Polar H10
    private static readonly ecgFrame = this.fromHex(
        '0092c22a7e31455208' + '00' + '1d04000e0f00a7efff'
    )
    private static readonly accelFrame = this.fromHex(
        '02d2bd052533455208' + '01' + '30fc61009fff30fc5e00a0ff'
    )
    private static readonly ecgFrameSec = 599617779.2661428
    private static readonly accelFrameSec = 599617786.3604792

    // Captured from a real Polar H10
    private static readonly oneIntervalPacket = [0x16, 0x44, 0xae, 0x03]
    private static readonly twoIntervalPacket = [
        0x16, 0x43, 0xb3, 0x03, 0xbc, 0x03,
    ]

    protected static async beforeEach() {
        await super.beforeEach()

        PolarDeviceController.Class = SpyPolarController
        PolarDeviceController.fallbackDeviceCounter = 1

        this.instance = await this.PolarDeviceController()
    }

    @test()
    protected static async createsInstance() {
        await this.assertCreatesInstance()
    }

    @test()
    protected static async startsWithIsConnectedFalse() {
        await this.assertStartsWithIsConnectedFalse()
    }

    @test()
    protected static async startsWithIsStreamingFalse() {
        await this.assertStartsWithIsStreamingFalse()
    }

    @test()
    protected static async connectSetsIsConnectedTrue() {
        await this.assertConnectSetsIsConnectedTrue()
    }

    @test()
    protected static async startStreamingSetsIsStreamingTrue() {
        await this.assertStartStreamingSetsIsStreamingTrue()
    }

    @test()
    protected static async startStreamingDoesNotHandleIfNotConnected() {
        await this.assertStartStreamingDoesNotHandleIfNotConnected()
    }

    @test()
    protected static async startStreamingLeavesIsStreamingFalseIfNotConnected() {
        await this.assertStartStreamingLeavesIsStreamingFalseIfNotConnected()
    }

    @test()
    protected static async startStreamingWarnsIfNotConnected() {
        await this.assertStartStreamingWarnsIfNotConnected()
    }

    @test()
    protected static async stopStreamingSetsIsStreamingFalse() {
        await this.assertStopStreamingSetsIsStreamingFalse()
    }

    @test()
    protected static async disconnectSetsIsConnectedFalse() {
        await this.assertDisconnectSetsIsConnectedFalse()
    }

    @test()
    protected static async reportsEveryStateChange() {
        await this.assertReportsEveryStateChange()
    }

    @test()
    protected static async reportsConnectingWhileConnectInProgress() {
        await this.assertReportsConnectingWhileConnectInProgress()
    }

    @test()
    protected static async revertsToDisconnectedWhenConnectFails() {
        await this.assertRevertsToDisconnectedWhenConnectFails()
    }

    @test()
    protected static async connectCallsBleControllerConnect() {
        await this.assertConnectCallsBleControllerConnect()
    }

    @test()
    protected static async connectDoesNotCallBleControllerIfConnected() {
        await this.assertConnectDoesNotCallBleControllerIfConnected()
    }

    @test()
    protected static async disconnectCallsStopStreaming() {
        await this.assertDisconnectCallsStopStreaming()
    }

    @test()
    protected static async disconnectDoesNotCallStopStreamingIfNotStreaming() {
        await this.assertDisconnectDoesNotCallStopStreamingIfNotStreaming()
    }

    @test()
    protected static async disconnectCallsDisconnectBle() {
        await this.assertDisconnectCallsDisconnectBle()
    }

    @test()
    protected static async disconnectDoesNotCallBleControllerIfNotConnected() {
        await this.assertDisconnectDoesNotCallBleControllerIfNotConnected()
    }

    @test()
    protected static async connectWarnsWithDeviceId() {
        await this.assertConnectWarnsWithDeviceId()
    }

    @test()
    protected static async startStreamingWarnsWithDeviceId() {
        await this.assertStartStreamingWarnsWithDeviceId()
    }

    @test()
    protected static async stopStreamingWarnsWithDeviceId() {
        await this.assertStopStreamingWarnsWithDeviceId()
    }

    @test()
    protected static async disconnectWarnsWithDeviceId() {
        await this.assertDisconnectWarnsWithDeviceId()
    }

    @test()
    protected static async createsXdfRecorderIfPassedPath() {
        await this.assertCreatesXdfRecorderIfPassedPath()
    }

    @test()
    protected static async connectStartsXdfRecorder() {
        await this.assertConnectStartsXdfRecorder()
    }

    @test()
    protected static async disconnectFinishesXdfRecorder() {
        await this.assertDisconnectFinishesXdfRecorder()
    }

    @test()
    protected static async disconnectDestroysEveryOutlet() {
        await this.assertDisconnectDestroysEveryOutlet()
    }

    @test()
    protected static async disconnectDestroysOutletsAfterFailedConnect() {
        await this.assertDisconnectDestroysOutletsAfterFailedConnect()
    }

    @test()
    protected static async destroysOutletsOnlyOnce() {
        await this.assertDestroysOutletsOnlyOnce()
    }

    @test()
    protected static async reportsDisconnectingBeforeDestroyingOutlets() {
        await this.assertReportsDisconnectingBeforeDestroyingOutlets()
    }

    @test()
    protected static async reportsDisconnectingAfterFailedConnect() {
        await this.assertReportsDisconnectingAfterFailedConnect()
    }

    @test()
    protected static async passesRssiIntervalMsToBleController() {
        await this.assertPassesRssiIntervalMsToBleController()
    }

    @test()
    protected static async exposesUuidFromBleController() {
        await this.assertExposesUuidFromBleController()
    }

    @test()
    protected static async identifiesDeviceByBleUuid() {
        await this.assertIdentifiesDeviceByBleUuid()
    }

    @test()
    protected static async exposesNameFromBleController() {
        await this.assertExposesNameFromBleController()
    }

    @test()
    protected static async reportsReconnectingOnceConnectionIsLost() {
        await this.assertReportsReconnectingOnceConnectionIsLost()
    }

    @test()
    protected static async resumesStreamingOnceReconnected() {
        await this.assertResumesStreamingOnceReconnected()
    }

    @test()
    protected static async returnsToConnectedOnceReconnectedIfNotStreaming() {
        await this.assertReturnsToConnectedOnceReconnectedIfNotStreaming()
    }

    @test()
    protected static async logsIfPassedLogLevelInfo() {
        await this.assertLogsIfPassedLogLevelInfo()
    }

    @test()
    protected static async doesNotLogInfoIfLogLevelSilent() {
        await this.assertDoesNotLogInfoIfLogLevelSilent()
    }

    @test()
    protected static async doesNotLogByDefault() {
        await this.assertDoesNotLogByDefault()
    }

    @test()
    protected static async warnsIfLogLevelInfo() {
        await this.assertWarnsIfLogLevelInfo()
    }

    @test()
    protected static async doesNotWarnIfLogLevelSilent() {
        await this.assertDoesNotWarnIfLogLevelSilent()
    }

    @test()
    protected static async createsWriteStreamIfPassedTxtRecordPath() {
        await this.assertCreatesWriteStreamIfPassedTxtRecordPath()
    }

    @test()
    protected static async doesNotCreateWriteStreamByDefault() {
        await this.assertDoesNotCreateWriteStreamByDefault()
    }

    @test()
    protected static async writesNewlineTerminatedLinesToTxtRecord() {
        await this.assertWritesNewlineTerminatedLinesToTxtRecord()
    }

    @test()
    protected static async subscribesToExpectedCharacteristics() {
        const { deviceUuid, deviceNamePrefix, charCallbacks } =
            FakeBleGatt.callsToConstructor[0]!

        assert.isEqualDeep(
            {
                deviceUuid,
                deviceNamePrefix,
                charUuids: charCallbacks.map(({ charUuid }) => charUuid),
            },
            {
                deviceUuid: this.deviceUuid,
                deviceNamePrefix: undefined,
                charUuids: [
                    this.heartRateUuid,
                    this.controlUuid,
                    this.dataUuid,
                ],
            },
            'Did not subscribe to the expected characteristics!'
        )
    }

    @test('scans for Polar H10 by default', undefined, 'Polar H10')
    @test('scans for Polar H9 if passed model', 'Polar H9', 'Polar H9')
    protected static async scansForModelNameIfNoUuid(
        model: PolarControllerOptions['model'],
        expectedPrefix: string
    ) {
        await PolarDeviceController.Create({ model })

        const { deviceUuid, deviceNamePrefix } =
            FakeBleGatt.callsToConstructor[1]!

        assert.isEqualDeep(
            { deviceUuid, deviceNamePrefix },
            { deviceUuid: undefined, deviceNamePrefix: expectedPrefix },
            'Did not fall back to the model as name prefix!'
        )
    }

    @test()
    protected static async reportsPassedModelAsDeviceName() {
        const polar = await this.PolarDeviceController({ model: 'Polar H9' })

        assert.isEqualDeep(
            [this.instance.deviceName, polar.deviceName],
            ['Polar H10', 'Polar H9'],
            'Did not report the model as device name!'
        )
    }

    @test()
    protected static async createsOutletForEachStream() {
        const maker = {
            channelFormat: 'float32',
            manufacturer: 'Polar Electro Oy',
        }
        const shared = { ...maker, sampleRateHz: 0, chunkSize: 1 }

        assert.isEqualDeep(
            FakeLslOutlet.callsToConstructor,
            [
                {
                    ...maker,
                    name: `Polar H10 ECG (${this.shortUuid})`,
                    type: 'ECG',
                    sourceId: `polar-ecg-${this.shortUuid}`,
                    channelNames: ['ECG'],
                    sampleRateHz: 130,
                    units: 'millivolt',
                    chunkSize: 73,
                },
                {
                    ...maker,
                    name: `Polar H10 Accelerometer (${this.shortUuid})`,
                    type: 'ACCEL',
                    sourceId: `polar-accelerometer-${this.shortUuid}`,
                    channelNames: ['X', 'Y', 'Z'],
                    sampleRateHz: 50,
                    units: 'g',
                    chunkSize: 36,
                },
                {
                    ...shared,
                    name: `Polar H10 Heart Rate (${this.shortUuid})`,
                    type: 'HR',
                    sourceId: `polar-heart-rate-${this.shortUuid}`,
                    channelNames: ['HeartRate'],
                    units: 'bpm',
                },
                {
                    ...shared,
                    name: `Polar H10 R-to-R (${this.shortUuid})`,
                    type: 'RR',
                    sourceId: `polar-rtor-${this.shortUuid}`,
                    channelNames: ['RtoR'],
                    units: 'millisecond',
                },
            ] as typeof FakeLslOutlet.callsToConstructor,
            'Did not create the expected outlets!'
        )
    }

    @test()
    protected static async describesOutletsByNickname() {
        const nickname = this.generateId()

        FakeLslOutlet.resetTestDouble()
        await this.PolarDeviceController({ nickname })

        assert.isEqualDeep(
            FakeLslOutlet.callsToConstructor.map((call) => call?.description),
            Array(4).fill({ nickname }),
            'Did not describe every outlet by its nickname!'
        )
    }

    @test()
    protected static async incrementsFallbackIdIfNoUuid() {
        FakeLslOutlet.resetTestDouble()

        const disableStreams = ['ECG', 'Accelerometer', 'RtoR'] as const
        await PolarDeviceController.Create({ disableStreams })
        await PolarDeviceController.Create({ disableStreams })

        assert.isEqualDeep(
            FakeLslOutlet.callsToConstructor.map((call) => call?.name),
            [
                'Polar H10 Heart Rate (Device-1)',
                'Polar H10 Heart Rate (Device-2)',
            ],
            'Did not increment the fallback id!'
        )
    }

    @test('disables ECG', 'ECG', ['ACCEL', 'HR', 'RR'])
    @test('disables accelerometer', 'Accelerometer', ['ECG', 'HR', 'RR'])
    @test('disables heart rate', 'HeartRate', ['ECG', 'ACCEL', 'RR'])
    @test('disables R-to-R', 'RtoR', ['ECG', 'ACCEL', 'HR'])
    protected static async doesNotCreateOutletForDisabledStream(
        stream: PolarStream,
        expectedTypes: string[]
    ) {
        this.instance = await this.PolarDeviceController({
            disableStreams: [stream],
        })

        await this.simulateWhileStreaming(this.oneIntervalPacket)
        this.simulateFrame(this.ecgFrame)
        this.simulateFrame(this.accelFrame)

        const numSamples = { ECG: 3, Accelerometer: 2, HeartRate: 1, RtoR: 1 }

        assert.isEqualDeep(
            {
                types: this.instance.outlets.map(({ type }) => type),
                numPushed: FakeLslOutlet.callsToPushSample.length,
            },
            { types: expectedTypes, numPushed: 7 - numSamples[stream] },
            'Did not disable the stream!'
        )
    }

    @test()
    protected static async recordsEveryStreamQuery() {
        const expected = [
            'type="ECG"',
            'type="ACCEL"',
            'type="HR"',
            'type="RR"',
        ]

        assert.isEqualDeep(
            {
                exposed: this.instance.streamQueries,
                recorded: FakeXdfRecorder.callsToConstructor[0]?.streamQueries,
            },
            { exposed: expected, recorded: expected },
            'Did not expose and record the expected stream queries!'
        )
    }

    @test()
    protected static async pushesHeartRateAndRtoR() {
        await this.simulateWhileStreaming(this.oneIntervalPacket)

        this.assertPushed([
            { sample: [68], timestampSec: this.timestampSec },
            { sample: [this.toMs(942)], timestampSec: this.timestampSec },
        ])
    }

    @test()
    protected static async timestampsEarlierIntervalsBeforeLaterOnes() {
        await this.simulateWhileStreaming(this.twoIntervalPacket)

        this.assertPushed([
            { sample: [67], timestampSec: this.timestampSec },
            {
                sample: [this.toMs(947)],
                timestampSec: this.timestampSec - 956 / 1024,
            },
            { sample: [this.toMs(956)], timestampSec: this.timestampSec },
        ])
    }

    @test()
    protected static async pushesOnlyHeartRateIfNoIntervals() {
        await this.simulateWhileStreaming([0x06, 70])

        this.assertPushed([{ sample: [70], timestampSec: this.timestampSec }])
    }

    @test()
    protected static async decodesSixteenBitHeartRateAndSkipsEnergy() {
        await this.simulateWhileStreaming([
            0x19, 0x2c, 0x01, 0xff, 0xff, 0x00, 0x04,
        ])

        this.assertPushed([
            { sample: [300], timestampSec: this.timestampSec },
            { sample: [1000], timestampSec: this.timestampSec },
        ])
    }

    @test()
    protected static async doesNotPushBeforeStreamingStarts() {
        await this.connect()

        this.simulateOnData(this.oneIntervalPacket)

        this.assertPushed([])
    }

    @test()
    protected static async doesNotPushAfterStreamingStops() {
        await this.connect()
        await this.startStreaming()
        await this.stopStreaming()

        this.simulateOnData(this.oneIntervalPacket)

        this.assertPushed([])
    }

    @test()
    protected static async pushesAgainOnceReconnected() {
        await this.connect()
        await this.startStreaming()
        this.loseBleConnection()
        await this.reconnectBle()

        this.simulateOnData([0x06, 70])

        this.assertPushed([{ sample: [70], timestampSec: this.timestampSec }])
    }

    @test()
    protected static async onlyOffersHeartRateAndRtoROnH9() {
        this.instance = await this.PolarDeviceController({ model: 'Polar H9' })

        await this.connect()
        await this.startStreaming()
        await this.stopStreaming()

        assert.isEqualDeep(
            {
                types: this.instance.outlets.map(({ type }) => type),
                streamQueries: this.instance.streamQueries,
                writes: this.writtenCommands,
            },
            {
                types: ['HR', 'RR'],
                streamQueries: ['type="HR"', 'type="RR"'],
                writes: [],
            },
            'Should not offer ECG and accelerometer on a Polar H9!'
        )
    }

    @test()
    protected static async startStreamingStartsEcgAndAccelerometer() {
        await this.connect()
        await this.startStreaming()

        this.assertWroteCommands([this.startEcg, this.startAccel])
    }

    @test()
    protected static async stopStreamingStopsEcgAndAccelerometer() {
        await this.connect()
        await this.startStreaming()
        await this.stopStreaming()

        this.assertWroteCommands([
            this.startEcg,
            this.startAccel,
            this.stopEcg,
            this.stopAccel,
        ])
    }

    @test()
    protected static async doesNotStartDisabledStreams() {
        this.instance = await this.PolarDeviceController({
            disableStreams: ['ECG'],
        })

        await this.connect()
        await this.startStreaming()
        await this.stopStreaming()

        this.assertWroteCommands([this.startAccel, this.stopAccel])
    }

    @test()
    protected static async startsAgainOnceReconnected() {
        await this.connect()
        await this.startStreaming()
        this.loseBleConnection()
        await this.reconnectBle()

        this.assertWroteCommands([
            this.startEcg,
            this.startAccel,
            this.startEcg,
            this.startAccel,
        ])
    }

    @test()
    protected static async pushesEcgInMillivolts() {
        await this.connect()
        await this.startStreaming()

        this.simulateFrame(this.ecgFrame)

        this.assertPushed(
            [1053, 3854, -4185].map((microvolts) => ({
                sample: [microvolts / 1000],
                timestampSec: this.fakeClockRegressorValue,
            }))
        )
    }

    @test()
    protected static async pushesAccelerometerInG() {
        await this.connect()
        await this.startStreaming()

        this.simulateFrame(this.accelFrame)

        this.assertPushed(
            [
                [-976, 97, -97],
                [-976, 94, -96],
            ].map((milliG) => ({
                sample: milliG.map((value) => value / 1000),
                timestampSec: this.fakeClockRegressorValue,
            }))
        )
    }

    @test()
    protected static async derivesTimestampsFromTheStrapsClock() {
        await this.connect()
        await this.startStreaming()

        this.simulateFrame(this.ecgFrame)
        this.simulateFrame(this.accelFrame)

        this.assertConstructsClockRegressorWith(130)
        this.assertConstructsClockRegressorWith(50)
        this.assertDerivesTimestampsWith(this.ecgFrameSec, this.timestampSec, 3)
        this.assertDerivesTimestampsWith(
            this.accelFrameSec,
            this.timestampSec,
            2
        )
    }

    @test()
    protected static async skipsFramesWhoseClockDoesNotIncrease() {
        await this.connect()
        await this.startStreaming()

        this.simulateFrame(this.ecgFrame)
        this.simulateFrame(this.ecgFrame)

        assert.isLength(
            FakeClockRegressor.callsToDeriveTimestamps,
            1,
            'Should have skipped the repeated frame!'
        )
    }

    @test()
    protected static async acceptsAnEarlierClockOnceRestarted() {
        await this.connect()
        await this.startStreaming()
        this.simulateFrame(this.ecgFrame)

        await this.stopStreaming()
        await this.startStreaming()
        this.simulateFrame(this.ecgFrame)

        assert.isLength(
            FakeClockRegressor.callsToDeriveTimestamps,
            2,
            'Should have started over with the clock!'
        )
    }

    @test()
    protected static async ignoresUnknownFrameTypes() {
        await this.connect()
        await this.startStreaming()

        const compressed = [...this.accelFrame]
        compressed[9] = 0x81
        this.simulateFrame(compressed)
        this.simulateFrame([0x05, ...this.ecgFrame.slice(1)])

        this.assertPushed([])
    }

    @test()
    protected static async doesNotPushFramesUnlessStreaming() {
        await this.connect()

        this.simulateFrame(this.ecgFrame)

        this.assertPushed([])
    }

    @test('warns if the strap rejects ECG', 0, 'ECG')
    @test('warns if the strap rejects accelerometer', 2, 'Accelerometer')
    protected static async warnsIfTheStrapRejectsAStart(
        dataType: number,
        stream: string
    ) {
        this.simulateReply([0xf0, 2, dataType, 5, 0])

        assert.isEqualDeep(
            this.callsToWarn,
            [
                [
                    `Polar H10 (${this.deviceId}) could not start ${stream}: error 5.`,
                ],
            ],
            'Did not warn about the rejected start!'
        )
    }

    @test('does not warn on success', [0xf0, 2, 0, 0, 0])
    @test('does not warn if already started', [0xf0, 2, 0, 6, 0])
    @test('does not warn on a rejected stop', [0xf0, 3, 0, 5, 0])
    protected static async doesNotWarnOnOtherReplies(reply: number[]) {
        this.simulateReply(reply)

        assert.isEqualDeep(this.callsToWarn, [], 'Should not have warned!')
    }

    private static fromHex(hex: string) {
        return [...Buffer.from(hex, 'hex')]
    }

    private static get writtenCommands() {
        return FakeBleGatt.callsToWriteCharacteristic.map(
            ({ characteristicUuid, value }) => ({
                characteristicUuid,
                bytes: [...(value as Buffer)],
            })
        )
    }

    private static assertWroteCommands(commands: number[][]) {
        assert.isEqualDeep(
            this.writtenCommands,
            commands.map((bytes) => ({
                characteristicUuid: this.controlUuid,
                bytes,
            })),
            'Did not write the expected commands!'
        )
    }

    private static simulateFrame(bytes: number[]) {
        this.simulateOnData(bytes, this.dataUuid)
    }

    private static simulateReply(bytes: number[]) {
        this.simulateOnData(bytes, this.controlUuid)
    }

    private static assertPushed(
        expected: { sample: number[]; timestampSec: number }[]
    ) {
        assert.isEqualDeep(
            FakeLslOutlet.callsToPushSample,
            expected,
            'Did not push the expected samples!'
        )
    }

    private static toMs(rtor: number) {
        return (rtor / 1024) * 1000
    }

    private static async simulateWhileStreaming(bytes: number[]) {
        await this.connect()
        await this.startStreaming()

        this.simulateOnData(bytes)
    }

    private static simulateOnData(
        bytes: number[],
        uuid: string = this.heartRateUuid
    ) {
        const { charCallbacks } = FakeBleGatt.callsToConstructor.at(-1)!

        charCallbacks
            .find(({ charUuid }) => charUuid === uuid)
            ?.onData(Buffer.from(bytes), bytes.length, this.timestampSec)
    }

    protected static async simulateDataWithLogLevel(logLevel?: LogLevel) {
        this.instance = await this.PolarDeviceController({ logLevel })

        await this.simulateWhileStreaming(this.oneIntervalPacket)
    }

    protected static async simulateDataWithTxtRecordPath() {
        this.instance = await this.PolarDeviceController({
            txtRecordPath: this.txtRecordPath,
        })

        await this.simulateWhileStreaming(this.oneIntervalPacket)
    }

    protected static async simulateDataWithoutTxtRecordPath() {
        await this.simulateWhileStreaming(this.oneIntervalPacket)
    }

    protected static async ControllerWithLogLevel(logLevel: LogLevel) {
        return await this.PolarDeviceController({ logLevel })
    }

    private static async PolarDeviceController(
        options?: PolarControllerOptions
    ) {
        return (await PolarDeviceController.Create({
            bleUuid: this.deviceUuid,
            xdfRecordPath: this.xdfRecordPath,
            rssiIntervalMs: this.rssiIntervalMs,
            ...options,
        })) as SpyPolarController
    }
}
