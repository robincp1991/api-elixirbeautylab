
import { contentJson, OpenAPIRoute } from "chanfana";

import type { AppContext } from "../../types";
import { serializeService, ServiceRow, serviceInputSchema, serviceResponseSchema } from "./base";
import { requireAdmin } from "./authz";

export class ServiceCreate extends OpenAPIRoute {
    schema = {
        tags: ["Services"],
        summary: "Create a service (Admin only)",
        operationId: "services-create",
        request: {
            body: contentJson(serviceInputSchema),
        },
        responses: {
            "201": {
                description: "Service created",
                ...contentJson(serviceResponseSchema),
            },
            "401": { description: "Authentication required" },
            "403": {
                description: "Administrator role required",
            },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;

        const { body } = await this.getValidatedData<typeof this.schema>();
        try {
            const result = await c.env.DB.prepare(`
                INSERT INTO services (
                    name, slug, category, description, price, duration, active,
                    sort_order, benefits, created_by_id, is_sample
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING *
            `).bind(
                body.name,
                body.slug,
                body.category,
                body.description,
                body.price,
                body.duration,
                Number(body.active),
                body.sort_order,
                JSON.stringify(body.benefits),
                denied.userId,
                Number(body.is_sample),
            ).first<ServiceRow>();

            if (!result) throw new Error("Service insert returned no row");
            return c.json({ success: true, result: serializeService(result) }, 201);
        } catch (error) {
            if (error instanceof Error && error.message.includes("UNIQUE constraint failed: services.slug")) {
                return c.json({ success: false, errors: [{ code: 409, message: "A service with this slug already exists" }] }, 409);
            }
            throw error;
        }
    }
}
