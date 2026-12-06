import { z } from "zod";

export const businessHourSchema = z.object({
    day_order: z.number().int(),
    day: z.string(),
    hours: z.string(),
    is_closed: z.boolean(),
    updated_date: z.string().nullable(),
});

export type BusinessHour = z.infer<typeof businessHourSchema>;

export interface BusinessHourRow extends Omit<BusinessHour, "is_closed"> {
    is_closed: number;
}

export const businessHourInputSchema = z.object({
    day_order: z.number().int().min(1).max(7),
    day: z.string().trim().min(1).max(20),
    hours: z.string().trim().max(100),
    is_closed: z.boolean(),
});

export const businessHoursInputSchema = z.object({
    days: z.array(businessHourInputSchema).length(7),
}).superRefine(({ days }, context) => {
    const orders = new Set(days.map(({ day_order }) => day_order));
    const names = new Set(days.map(({ day }) => day.toLowerCase()));
    if (orders.size !== 7) {
        context.addIssue({ code: "custom", message: "Each day_order must be unique", path: ["days"] });
    }
    if (names.size !== 7) {
        context.addIssue({ code: "custom", message: "Each day must be unique", path: ["days"] });
    }
    days.forEach((item, index) => {
        if (!item.is_closed && !item.hours) {
            context.addIssue({ code: "custom", message: "Open days must include their hours", path: ["days", index, "hours"] });
        }
    });
});

export function serializeBusinessHour(row: BusinessHourRow): BusinessHour {
    return { ...row, is_closed: Boolean(row.is_closed) };
}

export const businessHoursResponseSchema = z.object({
    success: z.boolean(),
    result: z.array(businessHourSchema),
});
