import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";
import { GalleryRow, galleryListResponseSchema, serializeGalleryPhoto } from "./base";

export class GalleryList extends OpenAPIRoute {
    schema = {
        tags: ["Gallery"],
        summary: "List active gallery photos",
        operationId: "gallery-list",
        request: { query: z.object({
            include_inactive: z.enum(["true"]).optional(),
            featured_only: z.enum(["true"]).optional(),
            limit: z.coerce.number().int().min(1).max(100).default(100),
            offset: z.coerce.number().int().min(0).default(0),
        }) },
        responses: {
            "200": { description: "Gallery photos ordered for display", ...contentJson(galleryListResponseSchema) },
            "401": { description: "Authentication required to include inactive photos" },
            "403": { description: "Administrator role required" },
        },
    };

    async handle(c: AppContext) {
        const { query } = await this.getValidatedData<typeof this.schema>();
        if (query.include_inactive) {
            const denied = await requireAdmin(c);
            if (denied instanceof Response) return denied;
        }

        const conditions = query.include_inactive ? [] : ["active = 1"];
        const values: (string | number)[] = [];
        if (query.featured_only) conditions.push("featured = 1");
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        values.push(query.limit, query.offset);

        const result = await c.env.DB.prepare(`
            SELECT * FROM gallery ${where}
            ORDER BY (sort_order IS NULL) ASC, sort_order ASC, created_date DESC, id ASC
            LIMIT ? OFFSET ?
        `).bind(...values).all<GalleryRow>();

        c.header("Cache-Control", "no-store");
        return { success: true, result: (result.results ?? []).map(serializeGalleryPhoto) };
    }
}
