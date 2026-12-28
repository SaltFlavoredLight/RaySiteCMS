import auth from "#/better-auth"; // path to your auth file

// import auth client.
import client from "#/client.html" ;

export default {
    async fetch(request: Request) {
        const url = new URL(request.url);

        if (url.pathname.startsWith("/_raysite/api/auth")) {
            return auth.handler(request);
        }

        if (url.pathname === "/_raysite/api/v1/profile" && request.method === "GET") {
            const sessionData = await auth.api.getSession({
                headers: request.headers,
            });

            if (!sessionData) {
                return Response.json({ error: "Unauthorized" }, { status: 401 });
            }

            const { user, session } = sessionData;

            return Response.json({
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
        }

        if (url.pathname === "/_raysite/api" && request.method === "GET") {
            return Response.json({ message: "API is working" });
        }

        if (url.pathname === "/" && request.method === "GET") {
            // for HTML code, run this:
            return new Response((client), {
                headers: { "Content-Type": "text/html; charset=utf-8" },
            });
        }

        return new Response("Not found", { status: 404 });
    },
};