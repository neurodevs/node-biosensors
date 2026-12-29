import PolarDeviceController from '../impl/polar/PolarDeviceController.js'

const polar = await PolarDeviceController.Create({
    bleUuid: undefined,
    model: 'Polar H10',
    xdfRecordPath: './artifacts/polar.xdf',
    logLevel: 'info',
})

console.info('Connecting... (the strap only turns on while worn)')
await polar.connect()

console.info(`Connected to ${polar.bleName} (${polar.bleUuid})!`)

console.info('Streaming for 15 seconds...')
await polar.startStreaming()
await new Promise((resolve) => setTimeout(resolve, 15000))

console.info('Disconnecting...')
await polar.disconnect()

console.info('Done!\n')
