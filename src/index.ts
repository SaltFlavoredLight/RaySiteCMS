import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import Drizzle2, { users } from './drizzle'


const app = new Hono<{
  Bindings: Env
  Variables: { database: typeof Drizzle2 }
}>()

app.use(async (c, next) => {
  c.set('database', Drizzle2)
  await next()
})


app.get('/users', async (c) => {
  const allUsers = await c.var.database.select().from(users)
  return c.json(allUsers)
})

app.get('/users/:id', async (c) => {
  const id = Number(c.req.param('id'))
  const user = await c.var.database
    .select()
    .from(users)
    .where(eq(users.id, id))
    .get()
  if (!user) {
    return c.json({ message: 'User not found' }, 404)
  }
  return c.json(user)
})

app.post('/users', async (c) => {
  const body = await c.req.json<{ email: string; name?: string }>()
  const [user] = await c.var.database
    .insert(users)
    .values({ email: body.email, name: body.name })
    .returning()
  return c.json(user, 201)
})

app.post('/users/batch', async (c) => {
  const [, , allUsers] = await c.var.database.batch([
    c.var.database.insert(users).values({ email: 'bob@example.com' }),
    c.var.database.insert(users).values({ email: 'carol@example.com' }),
    c.var.database.select().from(users),
  ])
  return c.json(allUsers, 201)
})

export default app