import { FakeLslOutlet } from '@neurodevs/node-lsl'

import DeviceStateEmitter from '../../impl/DeviceStateEmitter.js'
import {
    PolarControllerConstructorOptions,
    PolarDeviceModel,
} from '../../impl/polar/PolarDeviceController.js'
import { DeviceControllerBle, DeviceStateListener } from '../../types.js'

export default class FakePolarController implements DeviceControllerBle {
    private readonly stateEmitter = new DeviceStateEmitter()

    public static callsToConstructor: PolarControllerConstructorOptions[] = []
    public static numCallsToConnect = 0
    public static numCallsToStartStreaming = 0
    public static numCallsToStopStreaming = 0
    public static numCallsToDisconnect = 0

    public readonly deviceName: PolarDeviceModel

    private readonly deviceUuid?: string

    public constructor(options: PolarControllerConstructorOptions) {
        const { deviceName, bleOptions } = options

        this.deviceName = deviceName
        this.deviceUuid = bleOptions.deviceUuid

        FakePolarController.callsToConstructor.push(options)
    }

    public async connect() {
        this.stateEmitter.setState('connecting')
        this.stateEmitter.setState('connected')
        FakePolarController.numCallsToConnect++
    }

    public async startStreaming() {
        this.stateEmitter.setState('streaming')
        FakePolarController.numCallsToStartStreaming++
    }

    public async stopStreaming() {
        this.stateEmitter.setState('connected')
        FakePolarController.numCallsToStopStreaming++
    }

    public async disconnect() {
        this.stateEmitter.setState('disconnected')
        FakePolarController.numCallsToDisconnect++
    }

    public fakeEcgOutlet = new FakeLslOutlet()
    public fakeAccelOutlet = new FakeLslOutlet()
    public fakeHeartRateOutlet = new FakeLslOutlet()
    public fakeRtoROutlet = new FakeLslOutlet()

    public get outlets() {
        return [
            this.fakeEcgOutlet,
            this.fakeAccelOutlet,
            this.fakeHeartRateOutlet,
            this.fakeRtoROutlet,
        ]
    }

    public streamQueries = []

    public get bleUuid() {
        return this.deviceUuid ?? ''
    }

    public get bleName() {
        return ''
    }

    public get state() {
        return this.stateEmitter.state
    }

    public addStateListener(listener: DeviceStateListener) {
        return this.stateEmitter.addStateListener(listener)
    }

    public static resetTestDouble() {
        this.callsToConstructor.length = 0
        this.numCallsToConnect = 0
        this.numCallsToStartStreaming = 0
        this.numCallsToStopStreaming = 0
        this.numCallsToDisconnect = 0
    }
}
