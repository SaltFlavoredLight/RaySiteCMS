import { Hono } from 'hono'
import { pageRequest, notFoundRequest } from './pages'
import { themeHandler, assetsUploadsHandling } from './themeAssets'
import { Services, type AppEnv } from './service'

const app = new Hono<AppEnv>()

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
