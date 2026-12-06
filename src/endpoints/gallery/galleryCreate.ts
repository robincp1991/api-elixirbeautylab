import { contentJson, OpenAPIRoute } from "chanfana";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";
import { GalleryRow, galleryCreateSchema, galleryPhotoResponseSchema, serializeGalleryPhoto } from "./base";

export class GalleryCreate extends OpenAPIRoute {
    schema = {
        tags: ["Gallery"],
        summary: "Create a gallery photo (Admin only)",
        operationId: "gallery-create",
        request: { body: contentJson(galleryCreateSchema) },
        responses: {
            "201": { description: "Gallery photo created", ...contentJson(galleryPhotoResponseSchema) },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator role required" },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;
        const { body } = await this.getValidatedData<typeof this.schema>();
        const order = body.sort_order ?? await c.env.DB.prepare(
            "SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM gallery",
        ).first<{ next_order: number }>().then((result) => result?.next_order ?? 0);

        const row = await c.env.DB.prepare(`
            INSERT INTO gallery (src, alt, category, sort_order, active, created_by_id, is_sample, featured, created_date, updated_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            RETURNING *
        `).bind(
            body.src,
            body.alt,
            body.category,
            order,
            body.active === null ? null : Number(body.active),
            denied.userId,
            body.is_sample === null ? null : Number(body.is_sample),
            Number(body.featured),
        ).first<GalleryRow>();

        if (!row) throw new Error("Gallery insert returned no row");
        return c.json({ success: true, result: serializeGalleryPhoto(row) }, 201);
    }
}
