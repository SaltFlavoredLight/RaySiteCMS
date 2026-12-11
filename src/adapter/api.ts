/// <reference types="@cloudflare/workers-types" />

import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'

export interface StorageAPI {
    database: BetterSQLite3Database
    keyvalue: KVNamespace
    objects: R2Bucket
}
