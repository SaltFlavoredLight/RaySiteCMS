import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { betterAuth } from 'better-auth/minimal';
import { betterAuthOptions } from './options';
import * as schema from "../../db/schema";

/**
 * Better Auth Instance
 */
export const auth = (env: Env) => {
    const sql = neon(env.DATABASE_URL);
    const db = drizzle(sql, { schema });

    return betterAuth({
        ...betterAuthOptions,
        database: drizzleAdapter(db, { provider: 'pg', schema }),
        baseURL: env.BETTER_AUTH_URL,
        secret: env.BETTER_AUTH_SECRET,

        // Additional options that depend on env ...
    });
};