import { Hono } from 'hono'

import { env } from "cloudflare:workers"

import auth from "#/better-auth"; // path to your auth file

// import auth client.
import client from "#/client.html?raw";



// start handler
type HonoVariables = {
    // nothing needed right now 😄
}

type HonoEnv = {
    Bindings: Cloudflare.Env
    Variables: HonoVariables
}


const App = new Hono<HonoEnv>({
        strict: false
    })

// CORS
App.use(
    "/**",
    cors({
        origin: "http://localhost:3001", // your frontend
        allowHeaders: ["Content-Type", "Authorization"],
        allowMethods: ["POST", "GET", "OPTIONS"],
        credentials: true,
    })
);

App.all('/_raysite/api/auth/**', (c) => {
    return auth.handler(c.req.raw);
})

App.get('/_raysite/api/v1/profile', async (c) => {
    const sessionData = await auth.api.getSession(c.req.raw);

    if (!sessionData) {
        return c.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { user, session } = sessionData;

    return c.json({
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            emailVerified: user.emailVerified,
            image: user.image,
            role: user.role,
        },
        session: {
            id: session.id,
            expiresAt: session.expiresAt,
            impersonatedBy: session.impersonatedBy,
        },
    });
})

App.get('/_raysite/api', (c) => {
    return c.json({
        message: 'Hello from RaySite CMS!',
        status: '200 OK',
        timestamp: new Date().toISOString()
    })
})

App.get('/', (c) => {
    return c.html(client, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
    });
});

App.notFound((c) => {
    return c.text('404 NOT FOUND! Please check your data again!', 404)
})

App.onError((err, c) => {
    console.error(`${err}`)
    return c.text('RaySite CMS Hit a Headache...... Dear Carlo, please, please help solve the problem. thanks', 500)
})

export default App

/**
export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx)
  },
}
 */