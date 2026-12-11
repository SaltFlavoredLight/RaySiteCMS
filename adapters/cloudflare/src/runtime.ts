import type { Hono } from 'hono'
import { createCloudflareStorage, type CloudflareAppEnvironment, type CloudflareStorageAPI, type CloudflareStorageBindings } from './storage'

export class CloudflareRuntime {
    private application?: Hono<CloudflareAppEnvironment>

    services(bindings: CloudflareStorageBindings): CloudflareStorageAPI {
        return createCloudflareStorage(bindings)
    }

    attach(app: Hono<CloudflareAppEnvironment>): this {
        this.application = app
        return this
    }

    get output(): Hono<CloudflareAppEnvironment> {
        if (!this.application) throw new Error('Attach the application before reading the Cloudflare runtime output.')
        return this.application
    }
}
