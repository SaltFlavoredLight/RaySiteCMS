// db.ts
import { drizzle } from 'drizzle-orm/d1'
import { env } from 'cloudflare:workers'
import * as schema from '#/drizzle/schema'

const database = drizzle(env.DATABASE, { schema })

export { schema }
export * from '#/drizzle/schema'
export default database