import { blob, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const kvEntries = sqliteTable('kv_entries', {
    key: text('key').primaryKey(),
    value: blob('value', { mode: 'buffer' }).notNull(),
    metadata: text('metadata'),
    expiration: integer('expiration'),
})
