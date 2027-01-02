import WebSocket, { WebSocketServer } from 'ws'
import {
    LocalWebSocketServer,
    LslOutlet,
    LslWebSocketBridge,
    LslWsBridge,
    LslWsBridgeOptions,
} from '@neurodevs/node-lsl'

import { DeviceController } from '../types.js'

export default class BiosensorWebSocketGateway implements WebSocketGateway {
    public static Class?: WebSocketGatewayConstructor
    public static PublicWSS: StatusServerConstructor = WebSocketServer
    public static LocalWSS: StatusServerConstructor = LocalWebSocketServer

    private bridges: LslWsBridge[]
    private deviceStreams: readonly DeviceStreams[]
    private statusServer: StatusServer
    private disconnectListeners: (() => void)[]
    private isOpen = false
    private isDestroyed = false

    protected constructor(options: WebSocketGatewayConstructorOptions) {
        const { bridges, deviceStreams, statusServer } = options

        this.bridges = [...bridges]
        this.deviceStreams = deviceStreams
        this.statusServer = statusServer

        this.statusServer.on('connection', (client) =>
            client.send(this.statusPayload)
        )

        this.disconnectListeners = this.addDisconnectingListeners(deviceStreams)
    }

    public static async Create(
        devices: readonly DeviceController[],
        options?: WebSocketGatewayOptions
    ) {
        const {
            listenPortStart = 8080,
            statusPort = listenPortStart - 1,
            useLocalServers = true,
        } = options ?? {}

        const { bridges, deviceStreams } = await this.createBridgesFrom(
            devices,
            listenPortStart,
            useLocalServers
        )

        const StatusServer = useLocalServers ? this.LocalWSS : this.PublicWSS
        const statusServer = new StatusServer({ port: statusPort })

        return new (this.Class ?? this)({
            bridges,
            deviceStreams,
            statusServer,
        })
    }

    private addDisconnectingListeners(deviceStreams: readonly DeviceStreams[]) {
        return deviceStreams.map(({ device, bridges }) =>
            device.addStateListener((state) => {
                if (state === 'disconnecting') {
                    this.destroyAll(bridges)
                }
                this.broadcastStatus()
            })
        )
    }

    private destroyAll(bridges: readonly LslWsBridge[]) {
        for (const bridge of bridges) {
            if (this.bridges.includes(bridge)) {
                bridge.destroy()
                this.bridges = this.bridges.filter((live) => live !== bridge)
            }
        }
    }

    private broadcastStatus() {
        const payload = this.statusPayload

        for (const client of this.statusServer.clients) {
            if (client.readyState === WebSocket.OPEN) {
                client.send(payload)
            }
        }
    }

    private get statusPayload() {
        return JSON.stringify({
            devices: this.deviceStreams.map(({ device, listenPorts }) => ({
                deviceName: device.deviceName,
                identifier: device.identifier,
                state: device.state,
                listenPorts,
                streams: device.outlets.map((outlet, i) =>
                    this.streamStatusFor(outlet, listenPorts[i])
                ),
            })),
        })
    }

    private streamStatusFor(outlet: LslOutlet, listenPort: number) {
        const { name, type, channelNames, sampleRateHz, descElements } = outlet

        return {
            name,
            type,
            channelNames,
            sampleRateHz,
            listenPort,
            desc: descElements,
        }
    }

    public open() {
        if (!this.isOpen) {
            this.throwIfGatewayIsDestroyed(this.cannotOpenMessage)
            this.activateLslWebSocketBridges()
            this.isOpen = true
        } else {
            console.warn('Cannot open gateway because it is already open.')
        }
    }

    private throwIfGatewayIsDestroyed(err: string) {
        if (this.isDestroyed) {
            throw new Error(err)
        }
    }

    private readonly cannotOpenMessage = `\n\n Cannot open gateway after destroying it! \n\n Please create and open a new instance. \n`

    private activateLslWebSocketBridges() {
        this.bridges.forEach((bridge) => bridge.activate())
    }

    public close() {
        if (this.isOpen) {
            this.deactivateLslWebSocketBridges()
            this.isOpen = false
        } else {
            if (this.isDestroyed) {
                this.throwIfGatewayIsDestroyed(this.cannotCloseMessage)
            } else {
                console.warn('Cannot close gateway because it is not open.')
            }
        }
    }

    private readonly cannotCloseMessage = `\n\n Cannot close gateway after destroying it! \n\n Please create a new instance. \n`

    private deactivateLslWebSocketBridges() {
        this.bridges.forEach((bridge) => bridge.deactivate())
    }

    public destroy() {
        if (!this.isDestroyed) {
            this.closeGatewayIfOpenBeforeDestroying()
            this.destroyAll(this.bridges)
            this.stopServingDeviceStatus()
            this.isDestroyed = true
        } else {
            console.warn(
                'Cannot destroy gateway because it is already destroyed.'
            )
        }
    }

    private closeGatewayIfOpenBeforeDestroying() {
        if (this.isOpen) {
            this.close()
        }
    }

    private stopServingDeviceStatus() {
        this.disconnectListeners.forEach((disconnect) => disconnect())
        this.statusServer.close()
        this.statusServer.clients.forEach((client) => client.terminate())
    }

    private static async createBridgesFrom(
        devices: readonly DeviceController[],
        listenPortStart: number,
        useLocalServers: boolean
    ) {
        let currentListenPort = listenPortStart

        const bridges: LslWsBridge[] = []
        const deviceStreams: DeviceStreams[] = []

        for (const device of devices) {
            const listenPorts: number[] = []

            for (const outlet of device.outlets) {
                const listenPort = currentListenPort++
                const bridge = await this.createBridgeFrom(
                    outlet,
                    listenPort,
                    useLocalServers
                )

                bridges.push(bridge)
                listenPorts.push(listenPort)
            }

            deviceStreams.push({
                device,
                listenPorts,
                bridges: bridges.slice(-listenPorts.length),
            })
        }

        return { bridges, deviceStreams }
    }

    private static async createBridgeFrom(
        outlet: LslOutlet,
        listenPort: number,
        isLocalOnly: boolean
    ) {
        const { sourceId, chunkSize } = outlet

        return this.LslWebSocketBridge({
            sourceId,
            chunkSize,
            listenPort,
            isLocalOnly,
        })
    }

    private static async LslWebSocketBridge(options: LslWsBridgeOptions) {
        return LslWebSocketBridge.Create(options)
    }
}

export interface WebSocketGateway {
    open(): void
    close(): void
    destroy(): void
}

export interface WebSocketGatewayOptions {
    listenPortStart?: number
    statusPort?: number
    useLocalServers?: boolean
}

export type WebSocketGatewayConstructor = new (
    options: WebSocketGatewayConstructorOptions
) => WebSocketGateway

export interface WebSocketGatewayConstructorOptions {
    bridges: readonly LslWsBridge[]
    deviceStreams: readonly DeviceStreams[]
    statusServer: StatusServer
}

export interface DeviceStreams {
    device: DeviceController
    listenPorts: readonly number[]
    bridges: readonly LslWsBridge[]
}

export type StatusServerConstructor = new (options: {
    port: number
}) => StatusServer

export interface StatusServer {
    clients: Set<StatusServerClient>
    on(
        event: 'connection',
        listener: (client: StatusServerClient) => void
    ): unknown
    close(): void
}

export interface StatusServerClient {
    readyState: number
    send(data: string): void
    terminate(): void
}
