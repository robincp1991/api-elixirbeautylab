import { OpenAPIRoute } from "chanfana";
import { z } from "zod";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";

export class GalleryDelete extends OpenAPIRoute {
    schema = {
        tags: ["Gallery"],
        summary: "Delete a gallery photo (Admin only)",
        operationId: "gallery-delete",
        request: { params: z.object({ id: z.string().min(1) }) },
        responses: {
            "200": { description: "Gallery photo deleted" },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator role required" },
            "404": { description: "Gallery photo not found" },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;
        const { params } = await this.getValidatedData<typeof this.schema>();
        const row = await c.env.DB.prepare("DELETE FROM gallery WHERE id = ? RETURNING id, src")
            .bind(params.id).first<{ id: string; src: string | null }>();
        if (!row) return c.json({ success: false, errors: [{ code: 404, message: "Gallery photo not found" }] }, 404);
        return { success: true, result: row };
    }
}
