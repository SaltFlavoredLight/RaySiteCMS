import type { AppContext, Next, AppType } from '#src/honoAppType.js'
import { Hono } from 'hono'
import pageRequest from '#/public/pages'
import aboutHTML from '#/public/info'
import themeHandler from '#/public/themeAssets'
import mediaHandler from '#/public/medias'
import auth from "#/better-auth";
import { cors } from "hono/cors";
import { env } from "cloudflare:workers"
import client from "#/client.html?raw";

// a new Hono App
const app = new Hono<AppType>()



// CORS
app.use(
    "/**",
    cors({
        origin: env.FRONTEND_URL, // your frontend
        credentials: true,
    })
);


// Auth
app.all('/_raysite/api/auth/*', (c) => {
    return auth.handler(c.req.raw);
})

const authMiddleware = async function(c: AppContext, next: Next) {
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



// protected routes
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



// health
app.get('/_raysite/api/health', (c) => {
    return c.json({
        message: 'Hello from RaySite CMS!',
        version: '0.1.0',
        status: '200 OK',
        description: 'RaySite CMS is an Open Source CMS, for more, visit /_raysite/about on this domain',
        timestamp: new Date().toISOString()
    })
})





// route All, this is a SPA.
app.get('/_raysite/dashboard/*', (c) => {
    return c.html(client, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
    });
});

// redirect to Admin Page
app.get('/_raysite', (c) => c.redirect('/_raysite/dashboard'))

// about us
app.get('/_raysite/about', (c) => c.html(aboutHTML))

// media
app.get('/_raysite/medias/*', mediaHandler)

// themes
app.get('/_raysite/themes/:id/*', themeHandler)

// All Pages
app.get('/*', pageRequest)


// Not Found Errors
app.notFound((c) => {
    return c.text(
        '404 NOT FOUND! Please check your data again!', 
        404
    )
})

// Server Errors
app.onError((err, c) => {
    console.error(`${err}`)
    return c.text(
        'RaySite CMS Hit a Headache...... Dear Carlo, please, please help solve the problem. thanks', 
        500
    )
})

export default app

/**
export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx)
  },
}
 */