import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";
import { GalleryRow, galleryPhotoResponseSchema, galleryUpdateSchema, serializeGalleryPhoto } from "./base";

export class GalleryUpdate extends OpenAPIRoute {
    schema = {
        tags: ["Gallery"],
        summary: "Update a gallery photo (Admin only)",
        operationId: "gallery-update",
        request: {
            params: z.object({ id: z.string().min(1) }),
            body: contentJson(galleryUpdateSchema),
        },
        responses: {
            "200": { description: "Gallery photo updated", ...contentJson(galleryPhotoResponseSchema) },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator role required" },
            "404": { description: "Gallery photo not found" },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;
        const { params, body } = await this.getValidatedData<typeof this.schema>();
        const columns = ["src", "alt", "category", "sort_order", "active", "is_sample", "featured"] as const;
        const assignments: string[] = [];
        const values: (string | number | null)[] = [];
        for (const column of columns) {
            const value = body[column];
            if (value === undefined) continue;
            assignments.push(`${column} = ?`);
            values.push(typeof value === "boolean" ? Number(value) : value);
        }
        assignments.push("updated_date = CURRENT_TIMESTAMP");
        const row = await c.env.DB.prepare(
            `UPDATE gallery SET ${assignments.join(", ")} WHERE id = ? RETURNING *`,
        ).bind(...values, params.id).first<GalleryRow>();
        if (!row) return c.json({ success: false, errors: [{ code: 404, message: "Gallery photo not found" }] }, 404);
        return { success: true, result: serializeGalleryPhoto(row) };
    }
}
