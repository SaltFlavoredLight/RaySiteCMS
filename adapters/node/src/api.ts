/// <reference types="@cloudflare/workers-types" />

import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import type { StorageAPI } from '../../../src/storage'

export interface NodeStorageAPI extends StorageAPI {
    database: BetterSQLite3Database
    keyvalue: KVNamespace
    objects: R2Bucket
}
