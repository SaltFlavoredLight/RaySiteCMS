import { drizzle } from 'drizzle-orm/d1';
import { env } from "cloudflare:workers";
import * as schema from "#/drizzle/schema/index";

// that's the function that create Database
const database = drizzle(env.DATABASE, { schema })

// that's the function that create Database with a given D1Database instance - use only when you are not use default database
const createDatabase = (database: D1Database) => drizzle(database, { schema })

// export All
export { database, createDatabase, schema }
export * from '#/drizzle/schema/index'
export default database
