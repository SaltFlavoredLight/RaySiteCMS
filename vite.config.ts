import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
    server: {
        port: 2237
    },
    plugins: [cloudflare()]
})
