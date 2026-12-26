import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import drizzle, { users } from '#/drizzle'

const app = new Hono<{
  Bindings: Env
  Variables: { database: typeof drizzle }
}>()

app.use(async (c, next) => {
  c.set('database', drizzle)
  await next()
})



export default app