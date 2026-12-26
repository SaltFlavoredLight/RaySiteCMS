import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  out: './drizzle',
  schema: './src/drizzle/schema/index.ts',
  dialect: 'sqlite',
})