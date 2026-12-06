import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";
import { faqsResponseSchema, FAQRow, serializeFAQ } from "./base";

export class FAQList extends OpenAPIRoute {
    schema = {
        tags: ["FAQs"], summary: "List active FAQs", operationId: "faqs-list",
        request: { query: z.object({
            category: z.string().trim().min(1).optional(),
            search: z.string().trim().min(1).optional(),
            include_inactive: z.enum(["true"]).optional(),
            limit: z.coerce.number().int().min(1).max(100).default(50),
            offset: z.coerce.number().int().min(0).default(0),
        }) },
        responses: { "200": { description: "List of FAQs", ...contentJson(faqsResponseSchema) } },
    };

    async handle(c: AppContext) {
        const { query } = await this.getValidatedData<typeof this.schema>();
        if (query.include_inactive) {
            const denied = await requireAdmin(c);
            if (denied instanceof Response) return denied;
        }
        const conditions = query.include_inactive ? [] : ["active = 1"];
        const values: (string | number)[] = [];
        if (query.category) { conditions.push("category = ?"); values.push(query.category); }
        if (query.search) {
            conditions.push("(question LIKE ? OR answer LIKE ?)");
            const search = `%${query.search}%`;
            values.push(search, search);
        }
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        values.push(query.limit, query.offset);
        const result = await c.env.DB.prepare(`
            SELECT * FROM faqs ${where}
            ORDER BY category ASC, sort_order ASC, id ASC LIMIT ? OFFSET ?
        `).bind(...values).all<FAQRow>();
        return { success: true, result: (result.results ?? []).map(serializeFAQ) };
    }
}
