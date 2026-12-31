import { Hono } from 'hono'
import { pageRequest } from '#/public/pages'
import aboutHTML from '#/public/info'
import { mediaHandler, themeHandler } from '#/public/themeAssets'

const app = new Hono<{ Bindings: CloudflareBindings }>()

// redirect to Admin Page
app.get('/_raysite', (c) => c.redirect('/_raysite/admin'))

// about us
app.get('/_raysite/about', (c) => c.html(aboutHTML))

// #region public Routes


// media
app.get('/_raysite/medias/*', mediaHandler)

// themes
app.get('/_raysite/themes/:id/*', themeHandler)


// #endregion

app.get('/*', pageRequest)

app.notFound((c) => c.text('404 Not Found', 404))

app.onError((err, c) => {
    console.error(err)
    return c.body('500 Internal Server Error - Sorry, there have some problem on us.', 500, { 'Content-Type': 'text/plain; charset=utf-8' })
})

export default app
