import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";

import { createAuth } from "../../auth";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";

const createClientSchema = z.object({
	name: z.string().trim().min(2).max(100),
	email: z.string().trim().email().max(254),
	password: z.string().min(8).max(128),
});

export class CreateClient extends OpenAPIRoute {
	schema = {
		tags: ["Authentication"],
		summary: "Create a client login (administrator only)",
		operationId: "auth-create-client",
		request: {
			body: contentJson(createClientSchema),
		},
		responses: {
			"201": { description: "Client account created" },
			"401": { description: "Authentication required" },
			"403": { description: "Administrator role required" },
			"409": { description: "An account with this email already exists" },
		},
	};

	async handle(c: AppContext) {
		const admin = await requireAdmin(c);
		if (admin instanceof Response) return admin;

		const { body } = await this.getValidatedData<typeof this.schema>();
		try {
			const result = await createAuth(c.env, true).api.signUpEmail({
				body: { name: body.name, email: body.email, password: body.password },
				headers: c.req.raw.headers,
			});
			return c.json({
				success: true,
				result: { id: result.user.id, name: result.user.name, email: result.user.email, role: "client" },
			}, 201);
		} catch (error) {
			console.error("Client account creation failed:", error);
			return c.json({ success: false, errors: [{ code: 409, message: "Could not create client account; the email may already be in use" }] }, 409);
		}
	}
}
