export * from './types.js'

// BiosensorDeviceFactory

export { default as BiosensorDeviceFactory } from './impl/BiosensorDeviceFactory.js'
export * from './impl/BiosensorDeviceFactory.js'

export { default as FakeDeviceFactory } from './testDoubles/DeviceFactory/FakeDeviceFactory.js'
export * from './testDoubles/DeviceFactory/FakeDeviceFactory.js'

// StreamingOrchestrator

export { default as BiosensorStreamingOrchestrator } from './impl/BiosensorStreamingOrchestrator.js'
export * from './impl/BiosensorStreamingOrchestrator.js'

export { default as FakeStreamingOrchestrator } from './testDoubles/StreamingOrchestrator/FakeStreamingOrchestrator.js'
export * from './testDoubles/StreamingOrchestrator/FakeStreamingOrchestrator.js'

// WebSocketGateway

export { default as BiosensorWebSocketGateway } from './impl/BiosensorWebSocketGateway.js'
export * from './impl/BiosensorWebSocketGateway.js'

export { default as FakeWebSocketGateway } from './testDoubles/WebSocketGateway/FakeWebSocketGateway.js'
export * from './testDoubles/WebSocketGateway/FakeWebSocketGateway.js'

export { default as FakeStatusServer } from './testDoubles/WebSocketServer/FakeStatusServer.js'
export * from './testDoubles/WebSocketServer/FakeStatusServer.js'

// --- BIOSENSOR DEVICE CONTROLLERS -----------------------------------------------------------------

// DeviceController

export { default as FakeDeviceController } from './testDoubles/MuseController/FakeMuseController.js'
export * from './testDoubles/MuseController/FakeMuseController.js'

// Cognionics Quick-20r

export { default as CgxDeviceController } from './impl/cognionics/CgxDeviceController.js'
export * from './impl/cognionics/CgxDeviceController.js'

export { default as FakeCgxDeviceController } from './testDoubles/CgxController/FakeCgxController.js'
export * from './testDoubles/CgxController/FakeCgxController.js'

export { default as SpyCgxController } from './testDoubles/CgxController/SpyCgxController.js'
export * from './testDoubles/CgxController/SpyCgxController.js'

// EmotiBit

export { default as EmotibitDeviceController } from './impl/emotibit/EmotibitDeviceController.js'
export * from './impl/emotibit/EmotibitDeviceController.js'

export { default as FakeEmotibitController } from './testDoubles/EmotibitController/FakeEmotibitController.js'
export * from './testDoubles/EmotibitController/FakeEmotibitController.js'

// Govee Thermohygrometer (H5074)

export { default as GoveeDeviceController } from './impl/govee/GoveeDeviceController.js'
export * from './impl/govee/GoveeDeviceController.js'

export { default as FakeGoveeController } from './testDoubles/GoveeController/FakeGoveeController.js'
export * from './testDoubles/GoveeController/FakeGoveeController.js'

export { default as SpyGoveeController } from './testDoubles/GoveeController/SpyGoveeController.js'
export * from './testDoubles/GoveeController/SpyGoveeController.js'

// Muse Headsets (supports all Muse models except Muse 1)

export { default as MuseDeviceController } from './impl/muse/MuseDeviceController.js'
export * from './impl/muse/MuseDeviceController.js'

export { default as FakeMuseController } from './testDoubles/MuseController/FakeMuseController.js'
export * from './testDoubles/MuseController/FakeMuseController.js'

export { default as SpyMuseController } from './testDoubles/MuseController/SpyMuseController.js'
export * from './testDoubles/MuseController/SpyMuseController.js'

// MuseDetector (auto-detects Muse model when not specified)

export { default as MuseModelDetector } from './impl/muse/MuseModelDetector.js'
export * from './impl/muse/MuseModelDetector.js'

export { default as FakeMuseDetector } from './testDoubles/MuseDetector/FakeMuseDetector.js'
export * from './testDoubles/MuseDetector/FakeMuseDetector.js'

export { default as SpyMuseDetector } from './testDoubles/MuseDetector/SpyMuseDetector.js'
export * from './testDoubles/MuseDetector/SpyMuseDetector.js'

// MuseVariant

export { default as MuseBleVariant } from './impl/muse/MuseBleVariant.js'
export * from './impl/muse/MuseBleVariant.js'

// OpenBCI Cyton Board

export { default as CytonDeviceController } from './impl/openbci/CytonDeviceController.js'
export * from './impl/openbci/CytonDeviceController.js'

export { default as FakeCytonController } from './testDoubles/CytonController/FakeCytonController.js'
export * from './testDoubles/CytonController/FakeCytonController.js'

// Polar Chest Straps (H10, H9)

export { default as PolarDeviceController } from './impl/polar/PolarDeviceController.js'
export * from './impl/polar/PolarDeviceController.js'

export { default as FakePolarController } from './testDoubles/PolarController/FakePolarController.js'
export * from './testDoubles/PolarController/FakePolarController.js'

export { default as SpyPolarController } from './testDoubles/PolarController/SpyPolarController.js'
export * from './testDoubles/PolarController/SpyPolarController.js'

// Zephyr BioHarness 3.0

export { default as ZephyrDeviceController } from './impl/zephyr/ZephyrDeviceController.js'
export * from './impl/zephyr/ZephyrDeviceController.js'

export { default as FakeZephyrController } from './testDoubles/ZephyrController/FakeZephyrController.js'
export * from './testDoubles/ZephyrController/FakeZephyrController.js'

export { default as SpyZephyrController } from './testDoubles/ZephyrController/SpyZephyrController.js'
export * from './testDoubles/ZephyrController/SpyZephyrController.js'
