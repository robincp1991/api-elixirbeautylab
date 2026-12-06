import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";
import type { AppContext } from "../../types";
import { FAQRow, faqResponseSchema, serializeFAQ } from "./base";

export class FAQRead extends OpenAPIRoute {
    schema = {
        tags: ["FAQs"], summary: "Get an active FAQ", operationId: "faqs-read",
        request: { params: z.object({ id: z.string().min(1) }) },
        responses: {
            "200": { description: "FAQ details", ...contentJson(faqResponseSchema) },
            "404": { description: "FAQ not found" },
        },
    };

    async handle(c: AppContext) {
        const { params } = await this.getValidatedData<typeof this.schema>();
        const faq = await c.env.DB.prepare("SELECT * FROM faqs WHERE id = ? AND active = 1")
            .bind(params.id).first<FAQRow>();
        if (!faq) return c.json({ success: false, errors: [{ code: 404, message: "FAQ not found" }] }, 404);
        return { success: true, result: serializeFAQ(faq) };
    }
}
