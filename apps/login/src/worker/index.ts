// import { Hono } from "hono";
// const app = new Hono<{ Bindings: Env }>();

// app.get("/api/", (c) => c.json({ name: "Cloudflare" }));

// export default app;

import { auth } from "../lib/auth"; // path to your auth file

// app.get("/api/auth", (c) => return auth.handler(c));

export default {
    async fetch(request: Request) {
        const url = new URL(request.url);

        // Handle auth routes
        if (url.pathname.startsWith("/api/auth")) {
            return auth.handler(request);
        }

        // Handle other routes
        return new Response("Not found", { status: 404 });
    },
};
