const prompts = require("prompts");
const { getPlatformProxy } = require("wrangler");

async function createAdmin() {
    let cancelled = false;
    const onCancel = () => {
        cancelled = true;
    };
    const { email, password, name } = await prompts([
        { type: "text", name: "email", message: "Admin email" },
        { type: "password", name: "password", message: "Admin password" },
        { type: "text", name: "name", message: "Admin name", initial: "Admin" },
    ], { onCancel });

    if (cancelled) {
        process.exitCode = 130;
        return;
    }
    if (!email || !password) {
        throw new Error("Admin email and password are required.");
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
            import("../src/drizzle/schema.ts"),
        ]);
        const auth = betterAuth({
            database: drizzleAdapter(drizzle(platform.env.D1, { schema }), {
                provider: "sqlite",
            }),
            emailAndPassword: {
                enabled: true,
                disableSignUp: true,
            },
            plugins: [admin({ defaultRole: "user" })],
        });

        const existingUsers = await auth.$context.then((context) =>
            context.internalAdapter.countTotalUsers()
        );
        if (existingUsers > 0) {
            const { confirm } = await prompts({
                type: "confirm",
                name: "confirm",
                message: `Found ${existingUsers} existing user(s). Create an admin anyway?`,
                initial: false,
            }, { onCancel });
            if (cancelled || !confirm) {
                console.log("Create admin cancelled.");
                if (cancelled) process.exitCode = 130;
                return;
            }
        }

        const result = await auth.api.createUser({
            body: {
                email,
                password,
                name: name || "Admin",
                role: "admin",
                data: { emailVerified: true },
            },
        });
        console.log(`Admin user created: ${result.user.email}`);
    } finally {
        await platform.dispose();
    }
}

createAdmin().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
