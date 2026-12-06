import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";
import { FAQRow, faqResponseSchema, faqUpdateSchema, serializeFAQ } from "./base";

export class FAQUpdate extends OpenAPIRoute {
    schema = {
        tags: ["FAQs"], summary: "Update an FAQ (Admin only)", operationId: "faqs-update",
        request: { params: z.object({ id: z.string().min(1) }), body: contentJson(faqUpdateSchema) },
        responses: {
            "200": { description: "FAQ updated", ...contentJson(faqResponseSchema) },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator role required" },
            "404": { description: "FAQ not found" },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;
        const { params, body } = await this.getValidatedData<typeof this.schema>();
        const columns = ["question", "answer", "category", "sort_order", "active", "is_sample"] as const;
        const assignments: string[] = [];
        const values: (string | number)[] = [];
        for (const column of columns) {
            const value = body[column];
            if (value === undefined) continue;
            assignments.push(`${column} = ?`);
            values.push(typeof value === "boolean" ? Number(value) : value);
        }
        assignments.push("updated_date = CURRENT_TIMESTAMP");
        const result = await c.env.DB.prepare(`UPDATE faqs SET ${assignments.join(", ")} WHERE id = ? RETURNING *`)
            .bind(...values, params.id).first<FAQRow>();
        if (!result) return c.json({ success: false, errors: [{ code: 404, message: "FAQ not found" }] }, 404);
        return c.json({ success: true, result: serializeFAQ(result) }, 200);
    }
}
