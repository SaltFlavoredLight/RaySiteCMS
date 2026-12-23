import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  out: './drizzle/d2',
  schema: './src/drizzle/schema/d2.ts',
  dialect: 'sqlite',
})