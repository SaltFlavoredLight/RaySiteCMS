import { serve } from '@hono/node-server'
import { createServer } from 'vite'

const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
})

try {
    const { default: app } = await vite.ssrLoadModule('/src/node-app.ts')
    const server = serve({
        fetch: (request) => app.fetch(request),
        port: 2237,
    }, (info) => {
        console.log(`Node.js server listening on http://localhost:${info.port}`)
    })

    const shutdown = async () => {
        server.close()
        await vite.close()
    }

    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
} catch (error) {
    await vite.close()
    throw error
}
