import { drizzle } from 'drizzle-orm/d1';

export default {
  async fetch(request: Request, env: Env) {
    const db = drizzle(env.D1);
    // e.g., const results = await db.select().from(users);
  },
};
