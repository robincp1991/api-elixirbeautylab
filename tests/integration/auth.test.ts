import { env, SELF } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";

const origin = "http://admin.localhost:4321";
const bootstrapToken = "test-bootstrap-token-only";

async function bootstrapAdmin() {
	return SELF.fetch("http://local.test/api/v1/auth/bootstrap-admin", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"Origin": origin,
			"x-admin-bootstrap-token": bootstrapToken,
		},
		body: JSON.stringify({ name: "Test Admin", email: "admin@example.com", password: "StrongPassword123!" }),
	});
}

async function signInAdmin() {
	return SELF.fetch("http://local.test/api/auth/sign-in/email", {
		method: "POST",
		headers: { "Content-Type": "application/json", "Origin": origin },
		body: JSON.stringify({ email: "admin@example.com", password: "StrongPassword123!" }),
	});
}

function sessionCookie(response: Response): string {
	const cookie = response.headers.get("set-cookie")?.split(";")[0];
	if (!cookie) throw new Error("Sign-in response did not set a session cookie");
	return cookie;
}

describe("Admin authentication", () => {
	beforeEach(async () => {
		await env.DB.prepare("DELETE FROM session").run();
		await env.DB.prepare("DELETE FROM account").run();
		await env.DB.prepare("DELETE FROM verification").run();
		await env.DB.prepare("DELETE FROM user").run();
		await env.DB.prepare("UPDATE auth_admin_bootstrap SET claimed = 0 WHERE id = 1").run();
	});

	it("creates the first admin once, permits email/password sign-in, and disables public sign-up", async () => {
		const bootstrap = await bootstrapAdmin();
		expect(bootstrap.status).toBe(201);
		expect(await bootstrap.json()).toMatchObject({ success: true, result: { email: "admin@example.com", role: "admin" } });

		const repeatedBootstrap = await bootstrapAdmin();
		expect(repeatedBootstrap.status).toBe(409);

		const adminSignIn = await signInAdmin();
		expect(adminSignIn.status).toBe(200);
		expect(sessionCookie(adminSignIn)).toContain("elixir-admin");

		const signUp = await SELF.fetch("http://local.test/api/auth/sign-up/email", {
			method: "POST",
			headers: { "Content-Type": "application/json", "Origin": origin },
			body: JSON.stringify({ name: "Open Signup", email: "open@example.com", password: "StrongPassword123!" }),
		});
		expect(signUp.status).toBe(403);
		const userCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM user").first<{ count: number }>();
		expect(userCount?.count).toBe(1);
	});

	it("allows admins to create, update, and delete services; rejects client writes", async () => {
		await bootstrapAdmin();
		const adminSignIn = await signInAdmin();
		const cookie = sessionCookie(adminSignIn);
		const headers = { "Content-Type": "application/json", Origin: origin, Cookie: cookie };

		const create = await SELF.fetch("http://local.test/api/v1/services", {
			method: "POST",
			headers,
			body: JSON.stringify({
				name: "Glow Facial",
				slug: "glow-facial",
				category: "Facials",
				description: "A brightening facial",
				benefits: ["Radiance", "Hydration"],
				price: 160,
				duration: 75,
				active: true,
				sort_order: 1,
			}),
		});
		const created = await create.json<{ success: boolean; result: { id: string; created_by_id: string; active: boolean } }>();
		expect(create.status).toBe(201);
		expect(created.success).toBe(true);
		expect(created.result).toMatchObject({ created_by_id: expect.any(String), active: true });

		const update = await SELF.fetch(`http://local.test/api/v1/services/${created.result.id}`, {
			method: "PUT",
			headers,
			body: JSON.stringify({ price: 175, duration: null }),
		});
		expect(update.status).toBe(200);
		expect(await update.json()).toMatchObject({ success: true, result: { price: 175, duration: null } });

		const createClient = await SELF.fetch("http://local.test/api/v1/admin/clients", {
			method: "POST",
			headers,
			body: JSON.stringify({ name: "Test Client", email: "client@example.com", password: "StrongPassword123!" }),
		});
		expect(createClient.status).toBe(201);
		const clientSignIn = await SELF.fetch("http://local.test/api/auth/sign-in/email", {
			method: "POST",
			headers: { "Content-Type": "application/json", Origin: origin },
			body: JSON.stringify({ email: "client@example.com", password: "StrongPassword123!" }),
		});
		expect(clientSignIn.status).toBe(200);

		const clientWrite = await SELF.fetch(`http://local.test/api/v1/services/${created.result.id}`, {
			method: "DELETE",
			headers: { Cookie: sessionCookie(clientSignIn), Origin: origin },
		});
		expect(clientWrite.status).toBe(403);
		const remove = await SELF.fetch(`http://local.test/api/v1/services/${created.result.id}`, {
			method: "DELETE",
			headers: { Cookie: cookie, Origin: origin },
		});
		expect(remove.status).toBe(200);
		expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM services").first<{ count: number }>()).toMatchObject({ count: 0 });
	});

	it("returns 401 when a write request has no session", async () => {
		const response = await SELF.fetch("http://local.test/api/v1/services", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: "{}",
		});
		expect(response.status).toBe(401);
	});
});
