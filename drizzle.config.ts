import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  out: './drizzle',
  schema: './src/drizzle/schema1.ts',
  dialect: 'sqlite',
})