import { ApiException, fromHono } from "chanfana";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { ContentfulStatusCode } from "hono/utils/http-status";

import { createAuth } from "./auth";
import { BootstrapAdmin } from "./endpoints/auth/bootstrapAdmin";
import { CreateClient } from "./endpoints/auth/createClient";
import { servicesRouter } from "./endpoints/services/router";
import { faqsRouter } from "./endpoints/faqs/router";
import { businessHoursRouter } from "./endpoints/business-hours/router";
import { galleryRouter } from "./endpoints/gallery/router";
import { messagesRouter } from "./endpoints/messages/router";
import { bookingsRouter } from "./endpoints/bookings/router";
import { reviewsRouter } from "./endpoints/reviews/router";
import type { AppBindings } from "./types";

// Start a Hono app
const app = new Hono<{ Bindings: AppBindings }>();

app.use("/api/*", cors({
	origin: (origin, c) => [c.env.ADMIN_ORIGIN, c.env.WEB_ORIGIN, c.env.BETTER_AUTH_URL].includes(origin) ? origin : "",
	allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
	allowHeaders: ["Content-Type", "Authorization"],
	credentials: true,
	maxAge: 600,
}));

app.get("/api/v1/auth/providers", (c) => c.json({
	success: true,
	result: { google: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET) },
}));

app.post("/api/v1/auth/continue", async (c) => {
	let input: { name?: unknown; email?: unknown; password?: unknown; callbackURL?: unknown };
	try { input = await c.req.json() as typeof input; }
	catch { return c.json({ success: false, code: "INVALID_INPUT" }, 400); }
	const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
	const password = typeof input.password === "string" ? input.password : "";
	const name = typeof input.name === "string" ? input.name.trim() : "";
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 8 || password.length > 128) {
		return c.json({ success: false, code: "INVALID_INPUT" }, 422);
	}
	let callbackURL: string;
	try {
		const parsedCallback = new URL(typeof input.callbackURL === "string" ? input.callbackURL : c.env.WEB_ORIGIN);
		if (![c.env.WEB_ORIGIN, "http://localhost:4321"].includes(parsedCallback.origin)) {
			return c.json({ success: false, code: "INVALID_CALLBACK" }, 422);
		}
		callbackURL = parsedCallback.toString();
	} catch {
		return c.json({ success: false, code: "INVALID_CALLBACK" }, 422);
	}

	const existingUser = await c.env.DB.prepare("SELECT id FROM user WHERE lower(email) = lower(?) LIMIT 1")
		.bind(email).first<{ id: string }>();
	if (!existingUser && name.length < 2) return c.json({ success: false, code: "NAME_REQUIRED" }, 422);
	if (name.length > 100) return c.json({ success: false, code: "INVALID_INPUT" }, 422);

	const endpoint = existingUser ? "sign-in/email" : "sign-up/email";
	const authHeaders = new Headers(c.req.raw.headers);
	authHeaders.set("Content-Type", "application/json");
	authHeaders.delete("content-length");
	const authRequest = new Request(new URL(`/api/auth/${endpoint}`, c.env.BETTER_AUTH_URL), {
		method: "POST",
		headers: authHeaders,
		body: JSON.stringify(existingUser ? { email, password, callbackURL } : { name, email, password, callbackURL }),
	});
	const authResponse = await createAuth(c.env, true).handler(authRequest);
	const responseHeaders = new Headers(authResponse.headers);
	responseHeaders.delete("content-length");
	responseHeaders.delete("content-encoding");
	if (!authResponse.ok) {
		return new Response(authResponse.body, { status: authResponse.status, headers: responseHeaders });
	}
	responseHeaders.set("Content-Type", "application/json");
	return new Response(JSON.stringify({ success: true, action: existingUser ? "signed_in" : "verification_required" }), {
		status: 200,
		headers: responseHeaders,
	});
});

app.on(["GET", "POST"], "/api/auth", (c) => createAuth(c.env, true).handler(c.req.raw));
app.on(["GET", "POST"], "/api/auth/*", (c) => createAuth(c.env, true).handler(c.req.raw));

app.onError((err, c) => {
	if (err instanceof ApiException) {
		// If it's a Chanfana ApiException, let Chanfana handle the response
		return c.json(
			{ success: false, errors: err.buildResponse() },
			err.status as ContentfulStatusCode,
		);
	}

	console.error("Global error handler caught:", err); // Log the error if it's not known

	// For other errors, return a generic 500 response
	return c.json(
		{
			success: false,
			errors: [{ code: 7000, message: "Internal Server Error" }],
		},
		500,
	);
});

// Setup OpenAPI registry
const openapi = fromHono(app, {
	docs_url: "/docs",
	openapi_url: "/openapi.json",
	schema: {
		info: {
			title: "Elixir Beauty Lab API",
			version: "1.0.0",
			description: "Public API for Elixir Beauty Lab services.",
		},
	},
});

// Register versioned public API routes
openapi.route("/api/v1/services", servicesRouter);
openapi.route("/api/v1/faqs", faqsRouter);
openapi.route("/api/v1/business-hours", businessHoursRouter);
openapi.route("/api/v1/gallery", galleryRouter);
openapi.route("/api/v1/messages", fromHono(messagesRouter));
openapi.route("/api/v1/bookings", fromHono(bookingsRouter));
openapi.route("/api/v1/reviews", fromHono(reviewsRouter));
openapi.post("/api/v1/auth/bootstrap-admin", BootstrapAdmin);
openapi.post("/api/v1/admin/clients", CreateClient);

// Export the Hono app
export default app;
