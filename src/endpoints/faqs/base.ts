import { z } from "zod";

export const faqSchema = z.object({
    id: z.string(),
    question: z.string(),
    answer: z.string(),
    category: z.string(),
    sort_order: z.number().int(),
    active: z.boolean(),
    created_date: z.string().nullable(),
    updated_date: z.string().nullable(),
    created_by_id: z.string().nullable(),
    is_sample: z.boolean(),
});

export type FAQ = z.infer<typeof faqSchema>;

export interface FAQRow extends Omit<FAQ, "active" | "is_sample"> {
    active: number;
    is_sample: number;
}

export const faqInputSchema = z.object({
    question: z.string().trim().min(1).max(500),
    answer: z.string().trim().min(1),
    category: z.string().trim().min(1).max(150),
    sort_order: z.number().int().default(0),
    active: z.boolean().default(true),
    is_sample: z.boolean().default(false),
});

export const faqUpdateSchema = faqInputSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" },
);

export function serializeFAQ(row: FAQRow): FAQ {
    return { ...row, active: Boolean(row.active), is_sample: Boolean(row.is_sample) };
}

export const faqResponseSchema = z.object({ success: z.boolean(), result: faqSchema });
export const faqsResponseSchema = z.object({ success: z.boolean(), result: z.array(faqSchema) });
