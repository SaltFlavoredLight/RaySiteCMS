/// <reference types="@cloudflare/workers-types" />

import { drizzle } from 'drizzle-orm/d1'
import type { RuntimeEnvironment, StorageAPI } from '../../../src/storage'

export interface CloudflareStorageBindings {
    DB: D1Database
    KV: KVNamespace
    BUCKET: R2Bucket
}

export interface CloudflareAppEnvironment extends RuntimeEnvironment {
    Bindings: CloudflareStorageBindings
}

export interface CloudflareStorageAPI extends StorageAPI {
    database: ReturnType<typeof drizzle>
    keyvalue: KVNamespace
    objects: R2Bucket
}

export const createCloudflareStorage = (bindings: CloudflareStorageBindings): CloudflareStorageAPI => ({
    database: drizzle(bindings.DB),
    keyvalue: bindings.KV,
    objects: bindings.BUCKET,
})
