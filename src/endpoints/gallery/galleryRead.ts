import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";
import type { AppContext } from "../../types";
import { GalleryRow, galleryPhotoResponseSchema, serializeGalleryPhoto } from "./base";

export class GalleryRead extends OpenAPIRoute {
    schema = {
        tags: ["Gallery"],
        summary: "Read an active gallery photo",
        operationId: "gallery-read",
        request: { params: z.object({ id: z.string().min(1) }) },
        responses: {
            "200": { description: "Gallery photo", ...contentJson(galleryPhotoResponseSchema) },
            "404": { description: "Gallery photo not found" },
        },
    };

    async handle(c: AppContext) {
        const { params } = await this.getValidatedData<typeof this.schema>();
        const row = await c.env.DB.prepare(
            "SELECT * FROM gallery WHERE id = ? AND active = 1",
        ).bind(params.id).first<GalleryRow>();
        if (!row) return c.json({ success: false, errors: [{ code: 404, message: "Gallery photo not found" }] }, 404);
        c.header("Cache-Control", "no-store");
        return { success: true, result: serializeGalleryPhoto(row) };
    }
}
