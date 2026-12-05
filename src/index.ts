import { Hono } from 'hono'
// Choose the import that matches your runtime:
import { serveStatic } from 'hono/serve-static'

const app = new Hono()

// 1. Define all your regular routes FIRST
app.get('/', (c) => c.text('Home Page'))
app.get('/api/health', (c) => c.json({ ok: true }))

// 2. Put static file serving at the BOTTOM as a fallback
// Maps URL "/static/logo.png" -> local file "./static/logo.png"
app.use('/*', serveStatic({ root: './assets' }))

export default app