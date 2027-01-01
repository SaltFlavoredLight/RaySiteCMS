import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import drizzleD1 from "#/drizzle";
// import { hashPassword, verifyPassword } from "#/better-auth/passwordHash";
import { env, waitUntil } from "cloudflare:workers";

// admin
import { admin } from "better-auth/plugins";
import { twoFactor } from "better-auth/plugins"
import { passkey } from "@better-auth/passkey"


// config your providers here.
const loginOptions = {
    github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET
    }
};



export const auth = betterAuth({
    // config
    appName: "RaySite CMS",
    basePath: "/_raysite/api/auth/",

    // user information
    user: {
        modelName: "user",
        additionalFields: {
            userProfile: {
                type: "string",
                required: false,
                defaultValue: "{}",
            },
            userRoles: {
                type: "string",
                required: false,
                defaultValue: "{}",
                input: false,
            },
        },
        changeEmail: {
            enabled: true,
            updateEmailWithoutVerification: true
        },
        deleteUser: {
            enabled: false,
        }
    },

    // sesstion config
    session: {
        // MISTAKE, count KV storage for session caching
        // remember, WE DON'T HAVE ANY SECONDARY STORAGE SYSTEM
        modelName: "session",
        expiresIn: 604800,
        updateAge: 86400,
        disableSessionRefresh: true, // Disable session refresh so that the session is not updated regardless of the `updateAge` option. (default: `false`)
        additionalFields: { // Additional fields for the session table
            sessionType: {
                type: "string",
                required: false,
                defaultValue: "standard",
            },
        },

        cookieCache: {
            enabled: true, // set to false if you don't mind about D1 bills.
            maxAge: 300, // 5 minutes - enough
            strategy: "jwt"
        }
    },

    // account setting
    account: {
        modelName: "account",
        encryptOAuthTokens: true,
        storeStateStrategy: "database",
        storeAccountCookie: true, // Store provider account data after OAuth flow in an encrypted cookie (useful for database-less flows)
        accountLinking: {
            enabled: true,
            trustedProviders: Object.keys(loginOptions),
            allowDifferentEmails: true // set to false if you just want company emails.
        }
    },

    // Drizzle Database Adapter
    database: drizzleAdapter(drizzleD1, {
        provider: "sqlite",
    }),

    // Login Option
    emailAndPassword: {
        enabled: true,
        disableSignUp: true,
        requireEmailVerification: false,
        minPasswordLength: 8,
        maxPasswordLength: 128,
        /*
        enable this in case you find CPU time limit.

        password: {
            hash: hashPassword,
            verify: verifyPassword,
        }
        */
    },

    rateLimit: {
        enabled: true,
        modelName: "rateLimit",
        window: 10,
        max: 100,
        customRules: {
            "/sign-in/email": {
                window: 10,
                max: 10
            },
            "/two-factor": {
                window: 10,
                max: 3
            }
        },
        storage: "database"
    },

    socialProviders: {
        github: loginOptions.github
    },

    // Plugins
    plugins: [
        admin({
            defaultRole: "user",
        }),
        twoFactor(),
        passkey()
    ],

    // Advanced configuration can be added here if needed
    advanced: {
        ipAddress: {
            ipAddressHeaders: ["cf-connecting-ip"], // the system will use Cloudflare's IP header to determine the client's IP address
        },

        cookies: {
            session_token: {
                name: "raysite_auth_session",
                attributes: {
                    httpOnly: true,
                    secure: true,
                },
            },
        },
        cookiePrefix: "raysite",
        database: {
            defaultFindManyLimit: 100,
            joins: false,
            validateSchema: true,
        },
        // Background tasks configuration (e.g., for Cloudflare Workers)
        /*
        backgroundTasks: {
			handler: (promise) => { waitUntil(promise) }
		},
        */
        skipTrailingSlashes: true
    },
});

export default auth