
import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";

import type { AppContext } from "../../types";
import { serializeService, ServiceRow, serviceResponseSchema, serviceUpdateSchema } from "./base";
import { requireAdmin } from "./authz";

export class ServiceUpdate extends OpenAPIRoute {
    schema = {
        tags: ["Services"],
        summary: "Update a service (Admin only)",
        operationId: "services-update",
        request: {
            params: z.object({
				id: z.string().min(1),
            }),
            body: contentJson(serviceUpdateSchema),
        },
        responses: {
            "200": {
                description: "Service updated",
                ...contentJson(serviceResponseSchema),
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

        const { params, body } = await this.getValidatedData<typeof this.schema>();
        const columns = ["name", "slug", "category", "description", "price", "duration", "active", "sort_order", "benefits", "is_sample"] as const;
        const assignments: string[] = [];
        const values: (string | number | null)[] = [];

        for (const column of columns) {
            const value = body[column];
            if (value === undefined) continue;
            assignments.push(`${column} = ?`);
            if (column === "benefits") values.push(JSON.stringify(value as string[]));
            else if (column === "active" || column === "is_sample") values.push(Number(value as boolean));
            else values.push(value as string | number | null);
        }

        assignments.push("updated_date = CURRENT_TIMESTAMP");
        try {
            const result = await c.env.DB.prepare(`
                UPDATE services
                SET ${assignments.join(", ")}
                WHERE id = ?
                RETURNING *
            `).bind(...values, params.id).first<ServiceRow>();

            if (!result) {
                return c.json({ success: false, errors: [{ code: 404, message: "Service not found" }] }, 404);
            }

            return c.json({ success: true, result: serializeService(result) }, 200);
        } catch (error) {
            if (error instanceof Error && error.message.includes("UNIQUE constraint failed: services.slug")) {
                return c.json({ success: false, errors: [{ code: 409, message: "A service with this slug already exists" }] }, 409);
            }
            throw error;
        }
    }
}
