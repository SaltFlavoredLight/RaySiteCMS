/// <reference types="@cloudflare/workers-types" />

import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import type { DrizzleD1Database } from 'drizzle-orm/d1'

export interface StorageAPI {
    database: BetterSQLite3Database | DrizzleD1Database
    keyvalue: KVNamespace
    objects: R2Bucket
}
