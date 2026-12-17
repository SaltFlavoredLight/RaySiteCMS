import { betterAuth } from "better-auth";

export const auth = betterAuth({
    // @ts-expect-error skip this database step right now, we will use Drzzle later after setup.
    database: new Database("./sqlite.db"), 
});