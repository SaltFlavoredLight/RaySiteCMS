import { drizzle } from 'drizzle-orm/d1';
import { env } from "cloudflare:workers";
import * as schema from "#/drizzle/schema";

const drizzleD1 = drizzle(env.D1, { schema });

/** 
 * The drizzle database instance.
 */
export { schema };
export { drizzleD1 };
export default drizzleD1;