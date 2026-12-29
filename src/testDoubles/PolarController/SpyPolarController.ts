import PolarDeviceController, {
    PolarControllerConstructorOptions,
} from '../../impl/polar/PolarDeviceController.js'

export default class SpyPolarController extends PolarDeviceController {
    public constructor(options: PolarControllerConstructorOptions) {
        super(options)
    }

    public getDeviceId() {
        return this.deviceId
    }

    public getBle() {
        return this.ble
    }

    public getState() {
        return this.state
    }
}
