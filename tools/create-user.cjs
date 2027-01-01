const prompts = require("prompts");
const { getPlatformProxy } = require("wrangler");

async function createUser() {
    const role = process.argv[2] || "user";
    if (role !== "admin" && role !== "user") {
        throw new Error('Role must be "admin" or "user".');
    }

    const accountType = role === "admin" ? "Admin" : "User";
    let cancelled = false;
    const onCancel = () => {
        cancelled = true;
    };
    const { email, password, name } = await prompts([
        { type: "text", name: "email", message: `${accountType} email` },
        { type: "password", name: "password", message: `${accountType} password` },
        { type: "text", name: "name", message: `${accountType} name`, initial: accountType },
    ], { onCancel });

    if (cancelled) {
        process.exitCode = 130;
        return;
    }
    if (!email || !password) {
        throw new Error(`${accountType} email and password are required.`);
    }

    const platform = await getPlatformProxy({
        configPath: "./wrangler.jsonc",
        remoteBindings: false,
    });

    try {
        const [{ betterAuth }, { drizzleAdapter }, { admin }, { drizzle }, schema] = await Promise.all([
            import("better-auth/minimal"),
            import("better-auth/adapters/drizzle"),
            import("better-auth/plugins"),
            import("drizzle-orm/d1"),
            import("../src/drizzle/schema/auth.ts"),
        ]);
        const auth = betterAuth({
            database: drizzleAdapter(drizzle(platform.env.DATABASE, { schema }), {
                provider: "sqlite",
            }),
            emailAndPassword: {
                enabled: true,
                disableSignUp: true,
            },
            plugins: [admin({ defaultRole: "user" })],
        });

        const result = await auth.api.createUser({
            body: {
                email,
                password,
                name: name || accountType,
                role,
                data: { emailVerified: true },
            },
        });
        console.log(`${accountType} user created: ${result.user.email}`);
    } finally {
        await platform.dispose();
    }
}

createUser().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
