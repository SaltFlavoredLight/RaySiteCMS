import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1'
import { users } from './schema/d2'
import { eq } from 'drizzle-orm'

import type { Context } from 'hono'
    
function createDrizzle(c: Context) {
    return drizzle(c.env.D2)
}

export default createDrizzle