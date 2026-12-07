import { betterAuth } from "better-auth";

import type { AuthBindings } from "./types";

function escapeHtml(value: string) {
	return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

async function sendVerificationEmail(env: AuthBindings, user: { name: string; email: string }, url: string) {
	const name = escapeHtml(user.name || "there");
	const link = escapeHtml(url);
	const response = await fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
		body: JSON.stringify({
			from: env.RESEND_FROM_EMAIL,
			to: [user.email],
			subject: "Verify your Elixir Beauty Lab account",
			text: `Hi ${user.name || "there"},\n\nVerify your email address to finish creating your Elixir Beauty Lab account:\n${url}\n\nIf you did not create this account, you can ignore this email.`,
			html: `<div style="font-family:Arial,sans-serif;color:#28251f;line-height:1.6;max-width:560px;margin:auto;padding:32px"><p style="color:#9b793d;text-transform:uppercase;letter-spacing:.18em;font-size:12px">Elixir Beauty Lab</p><h1 style="font-size:26px;font-weight:500">Verify your email</h1><p>Hi ${name}, confirm your email address to finish creating your account.</p><p style="margin:28px 0"><a href="${link}" style="display:inline-block;background:#c8a96b;color:#201f1c;text-decoration:none;padding:13px 24px;border-radius:24px;font-weight:600">Verify email address</a></p><p style="color:#777">If you did not create this account, you can ignore this email.</p></div>`,
		}),
	});
	if (!response.ok) {
		console.error("Resend rejected an account verification email", response.status);
		throw new Error("Could not send account verification email");
	}
}

export function createAuth(env: AuthBindings, allowSignup = false, verifyEmail = true) {
	return betterAuth({
		appName: "Elixir Beauty Lab",
		baseURL: env.BETTER_AUTH_URL,
		secret: env.BETTER_AUTH_SECRET,
		database: env.DB,
		trustedOrigins: [env.ADMIN_ORIGIN, env.WEB_ORIGIN, "http://localhost:4321"],
		socialProviders: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? {
			google: {
				clientId: env.GOOGLE_CLIENT_ID,
				clientSecret: env.GOOGLE_CLIENT_SECRET,
				requireEmailVerification: verifyEmail,
			},
		} : {},
		emailAndPassword: {
			enabled: true,
			disableSignUp: !allowSignup,
			autoSignIn: !allowSignup,
			requireEmailVerification: verifyEmail,
		},
		emailVerification: verifyEmail ? {
			sendOnSignUp: true,
			sendOnSignIn: true,
			autoSignInAfterVerification: true,
			sendVerificationEmail: async ({ user, url }) => sendVerificationEmail(env, user, url),
		} : undefined,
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
