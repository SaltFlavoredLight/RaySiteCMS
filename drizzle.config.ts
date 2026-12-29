import { defineConfig } from 'drizzle-kit'

export default defineConfig({
    schema: './src/drizzle/schema/index.ts',
    out: './drizzle/d2',
    dialect: 'sqlite',
})
