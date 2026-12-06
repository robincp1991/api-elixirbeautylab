
import { OpenAPIRoute } from "chanfana";
import { z } from "zod";

import type { AppContext } from "../../types";
import { requireAdmin } from "./authz";

export class ServiceDelete extends OpenAPIRoute {
    schema = {
        tags: ["Services"],
        summary: "Delete a service (Admin only)",
        operationId: "services-delete",
        request: {
            params: z.object({
				id: z.string().min(1),
            }),
        },
        responses: {
            "200": {
                description: "Service deleted",
            },
            "401": { description: "Authentication required" },
            "403": {
                description: "Administrator role required",
            },
            "404": { description: "Service not found" },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;

        const { params } = await this.getValidatedData<typeof this.schema>();
        const result = await c.env.DB.prepare(
            "DELETE FROM services WHERE id = ? RETURNING id",
        ).bind(params.id).first<{ id: string }>();

        if (!result) {
            return c.json({ success: false, errors: [{ code: 404, message: "Service not found" }] }, 404);
        }

        return c.json({ success: true, result }, 200);
    }
}
