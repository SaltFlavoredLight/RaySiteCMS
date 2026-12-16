import { defineConfig } from 'cf/config'
import { bindings } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'raysitecms',
    compatibilityDate: '2026-12-08',
    entrypoint,
    env: {
      BETTER_AUTH_URL: bindings.text('http://localhost:2237'),
      BETTER_AUTH_SECRET: bindings.secret(),
      DATABASE_URL: bindings.secret(),
    }
  }
})
