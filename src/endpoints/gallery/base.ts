import { z } from "zod";

export const galleryPhotoSchema = z.object({
    src: z.string().nullable(),
    alt: z.string().nullable(),
    category: z.string().nullable(),
    sort_order: z.number().int().nullable(),
    active: z.boolean().nullable(),
    id: z.string(),
    created_date: z.string().nullable(),
    updated_date: z.string().nullable(),
    created_by_id: z.string().nullable(),
    is_sample: z.boolean().nullable(),
    featured: z.boolean(),
});

export type GalleryPhoto = z.infer<typeof galleryPhotoSchema>;

export interface GalleryRow extends Omit<GalleryPhoto, "active" | "is_sample" | "featured"> {
    active: number | null;
    is_sample: number | null;
    featured: number;
}

export const galleryCreateSchema = z.object({
    src: z.string().trim().url().max(2048),
    alt: z.string().trim().max(250).nullable().default(null),
    category: z.string().trim().max(100).nullable().default(null),
    sort_order: z.number().int().min(0).nullable().optional(),
    active: z.boolean().nullable().default(true),
    is_sample: z.boolean().nullable().default(false),
    featured: z.boolean().default(false),
});

export const galleryUpdateSchema = galleryCreateSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" },
);

export function serializeGalleryPhoto(row: GalleryRow): GalleryPhoto {
    return {
        ...row,
        active: row.active === null ? null : Boolean(row.active),
        is_sample: row.is_sample === null ? null : Boolean(row.is_sample),
        featured: Boolean(row.featured),
    };
}

export const galleryPhotoResponseSchema = z.object({
    success: z.boolean(),
    result: galleryPhotoSchema,
});

export const galleryListResponseSchema = z.object({
    success: z.boolean(),
    result: z.array(galleryPhotoSchema),
});
