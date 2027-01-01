
import { Hono, type Context, type Next } from 'hono'
import { cors } from "hono/cors";

import { env } from "cloudflare:workers"

import auth from "#/better-auth"; // path to your auth file

// import auth client.
import client from "#/client.html?raw";



// start handler
type HonoVariables = {
    session: any
    user: any
}

type HonoEnv = {
    Bindings: Cloudflare.Env
    Variables: HonoVariables
}


const app = new Hono<HonoEnv>({
        strict: false
    })

// CORS
app.use(
    "/**",
    cors({
        origin: env.FRONTEND_URL, // your frontend
        credentials: true,
    })
);

// to better auth
app.all('/_raysite/api/auth/*', (c) => {
    return auth.handler(c.req.raw);
})

const authMiddleware = async (c: Context<HonoEnv>, next: Next) => {
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("user", session.user);
  c.set("session", session.session);
  return next();
};


app.get('/_raysite/api/v1/profile', authMiddleware, async (c) => {
    const user = c.get("user");
    const session = c.get("session");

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


app.get('/_raysite/api', (c) => {
    return c.json({
        message: 'Hello from RaySite CMS!',
        status: '200 OK',
        timestamp: new Date().toISOString()
    })
})

// route All, this is a SPA.
app.get('/_raysite/dashboard/*', (c) => {
    return c.html(client, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
    });
});

// main app instance
app.get('/_raysite/', (c) => {
    return c.redirect('/_raysite/dashboard')
})

app.get('/', (c) => {
    return c.redirect('/_raysite/dashboard')
})


app.notFound((c) => {
    return c.text('404 NOT FOUND! Please check your data again!', 404)
})


app.onError((err, c) => {
    console.error(`${err}`)
    return c.text('RaySite CMS Hit a Headache...... Dear Carlo, please, please help solve the problem. thanks', 500)
})


export default app

/**
export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx)
  },
}
 */