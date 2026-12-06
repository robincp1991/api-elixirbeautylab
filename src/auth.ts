import { betterAuth } from "better-auth";

import type { AuthBindings } from "./types";

export function createAuth(env: AuthBindings, allowSignup = false) {
	return betterAuth({
		appName: "Elixir Beauty Lab",
		baseURL: env.BETTER_AUTH_URL,
		secret: env.BETTER_AUTH_SECRET,
		database: env.DB,
		trustedOrigins: [env.ADMIN_ORIGIN],
		emailAndPassword: {
			enabled: true,
			disableSignUp: !allowSignup,
			autoSignIn: !allowSignup,
		},
		user: {
			additionalFields: {
				role: {
					type: "string",
					defaultValue: "client",
					input: false,
				},
			},
		},
		advanced: {
			cookiePrefix: "admin-elixirbeautylab",
			crossSubDomainCookies: {
				enabled: env.ADMIN_ORIGIN === "https://admin.elixirbeautylab.com",
				domain: ".elixirbeautylab.com",
			},
			ipAddress: {
				ipAddressHeaders: ["cf-connecting-ip"],
			},
		},
	});
}
