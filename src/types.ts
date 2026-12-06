import type { Context } from "hono";

export type AuthBindings = {
	DB: D1Database;
	BETTER_AUTH_SECRET: string;
	BETTER_AUTH_URL: string;
	ADMIN_ORIGIN: string;
	WEB_ORIGIN: string;
	ADMIN_BOOTSTRAP_TOKEN: string;
	RESEND_API_KEY: string;
	RESEND_FROM_EMAIL: string;
	GOOGLE_CLIENT_ID?: string;
	GOOGLE_CLIENT_SECRET?: string;
};

export type AppBindings = Env & AuthBindings;
export type AppContext = Context<{ Bindings: AppBindings }>;
export type HandleArgs = [AppContext];
