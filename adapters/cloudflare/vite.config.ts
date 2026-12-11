import { cloudflare } from '@cloudflare/vite-plugin'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { defineConfig } from 'vite'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

export default defineConfig({
    root: projectRoot,
    server: {
        port: 2237
    },
    plugins: [cloudflare({ configPath: 'adapters/cloudflare/wrangler.jsonc' })]
})
