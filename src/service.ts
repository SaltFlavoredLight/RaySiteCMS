import type { D1Database, KVNamespace, R2Bucket } from '@cloudflare/workers-types'
import { drizzle } from 'drizzle-orm/d1'
import { storageSchema } from './schema'

export interface ServicesEnv {
    DB: D1Database
    KV: KVNamespace
    BUCKET: R2Bucket
}

export type AppEnv = {
    Bindings: ServicesEnv
    Variables: { services: Services }
}

export class Services {
    readonly d1
    readonly kv
    readonly r2

    constructor(env: ServicesEnv) {
        this.d1 = drizzle(env.DB, { schema: storageSchema })

        this.kv = {
            get: (key: string) => env.KV.get(key),
            put: (key: string, value: string) => env.KV.put(key, value),
            delete: (key: string) => env.KV.delete(key),
            list: () => env.KV.list(),
        }

        this.r2 = {
            get: (key: string) => env.BUCKET.get(key),
            put: (key: string, value: Parameters<R2Bucket['put']>[1]) =>
                env.BUCKET.put(key, value),
            delete: (keys: string | string[]) => env.BUCKET.delete(keys),
            list: () => env.BUCKET.list(),
        }
    }
}

export default Services