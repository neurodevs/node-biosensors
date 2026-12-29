import { randomInt } from 'node:crypto'

import generateId from '@neurodevs/generate-id'
import { FakeEventMarkerOutlet, FakeWebSocketServer } from '@neurodevs/node-lsl'
import { test, assert } from '@neurodevs/node-tdd'
import { FakeXdfRecorder } from '@neurodevs/node-xdf'

import { DeviceController, DeviceControllerOptions } from '../../types.js'
import BiosensorDeviceFactory, {
    DeviceFactory,
    DeviceSpecification,
} from '../../impl/BiosensorDeviceFactory.js'
import { DeviceName } from '../../types.js'
import AbstractPackageTest from '../AbstractPackageTest.js'
import { MuseControllerOptions } from '../../impl/muse/MuseDeviceController.js'
import FakeMuseController from '../../testDoubles/MuseController/FakeMuseController.js'
import { GoveeControllerOptions } from '../../impl/govee/GoveeDeviceController.js'
import FakeCgxController from '../../testDoubles/CgxController/FakeCgxController.js'
import FakeGoveeController from '../../testDoubles/GoveeController/FakeGoveeController.js'
import FakePolarController from '../../testDoubles/PolarController/FakePolarController.js'
import FakeZephyrController from '../../testDoubles/ZephyrController/FakeZephyrController.js'

export default class BiosensorDeviceFactoryTest extends AbstractPackageTest {
    private static instance: DeviceFactory

    private static readonly xdfRecordPath = generateId()
    private static readonly webSocketPortStart = randomInt(1000, 5000)
    private static readonly museBleUuid = this.generateId()
    private static readonly goveeDeviceUuid = this.generateId()
    private static readonly cgxStreamQueries = ['type="EEG"', 'type="ACCEL"']

    private static readonly museSGen2StreamQueries = [
        'type="EEG"',
        'type="PPG"',
        'type="GYRO"',
        'type="ACCEL"',
    ]

    private static readonly deviceSpecifications: DeviceSpecification[] = [
        { deviceName: 'Cognionics Quick-20r' },
        { deviceName: 'Muse S Gen 2', bleUuid: this.museBleUuid },
    ]

    private static readonly threeMuseSpecifications: DeviceSpecification[] = [
        { deviceName: 'Muse S Gen 2', bleUuid: this.generateId() },
        { deviceName: 'Muse S Gen 1', bleUuid: this.generateId() },
        { deviceName: 'Muse 2', bleUuid: this.generateId() },
    ]

    protected static async beforeEach() {
        await super.beforeEach()

        this.setFakeDevices()
        this.setFakeWebSocketGateway()

        this.instance = this.BiosensorDeviceFactory()
    }

    @test()
    protected static async createsInstance() {
        assert.isTruthy(this.instance, 'Failed to create instance!')
    }

    @test()
    protected static async createsDeviceForCgxController() {
        const { device } = await this.createCgxController()
        this.assertDeviceIsTruthy(device)
    }

    @test()
    protected static async createsDeviceForMuseController() {
        const { device } = await this.createMuseController()
        this.assertDeviceIsTruthy(device)
    }

    @test()
    protected static async createsDeviceForGoveeController() {
        const { device } = await this.createGoveeController()
        this.assertDeviceIsTruthy(device)
    }

    @test()
    protected static async passesSerialNumberToCgxController() {
        const serialNumber = this.generateId()

        await this.instance.createDevice('Cognionics Quick-20r', {
            serialNumber,
        })

        assert.isEqual(
            FakeCgxController.callsToConstructor[0]?.serialNumber,
            serialNumber,
            'Did not pass serial number to CGX controller!'
        )
    }

    @test()
    protected static async createsGoveeControllerWithoutUuidWhenNotGiven() {
        await this.instance.createDevice('Govee Thermohygrometer H5074')

        const calls = FakeGoveeController.callsToConstructor

        assert.isEqualDeep(
            { numCalls: calls.length, deviceUuid: calls[0]?.deviceUuid },
            { numCalls: 1, deviceUuid: undefined },
            'Should have created Govee controller without a uuid!'
        )
    }

    @test()
    protected static async createsDeviceForZephyrController() {
        const { device } = await this.createZephyrController()
        this.assertDeviceIsTruthy(device)
    }

    @test()
    protected static async passesAddressToZephyrController() {
        const address = this.generateId()

        await this.instance.createDevice('Zephyr BioHarness 3', { address })

        assert.isEqual(
            FakeZephyrController.callsToConstructor[0]?.address,
            address,
            'Did not pass address to Zephyr controller!'
        )
    }

    @test()
    protected static async createsDeviceForCytonController() {
        const { device } = await this.createCytonController()
        this.assertDeviceIsTruthy(device)
    }

    @test('creates Polar H10', 'Polar H10')
    @test('creates Polar H9', 'Polar H9')
    protected static async createsDeviceForEachPolarModel(
        deviceName: 'Polar H10' | 'Polar H9'
    ) {
        const bleUuid = this.generateId()

        await this.instance.createDevice(deviceName, { bleUuid })

        const call = FakePolarController.callsToConstructor[0]

        assert.isEqualDeep(
            {
                deviceName: call?.deviceName,
                deviceUuid: call?.bleOptions.deviceUuid,
            },
            { deviceName, deviceUuid: bleUuid },
            `Did not create the ${deviceName}!`
        )
    }

    @test('creates Muse S Athena', 'Muse S Athena', [
        'v6',
        's',
        'h',
        'p1041',
        'dc001',
        'dc001',
        'L1',
    ])
    @test('creates Muse S Gen 2', 'Muse S Gen 2', ['h', 'p50', 's', 'd'])
    @test('creates Muse S Gen 1', 'Muse S Gen 1', ['h', 'p50', 's', 'd'])
    @test('creates Muse 2', 'Muse 2', ['h', 'p51', 's', 'd'])
    @test('creates Muse 1 Gen 2', 'Muse 1 Gen 2', ['h', 'p21', 's', 'd'])
    protected static async createsDeviceForEachMuseModel(
        deviceName: DeviceName,
        expectedStartCommands: string[]
    ) {
        const { device } = await this.instance.createDevice(deviceName, {
            bleUuid: this.museBleUuid,
        })

        this.assertDeviceIsTruthy(device)

        const { variant } = FakeMuseController.callsToConstructor[0]!

        assert.isEqualDeep(
            variant.startCommands,
            expectedStartCommands,
            `Did not create the ${deviceName} variant!`
        )
    }

    @test()
    protected static async throwsWithInvalidDeviceName() {
        const invalidName = generateId() as any

        await assert.doesThrowAsync(
            async () => await this.instance.createDevice(invalidName),
            `\n\n Invalid device name: ${invalidName}! \n\n Please choose from: \n\n - Cognionics Quick-20r \n - Govee Thermohygrometer H5074 \n - Muse S Athena \n - Muse S Gen 2 \n - Muse S Gen 1 \n - Muse 2 \n - Muse 1 Gen 2 \n - OpenBCI Cyton \n - Polar H10 \n - Polar H9 \n - Zephyr BioHarness 3 \n\n`
        )
    }

    @test()
    protected static async createsMultipleDevicesAtOnce() {
        const { devices } = await this.createDevices()

        assert.isEqual(
            devices.length,
            this.deviceSpecifications.length,
            'Incorrect length!'
        )
    }

    @test()
    protected static async createsXdfRecorderWithXdfRecordPath() {
        await this.createDevicesWithRecorder()

        assert.isEqualDeep(
            FakeXdfRecorder.callsToConstructor[0]?.xdfRecordPath,
            this.xdfRecordPath,
            'XDF record path does not match!'
        )
    }

    @test()
    protected static async createsXdfRecorderWithStreamQueries() {
        await this.createDevicesWithRecorder()

        assert.isEqualDeep(
            FakeXdfRecorder.callsToConstructor[0]?.streamQueries,
            [
                ...new Set([
                    ...this.cgxStreamQueries,
                    ...this.museSGen2StreamQueries,
                ]),
            ],
            'Stream queries do not match!'
        )
    }

    @test()
    protected static async doesNotDuplicateStreamQueriesForXdfRecorderAcrossDevices() {
        await this.instance.createDevices(this.threeMuseSpecifications, {
            xdfRecordPath: this.xdfRecordPath,
        })

        assert.isEqualDeep(
            FakeXdfRecorder.callsToConstructor[0]?.streamQueries,
            this.museSGen2StreamQueries,
            'Should have passed each stream query exactly once!'
        )
    }

    @test()
    protected static async returnsXdfRecorder() {
        const { recorder } = await this.createDevicesWithRecorder()
        assert.isTruthy(recorder, 'Did not return XdfRecorder!')
    }

    @test()
    protected static async createDeviceCreatesXdfRecorder() {
        await this.createCgxWithRecorder()

        const { xdfRecordPath, streamQueries } =
            FakeXdfRecorder.callsToConstructor[0]!

        assert.isEqualDeep(
            { xdfRecordPath, streamQueries },
            {
                xdfRecordPath: this.xdfRecordPath,
                streamQueries: [...this.cgxStreamQueries],
            },
            'Passed incorrect options to XdfRecorder!'
        )
    }

    @test()
    protected static async createDeviceReturnsXdfRecorder() {
        const { recorder } = await this.createCgxWithRecorder()
        assert.isTruthy(recorder, 'Did not return XdfRecorder!')
    }

    @test()
    protected static async onlyCreatesOneInstanceOfXdfRecorder() {
        await this.createDevicesWithRecorder()

        assert.isEqual(
            FakeXdfRecorder.callsToConstructor.length,
            1,
            'Created multiple instances of XdfRecorder!'
        )
    }

    @test()
    protected static async createDeviceCreatesWebSocketGateway() {
        await this.createDeviceWithGateway()

        assert.isEqualDeep(
            FakeWebSocketServer.callsToConstructor,
            [
                { port: this.webSocketPortStart },
                { port: this.webSocketPortStart + 1 },
            ],
            'Did not create gateway with expected devices!'
        )
    }

    @test()
    protected static async createDeviceReturnsWebSocketGateway() {
        const { gateway } = await this.createDeviceWithGateway()
        assert.isTruthy(gateway, 'Did not return gateway!')
    }

    @test()
    protected static async createDevicesCreatesWebSocketGateway() {
        await this.createDevicesWithGateway()

        assert.isEqualDeep(
            FakeWebSocketServer.callsToConstructor,
            [
                { port: this.webSocketPortStart },
                { port: this.webSocketPortStart + 1 },
                { port: this.webSocketPortStart + 2 },
                { port: this.webSocketPortStart + 3 },
            ],
            'Did not create gateway with expected devices!'
        )
    }

    @test()
    protected static async createDevicesReturnsWebSocketGateway() {
        const { gateway } = await this.createDevicesWithGateway()
        assert.isTruthy(gateway, 'Did not return gateway!')
    }

    @test()
    protected static async createDeviceCreatesEventMarkerEmitterIfRequested() {
        await this.instance.createDevice('Cognionics Quick-20r', {
            createEventMarkerEmitter: true,
        })

        assert.isEqualDeep(
            FakeEventMarkerOutlet.numCallsToConstructor,
            1,
            'Did not create marker outlet!'
        )
    }

    @test()
    protected static async createDeviceReturnsEventMarkerEmitterIfRequested() {
        const { emitter } = await this.createDeviceWithEmitter()
        assert.isTruthy(emitter, 'Did not return event marker emitter!')
    }

    @test()
    protected static async createDevicesCreatesEventMarkerEmitterIfRequested() {
        await this.createDevicesWithEmitter()

        assert.isEqualDeep(
            FakeEventMarkerOutlet.numCallsToConstructor,
            1,
            'Did not create marker emitter!'
        )
    }

    @test()
    protected static async createDevicesReturnsEventMarkerEmitterIfRequested() {
        const { emitter } = await this.createDevicesWithEmitter()
        assert.isTruthy(emitter, 'Did not return event marker emitter!')
    }

    @test()
    protected static async createDevicesRecordsMarkerStreamWithEmitter() {
        await this.instance.createDevices(this.deviceSpecifications, {
            xdfRecordPath: this.xdfRecordPath,
            createEventMarkerEmitter: true,
        })

        assert.isTrue(
            FakeXdfRecorder.callsToConstructor[0]?.streamQueries.includes(
                'type="Markers"'
            ),
            'Did not record the marker stream!'
        )
    }

    @test()
    protected static async createDeviceRecordsMarkerStreamWithEmitter() {
        await this.instance.createDevice('Cognionics Quick-20r', {
            xdfRecordPath: this.xdfRecordPath,
            createEventMarkerEmitter: true,
        })

        assert.isTrue(
            FakeXdfRecorder.callsToConstructor
                .at(-1)
                ?.streamQueries.includes('type="Markers"'),
            'Did not record the marker stream!'
        )
    }

    @test()
    protected static async createDevicesWritesXdfHeaderInfo() {
        const xdfHeaderInfo = { protocol: this.generateId() }

        await this.instance.createDevices(this.deviceSpecifications, {
            xdfRecordPath: this.xdfRecordPath,
            xdfHeaderInfo,
        })

        assert.isEqualDeep(
            FakeXdfRecorder.callsToConstructor[0]?.info,
            xdfHeaderInfo,
            'Did not write the XDF header info!'
        )
    }

    @test()
    protected static async createDeviceWritesXdfHeaderInfo() {
        const xdfHeaderInfo = { protocol: this.generateId() }

        await this.instance.createDevice('Cognionics Quick-20r', {
            xdfRecordPath: this.xdfRecordPath,
            xdfHeaderInfo,
        })

        assert.isEqualDeep(
            FakeXdfRecorder.callsToConstructor.at(-1)?.info,
            xdfHeaderInfo,
            'Did not write the XDF header info!'
        )
    }

    @test()
    protected static async passesBleUuidToMuseController() {
        await this.createMuseController()

        const actual =
            FakeMuseController.callsToConstructor[0].bleOptions.deviceUuid

        assert.isEqual(
            actual,
            this.museBleUuid,
            'Did not create Muse with expected options!'
        )
    }

    private static async createDeviceWithEmitter() {
        return await this.instance.createDevice('Cognionics Quick-20r', {
            createEventMarkerEmitter: true,
        })
    }

    private static async createDevicesWithEmitter() {
        return await this.instance.createDevices(this.deviceSpecifications, {
            createEventMarkerEmitter: true,
        })
    }

    private static async createCgxWithRecorder() {
        return await this.createCgxController({
            xdfRecordPath: this.xdfRecordPath,
        })
    }

    private static async createDevicesWithRecorder() {
        return this.createDevices({ includeXdfRecorder: true })
    }

    private static async createDevicesWithGateway() {
        return this.createDevices({ useWebSocketGateway: true })
    }

    private static async createDevices({
        includeXdfRecorder = false,
        useWebSocketGateway = false,
    } = {}) {
        return await this.instance.createDevices(this.deviceSpecifications, {
            xdfRecordPath: includeXdfRecorder ? this.xdfRecordPath : undefined,
            webSocketPortStart: useWebSocketGateway
                ? this.webSocketPortStart
                : undefined,
        })
    }

    private static async createDeviceWithGateway() {
        return await this.instance.createDevice('Cognionics Quick-20r', {
            webSocketPortStart: this.webSocketPortStart,
        })
    }

    private static async createCgxController(
        options?: DeviceControllerOptions
    ) {
        return this.instance.createDevice('Cognionics Quick-20r', options)
    }

    private static async createMuseController(options?: MuseControllerOptions) {
        return this.instance.createDevice('Muse S Gen 2', {
            bleUuid: this.museBleUuid,
            ...options,
        })
    }

    private static async createCytonController(
        options?: DeviceControllerOptions
    ) {
        return this.instance.createDevice('OpenBCI Cyton', options)
    }

    private static async createGoveeController(
        options?: GoveeControllerOptions
    ) {
        return this.instance.createDevice('Govee Thermohygrometer H5074', {
            deviceUuid: this.goveeDeviceUuid,
            ...options,
        })
    }

    private static async createZephyrController(
        options?: DeviceControllerOptions
    ) {
        return this.instance.createDevice('Zephyr BioHarness 3', options)
    }

    private static assertDeviceIsTruthy(device: DeviceController) {
        assert.isTruthy(device, 'Failed to create device!')
    }

    private static BiosensorDeviceFactory() {
        return BiosensorDeviceFactory.Create() as DeviceFactory
    }
}
