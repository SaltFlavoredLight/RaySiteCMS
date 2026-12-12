import { Hono } from 'hono'
import { pageRequest, notFoundRequest } from './pages'
import { themeHandler, assetsUploadsHandling } from './themeAssets'
import { Services, type ServicesEnv } from './service'

const app = new Hono<{ 
    Bindings: ServicesEnv; 
    Variables: { services: Services } 
}>()

// binding storage service
app.use('*', async (c, next) => {
    c.set('services', new Services(c.env))
    await next()
})


// system static assets
app.get('/raysite-static/system/*', (c) => {
    return c.notFound() // There have no System Static Assets - and it maybe will never have system assets.
})

app.get('/raysite-static/theme/*', themeHandler)

app.get('/raysite-static/uploads/*', assetsUploadsHandling)

app.get('/*', pageRequest)

app.notFound(notFoundRequest)

app.onError((err, c) => {
    console.error(err)
    return c.body('500 Internal Server Error - Sorry, there have some problem on us.', 500, { 'Content-Type': 'text/plain; charset=utf-8' })
})

export default app

/**
 * import { Hono } from 'hono'
import { Storage, type StorageEnv } from './storage'

const app = new Hono<{ Bindings: StorageEnv }>()

app.get('/asset/*', async (c) => {
    const storage = new Storage(c.env)
    const key = c.req.path.replace(/^\/asset\//, '')
    const data = await storage.objects.read(key)

    if (!data) {
        return c.text('Not found', 404)
    }

    return typeof data === 'string' ? c.text(data) : c.body(data)
})

export default app
 */