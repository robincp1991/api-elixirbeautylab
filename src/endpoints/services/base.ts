import { z } from "zod";

export const serviceSchema = z.object({
	id: z.string(),
    name: z.string(),
	slug: z.string(),
    category: z.string(),
    description: z.string(),
    benefits: z.array(z.string()),
    price: z.number(),
	duration: z.number().int().nullable(),
    sort_order: z.number().int(),
    active: z.boolean(),
	created_date: z.string(),
	updated_date: z.string(),
	created_by_id: z.string().nullable(),
	is_sample: z.boolean(),
});

export type Service = z.infer<typeof serviceSchema>;

export interface ServiceRow {
	id: string;
    name: string;
	slug: string;
    category: string;
    description: string;
    benefits: string;
    price: number;
	duration: number | null;
    sort_order: number;
    active: number;
	created_date: string;
	updated_date: string;
	created_by_id: string | null;
	is_sample: number;
}

export const serviceInputSchema = z.object({
    name: z.string().trim().min(2).max(150),
	slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    category: z.string().trim().min(2).max(100),
    description: z.string().trim(),
    benefits: z.array(z.string().trim()).default([]),
    price: z.number().nonnegative(),
	duration: z.number().int().positive().nullable().default(null),
    sort_order: z.number().int().default(0),
    active: z.boolean().default(true),
	is_sample: z.boolean().default(false),
});

export const serviceUpdateSchema = serviceInputSchema
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided",
    });

export function serializeService(row: ServiceRow): Service {
    let benefits: string[] = [];

    try {
        const parsed = JSON.parse(row.benefits);
        if (Array.isArray(parsed)) {
            benefits = parsed.filter(
                (item): item is string => typeof item === "string",
            );
        }
    } catch {
        benefits = [];
    }

    return {
        ...row,
        benefits,
        active: Boolean(row.active),
		is_sample: Boolean(row.is_sample),
    };
}

export const serviceResponseSchema = z.object({
    success: z.boolean(),
    result: serviceSchema,
});

export const servicesResponseSchema = z.object({
    success: z.boolean(),
    result: z.array(serviceSchema),
});
