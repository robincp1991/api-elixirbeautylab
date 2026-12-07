import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";

import { createAuth } from "../../auth";
import type { AppContext } from "../../types";

const bootstrapInputSchema = z.object({
	name: z.string().trim().min(2).max(100),
	email: z.string().trim().email().max(254),
	password: z.string().min(8).max(128),
});

function matchesSecret(provided: string | undefined, expected: string | undefined): boolean {
	if (!provided || !expected || provided.length !== expected.length) return false;
	let difference = 0;
	for (let index = 0; index < expected.length; index += 1) {
		difference |= provided.charCodeAt(index) ^ expected.charCodeAt(index);
	}
	return difference === 0;
}

export class BootstrapAdmin extends OpenAPIRoute {
	schema = {
		tags: ["Authentication"],
		summary: "Create the first administrator (one-time setup)",
		operationId: "auth-bootstrap-admin",
		request: {
			headers: z.object({ "x-admin-bootstrap-token": z.string() }),
			body: contentJson(bootstrapInputSchema),
		},
		responses: {
			"201": { description: "Initial administrator created" },
			"401": { description: "Invalid bootstrap token" },
			"409": { description: "Bootstrap has already been used" },
		},
	};

	async handle(c: AppContext) {
		const token = c.req.header("x-admin-bootstrap-token");
		if (!matchesSecret(token, c.env.ADMIN_BOOTSTRAP_TOKEN)) {
			return c.json({ success: false, errors: [{ code: 401, message: "Invalid bootstrap token" }] }, 401);
		}

		const { body } = await this.getValidatedData<typeof this.schema>();
		const claim = await c.env.DB.prepare(`
			UPDATE auth_admin_bootstrap
			SET claimed = 1
			WHERE id = 1 AND claimed = 0
			AND NOT EXISTS (SELECT 1 FROM user WHERE role = 'admin')
		`).run();

		if (claim.meta.changes !== 1) {
			return c.json({ success: false, errors: [{ code: 409, message: "Administrator setup is already complete" }] }, 409);
		}

		try {
			const bootstrapAuth = createAuth(c.env, true, false);
			const result = await bootstrapAuth.api.signUpEmail({
				body: {
					name: body.name,
					email: body.email,
					password: body.password,
				},
				headers: c.req.raw.headers,
			});

			await c.env.DB.batch([
				c.env.DB.prepare("UPDATE user SET role = 'admin', emailVerified = 1 WHERE id = ?").bind(result.user.id),
				c.env.DB.prepare("UPDATE auth_admin_bootstrap SET claimed = 1 WHERE id = 1").bind(),
			]);

			return c.json({
				success: true,
				result: { id: result.user.id, email: result.user.email, role: "admin" },
			}, 201);
		} catch (error) {
			await c.env.DB.prepare("UPDATE auth_admin_bootstrap SET claimed = 0 WHERE id = 1").run();
			console.error("Administrator bootstrap failed:", error);
			return c.json({ success: false, errors: [{ code: 400, message: "Could not create administrator" }] }, 400);
		}
	}
}
