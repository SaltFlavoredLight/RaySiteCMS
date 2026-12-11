import { Hono, type Context } from 'hono'
import { pageRequest, notFoundRequest } from './pages'
import { themeHandler, assetsUploadsHandling } from './themeAssets'
import type { RuntimeEnvironment, StorageAPI } from './storage'

export const App = <E extends RuntimeEnvironment>(
    services: StorageAPI | ((context: Context<E>) => StorageAPI),
) => {
    const getServices = typeof services === 'function' ? services : () => services
    const app = new Hono<E>()

    app.use('*', async (c, next) => {
        c.set('storage', getServices(c))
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
