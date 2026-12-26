import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import drizzleD1 from "#/drizzle";

// admin
import { admin } from "better-auth/plugins";

const auth = betterAuth({
    database: drizzleAdapter(drizzleD1, {
        provider: "sqlite",
    }),

    emailAndPassword: {
        enabled: true,
        disableSignUp: true
    },

    socialProviders: {
    },

    plugins: [
        admin({
            defaultRole: "user",
        }),
    ],
});

export { auth }
export default auth