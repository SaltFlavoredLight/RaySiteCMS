import { serve } from '@hono/node-server'
import type { Hono } from 'hono'
import type { RuntimeEnvironment } from '../../../src/storage'
import storage from './storage'

export interface NodeRuntimeOptions {
    port?: number
}

export class NodeRuntime {
    readonly services = storage
    output?: ReturnType<typeof serve>
    private readonly port: number

    constructor(options: NodeRuntimeOptions = {}) {
        this.port = options.port ?? Number(process.env.PORT ?? 2237)
        if (!Number.isInteger(this.port) || this.port < 0 || this.port > 65535) {
            throw new RangeError(`Invalid Node.js server port: ${this.port}`)
        }
    }

    attach(app: Hono<RuntimeEnvironment>): this {
        this.output = serve({
            fetch: (request) => app.fetch(request),
            port: this.port,
        }, (info) => {
            console.log(`Node.js server listening on http://localhost:${info.port}`)
        })

        return this
    }
}
