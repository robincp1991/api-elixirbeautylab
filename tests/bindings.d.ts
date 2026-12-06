import type { D1Migration } from "cloudflare:test";

declare global {
	namespace Cloudflare {
		interface Env {
			MIGRATIONS: D1Migration[];
		BETTER_AUTH_SECRET: string;
		BETTER_AUTH_URL: string;
		ADMIN_ORIGIN: string;
		ADMIN_BOOTSTRAP_TOKEN: string;
		}
	}
}

export {};
