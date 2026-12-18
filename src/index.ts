import { auth } from "#/better-auth"; // path to your auth file

export default {
    async fetch(request: Request) {
        const url = new URL(request.url);

        if (url.pathname.startsWith("/api/auth/")) {
            return auth.handler(request);
        }

        if (url.pathname === "/api" && request.method === "GET") {
            return Response.json({ message: "API is working" });
        }

        if (url.pathname === "/" && request.method === "GET") {
            // for HTML code, run this:
            /**
             * import { createAuthClient } from "better-auth/client"
             * export const authClient = createAuthClient({
             *    // The base URL of the server (optional if you're using the same domain)
             *    baseURL: "http://localhost:3000"
             * })
             * 
             * also can:
             * export const { signIn, signUp, useSession } = createAuthClient()
             */

            const html = `
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sign in</title>
</head>
<body>
    <main>
        <h1>Sign in</h1>
        <form id="login-form">
            <label>
                Email
                <input name="email" type="email" autocomplete="email" required>
            </label>
            <label>
                Password
                <input name="password" type="password" autocomplete="current-password" required>
            </label>
            <button type="submit">Sign in</button>
        </form>
        <p id="login-message" role="status" aria-live="polite"></p>
    </main>
    <script type="module">
        import { createAuthClient } from "https://cdn.jsdelivr.net/npm/better-auth@1.7.30/client/+esm";

        const authClient = createAuthClient({
            baseURL: window.location.origin,
        });
        const form = document.querySelector("#login-form");
        const message = document.querySelector("#login-message");

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            message.textContent = "Signing in...";

            try {
                const { data, error } = await authClient.signIn.email({
                    email: form.elements.email.value,
                    password: form.elements.password.value,
                });

                if (error) {
                    message.textContent = error.message || "Sign-in failed.";
                    return;
                }

                message.textContent = data ? "Signed in successfully." : "Sign-in failed.";
            } catch (error) {
                message.textContent = error instanceof Error ? error.message : "Sign-in failed.";
            }
        });
    </script>
</body>
</html>`;
            return new Response(html, {
                headers: { "Content-Type": "text/html; charset=utf-8" },
            });
        }

        return new Response("Not found", { status: 404 });
    },
};