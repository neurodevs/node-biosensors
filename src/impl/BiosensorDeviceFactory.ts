import { EventMarkerOutlet, LslEventMarkerOutlet } from '@neurodevs/node-lsl'
import { XdfRecorder, XdfStreamRecorder } from '@neurodevs/node-xdf'

import BiosensorWebSocketGateway, {
    WebSocketGateway,
} from './BiosensorWebSocketGateway.js'
import CgxDeviceController, {
    CgxControllerOptions,
} from './cognionics/CgxDeviceController.js'
import GoveeDeviceController, {
    GoveeControllerOptions,
} from './govee/GoveeDeviceController.js'
import ZephyrDeviceController, {
    ZephyrControllerOptions,
} from './zephyr/ZephyrDeviceController.js'
import MuseDeviceController, {
    MuseControllerOptions,
    MuseDeviceModel,
} from './muse/MuseDeviceController.js'
import CytonDeviceController, {
    CytonControllerOptions,
} from './openbci/CytonDeviceController.js'
import PolarDeviceController, {
    PolarControllerOptions,
    PolarDeviceModel,
} from './polar/PolarDeviceController.js'
import {
    DEVICE_NAMES,
    DeviceController,
    DeviceControllerOptions,
    DeviceName,
} from '../types.js'

export default class BiosensorDeviceFactory implements DeviceFactory {
    public static Class?: DeviceFactoryConstructor

    private spec!: CreateDeviceSpec
    private createdDevice!: DeviceController

    private deviceSpecs!: readonly DeviceSpecification[]
    private createdBundles!: SingleDeviceBundle[]

    private readonly markerStreamQuery = 'type="Markers"'

    protected constructor() {}

    public static Create() {
        return new (this.Class ?? this)()
    }

    public async createDevice<K extends DeviceName>(
        deviceName: K,
        options?: PerDeviceOptionsMap[K] & SessionOptions
    ) {
        const spec = { deviceName, options } satisfies CreateDeviceSpec<K>
        this.spec = spec as CreateDeviceSpec

        const {
            xdfRecordPath,
            xdfHeaderInfo,
            webSocketPortStart,
            createEventMarkerEmitter,
        } = options ?? {}

        this.createdDevice = await this.createDeviceByName()

        const bundle: SingleDeviceBundle = { device: this.createdDevice }

        if (xdfRecordPath) {
            bundle.recorder = await this.XdfStreamRecorder(
                xdfRecordPath,
                [
                    ...this.deviceStreamQueries,
                    ...(createEventMarkerEmitter
                        ? [this.markerStreamQuery]
                        : []),
                ],
                xdfHeaderInfo
            )
        }

        if (webSocketPortStart) {
            bundle.gateway = await this.BiosensorWebSocketGateway(
                [this.createdDevice],
                webSocketPortStart
            )
        }

        if (createEventMarkerEmitter) {
            bundle.emitter = await this.LslEventMarkerOutlet()
        }

        return bundle
    }

    private async createDeviceByName() {
        const { deviceName, options } = this.spec

        switch (deviceName) {
            case 'Cognionics Quick-20r':
                return this.CgxDeviceController(options)
            case 'Govee Thermohygrometer H5074':
                return this.GoveeDeviceController(options)
            case 'Muse S Athena':
            case 'Muse S Gen 2':
            case 'Muse S Gen 1':
            case 'Muse 2':
            case 'Muse 1 Gen 2':
                return this.MuseDeviceController(deviceName, options)
            case 'OpenBCI Cyton':
                return this.CytonDeviceController(options)
            case 'Polar H10':
            case 'Polar H9':
                return this.PolarDeviceController(deviceName, options)
            case 'Zephyr BioHarness 3':
                return this.ZephyrDeviceController(options)
            default:
                throw this.invalidNameError
        }
    }

    private get invalidNameError() {
        return new Error(this.invalidNameErrorMessage)
    }

    private get invalidNameErrorMessage() {
        const names = DEVICE_NAMES.map((name) => ` - ${name} `).join('\n')
        return `\n\n Invalid device name: ${this.spec.deviceName}! \n\n Please choose from: \n\n${names}\n\n`
    }

    public async createDevices(
        deviceSpecifications: readonly DeviceSpecification[],
        options?: SessionOptions
    ) {
        const {
            xdfRecordPath,
            xdfHeaderInfo,
            webSocketPortStart,
            createEventMarkerEmitter,
        } = options ?? {}

        this.deviceSpecs = deviceSpecifications
        this.createdBundles = await this.createAllDevices()

        const bundle: MultipleDeviceBundle = { devices: this.createdDevices }

        if (xdfRecordPath) {
            bundle.recorder = await this.XdfStreamRecorder(
                xdfRecordPath,
                [
                    ...this.allStreamQueries,
                    ...(createEventMarkerEmitter
                        ? [this.markerStreamQuery]
                        : []),
                ],
                xdfHeaderInfo
            )
        }

        if (webSocketPortStart) {
            bundle.gateway = await this.BiosensorWebSocketGateway(
                this.createdDevices,
                webSocketPortStart
            )
        }

        if (createEventMarkerEmitter) {
            bundle.emitter = await this.LslEventMarkerOutlet()
        }

        return bundle
    }

    private async createAllDevices() {
        return await Promise.all(
            this.deviceSpecs.map((device) => {
                const { deviceName, ...options } = device
                return this.createDevice(deviceName, options)
            })
        )
    }

    private get createdDevices() {
        return this.createdBundles.map(({ device }) => device)
    }

    private get deviceStreamQueries() {
        return [...this.createdDevice.streamQueries]
    }

    private get allStreamQueries() {
        return [
            ...new Set(
                this.createdBundles.flatMap(
                    ({ device }) => device.streamQueries
                )
            ),
        ]
    }

    private async CgxDeviceController(options?: CgxControllerOptions) {
        return CgxDeviceController.Create(options)
    }

    private async GoveeDeviceController(
        options?: Partial<GoveeControllerOptions>
    ) {
        return GoveeDeviceController.Create(options ?? {})
    }

    private CytonDeviceController(options?: CytonControllerOptions) {
        return CytonDeviceController.Create(options)
    }

    private async MuseDeviceController(
        model: MuseDeviceModel,
        options?: MuseControllerOptions
    ) {
        return MuseDeviceController.Create({ ...options, model })
    }

    private async PolarDeviceController(
        model: PolarDeviceModel,
        options?: PolarControllerOptions
    ) {
        return PolarDeviceController.Create({ ...options, model })
    }

    private ZephyrDeviceController(options?: ZephyrControllerOptions) {
        return ZephyrDeviceController.Create(options)
    }

    private XdfStreamRecorder(
        xdfRecordPath: string,
        streamQueries: string[],
        info?: XdfHeaderInfo
    ) {
        return XdfStreamRecorder.Create(xdfRecordPath, streamQueries, { info })
    }

    private async BiosensorWebSocketGateway(
        devices: readonly DeviceController[],
        webSocketPortStart: number
    ) {
        return BiosensorWebSocketGateway.Create(devices, {
            listenPortStart: webSocketPortStart,
        })
    }

    private async LslEventMarkerOutlet() {
        return LslEventMarkerOutlet.Create()
    }
}

export interface DeviceFactory {
    createDevice<K extends DeviceName>(
        deviceName: K,
        options?: PerDeviceOptionsMap[K] & SessionOptions
    ): Promise<SingleDeviceBundle>

    createDevices(
        deviceSpecifications: readonly DeviceSpecification[],
        options?: SessionOptions
    ): Promise<MultipleDeviceBundle>
}

export type DeviceFactoryConstructor = new () => DeviceFactory

export type PerDeviceOptions = PerDeviceOptionsMap[DeviceName]

export interface PerDeviceOptionsMap extends Record<
    DeviceName,
    DeviceControllerOptions<string>
> {
    'Cognionics Quick-20r': CgxControllerOptions
    'Govee Thermohygrometer H5074': Partial<GoveeControllerOptions>
    'Muse S Athena': MuseControllerOptions
    'Muse S Gen 2': MuseControllerOptions
    'Muse S Gen 1': MuseControllerOptions
    'Muse 2': MuseControllerOptions
    'Muse 1 Gen 2': MuseControllerOptions
    'OpenBCI Cyton': CytonControllerOptions
    'Polar H10': PolarControllerOptions
    'Polar H9': PolarControllerOptions
    'Zephyr BioHarness 3': ZephyrControllerOptions
}

export type DeviceSpecification = {
    [K in DeviceName]: { deviceName: K } & PerDeviceOptionsMap[K]
}[DeviceName]

export type CreateDeviceSpec<Name extends DeviceName = DeviceName> = {
    [K in Name]: {
        deviceName: K
        options?: PerDeviceOptionsMap[K] & SessionOptions
    }
}[Name]

export interface SessionOptions {
    xdfRecordPath?: string
    xdfHeaderInfo?: XdfHeaderInfo
    webSocketPortStart?: number
    createEventMarkerEmitter?: boolean
}

export type XdfHeaderInfo = Readonly<Record<string, string>>

export interface SingleDeviceBundle {
    device: DeviceController
    recorder?: XdfRecorder
    gateway?: WebSocketGateway
    emitter?: EventMarkerOutlet
}

export interface MultipleDeviceBundle {
    devices: DeviceController[]
    recorder?: XdfRecorder
    gateway?: WebSocketGateway
    emitter?: EventMarkerOutlet
}
