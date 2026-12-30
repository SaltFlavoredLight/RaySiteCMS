import { Hono } from 'hono'
import { pageRequest } from '#/public/pages'
import { aboutHandler } from '#/public/info'
import { mediaHandler, themeHandler } from '#/public/themeAssets'

const app = new Hono<{ Bindings: CloudflareBindings }>()

app.get('/_raysite', (c) => c.redirect('/_raysite/admin'))

app.get('/_raysite/about', aboutHandler)

app.get('/_raysite/medias/*', mediaHandler)

app.get('/_raysite/themes/:id/*', themeHandler)

app.get('/*', pageRequest)

app.notFound((c) => c.text('404 Not Found', 404))

app.onError((err, c) => {
    console.error(err)
    return c.body('500 Internal Server Error - Sorry, there have some problem on us.', 500, { 'Content-Type': 'text/plain; charset=utf-8' })
})

export default app
