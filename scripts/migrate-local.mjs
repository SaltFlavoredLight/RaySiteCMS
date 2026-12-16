import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
})

await client.connect()

try {
  await migrate(drizzle(client), { migrationsFolder: './drizzle' })
  console.log('Local migrations applied')
} finally {
  await client.end()
}
