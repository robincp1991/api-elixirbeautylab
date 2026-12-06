import type { AppContext } from "../../types";
import { createAuth } from "../../auth";

export async function requireAdmin(c: AppContext): Promise<{ userId: string } | Response> {
	const session = await createAuth(c.env).api.getSession({
		headers: c.req.raw.headers,
	});

	if (!session) {
		return c.json({
			success: false,
			errors: [{ code: 401, message: "Authentication required" }],
		}, 401);
	}

	if (session.user.role !== "admin") {
		return c.json({
			success: false,
			errors: [{ code: 403, message: "Administrator role required" }],
		}, 403);
	}

	return { userId: session.user.id };
}
