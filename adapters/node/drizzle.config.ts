import { defineConfig } from 'drizzle-kit'

export default defineConfig({
    out: '../../drizzle/kv',
    schema: '../../src/db/schema.ts',
    dialect: 'sqlite',
    dbCredentials: {
        url: '../../users/database/keyvalue.sqlite',
    },
})
