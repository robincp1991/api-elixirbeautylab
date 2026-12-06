import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";

import type { AppContext } from "../../types";
import { requireAdmin } from "./authz";
import {
    ServiceRow,
    serializeService,
    servicesResponseSchema,
} from "./base";

export class ServiceList extends OpenAPIRoute {
    schema = {
        tags: ["Services"],
        summary: "List active services",
        operationId: "services-list",
        request: {
            query: z.object({
                category: z.string().trim().min(1).optional(),
                search: z.string().trim().min(1).optional(),
                include_inactive: z.enum(["true"]).optional(),
                limit: z.coerce.number().int().min(1).max(100).default(50),
                offset: z.coerce.number().int().min(0).default(0),
            }),
        },
        responses: {
            "200": {
                description: "List of active services",
                ...contentJson(servicesResponseSchema),
            },
        },
    };

    async handle(c: AppContext) {
        const { query } =
            await this.getValidatedData<typeof this.schema>();

        if (query.include_inactive) {
            const denied = await requireAdmin(c);
            if (denied instanceof Response) return denied;
        }

        const conditions = query.include_inactive ? [] : ["active = 1"];
        const values: (string | number)[] = [];

        if (query.category) {
            conditions.push("category = ?");
            values.push(query.category);
        }

        if (query.search) {
            conditions.push("(name LIKE ? OR description LIKE ?)");
            const search = `%${query.search}%`;
            values.push(search, search);
        }

        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        const sql = `
            SELECT *
            FROM services
            ${where}
            ORDER BY sort_order ASC, id ASC
            LIMIT ? OFFSET ?
        `;

        values.push(query.limit, query.offset);

        const result = await c.env.DB
            .prepare(sql)
            .bind(...values)
            .all<ServiceRow>();

        return {
            success: true,
            result: (result.results ?? []).map(serializeService),
        };
    }
}
