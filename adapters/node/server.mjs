import { serve } from '@hono/node-server'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const projectRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)))
process.chdir(projectRoot)

const vite = await createServer({
    root: projectRoot,
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
})

try {
    const { default: runtime } = await vite.ssrLoadModule('/adapters/node/src/index.ts')

    const shutdown = async () => {
        runtime.output?.close()
        await vite.close()
    }

    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
} catch (error) {
    await vite.close()
    throw error
}
