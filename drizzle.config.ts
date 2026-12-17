import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle',
  schema: './src/drizzle/schema.ts', // Path to your schema file
  dialect: 'sqlite',
});
