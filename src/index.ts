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
