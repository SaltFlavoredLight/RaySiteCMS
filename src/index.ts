import { Hono } from 'hono'
import drizzle from '#/drizzle'

const app = new Hono<{
  Bindings: Env
  Variables: { database: typeof drizzle }
}>()

export default app