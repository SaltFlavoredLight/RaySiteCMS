import { drizzle } from 'drizzle-orm/d1'
import type { StorageAPI } from './api'

export interface CloudflareStorageBindings {
    DB: D1Database
    KV: KVNamespace
    BUCKET: R2Bucket
}

export interface CloudflareAppEnvironment {
    Bindings: CloudflareStorageBindings
    Variables: {
        storage: StorageAPI
    }
}

export const createCloudflareStorage = (bindings: CloudflareStorageBindings): StorageAPI => ({
    database: drizzle(bindings.DB),
    keyvalue: bindings.KV,
    objects: bindings.BUCKET,
})
