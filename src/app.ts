import { Hono, type Context } from 'hono'
import { pageRequest, notFoundRequest } from './pages'
import { themeHandler, assetsUploadsHandling } from './themeAssets'
import type { CloudflareAppEnvironment } from './storage'
import type { StorageAPI } from './adapter/api'

export const createApp = (
    getStorage: (context: Context<CloudflareAppEnvironment>) => StorageAPI,
) => {
    const app = new Hono<CloudflareAppEnvironment>()

    app.use('*', async (c, next) => {
        c.set('storage', getStorage(c))
        await next()
    })

    app.get('/raysite-static/system/*', (c) => c.notFound())
    app.get('/raysite-static/theme/*', themeHandler)
    app.get('/raysite-static/uploads/*', assetsUploadsHandling)
    app.get('/*', pageRequest)

    app.notFound(notFoundRequest)
    app.onError((err, c) => {
        console.error(err)
        return c.body(
            '500 Internal Server Error - Sorry, there have some problem on us.',
            500,
            { 'Content-Type': 'text/plain; charset=utf-8' },
        )
    })

    return app
}
