import { contentJson, OpenAPIRoute } from "chanfana";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";
import { FAQRow, faqInputSchema, faqResponseSchema, serializeFAQ } from "./base";

export class FAQCreate extends OpenAPIRoute {
    schema = {
        tags: ["FAQs"], summary: "Create an FAQ (Admin only)", operationId: "faqs-create",
        request: { body: contentJson(faqInputSchema) },
        responses: {
            "201": { description: "FAQ created", ...contentJson(faqResponseSchema) },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator role required" },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;
        const { body } = await this.getValidatedData<typeof this.schema>();
        const result = await c.env.DB.prepare(`
            INSERT INTO faqs (question, answer, category, sort_order, active, created_by_id, is_sample)
            VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *
        `).bind(body.question, body.answer, body.category, body.sort_order, Number(body.active), denied.userId, Number(body.is_sample)).first<FAQRow>();
        if (!result) throw new Error("FAQ insert returned no row");
        return c.json({ success: true, result: serializeFAQ(result) }, 201);
    }
}
