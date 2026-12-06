import { contentJson, OpenAPIRoute } from "chanfana";
import type { AppContext } from "../../types";
import { requireAdmin } from "../services/authz";
import { BusinessHourRow, businessHoursInputSchema, businessHoursResponseSchema, serializeBusinessHour } from "./base";

export class BusinessHoursUpdate extends OpenAPIRoute {
    schema = {
        tags: ["Business Hours"],
        summary: "Replace business hours (Admin only)",
        operationId: "business-hours-update",
        request: { body: contentJson(businessHoursInputSchema) },
        responses: {
            "200": { description: "Business hours updated", ...contentJson(businessHoursResponseSchema) },
            "401": { description: "Authentication required" },
            "403": { description: "Administrator role required" },
        },
    };

    async handle(c: AppContext) {
        const denied = await requireAdmin(c);
        if (denied instanceof Response) return denied;
        const { body } = await this.getValidatedData<typeof this.schema>();

        const statements = [...body.days]
            .sort((left, right) => left.day_order - right.day_order)
            .map((day) => c.env.DB.prepare(`
                INSERT INTO business_hours (day_order, day, hours, is_closed, updated_date)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(day_order) DO UPDATE SET
                    day = excluded.day,
                    hours = excluded.hours,
                    is_closed = excluded.is_closed,
                    updated_date = CURRENT_TIMESTAMP
            `).bind(day.day_order, day.day, day.hours, Number(day.is_closed)));

        await c.env.DB.batch(statements);
        c.header("Cache-Control", "no-store");
        const result = await c.env.DB.prepare(
            "SELECT day_order, day, hours, is_closed, updated_date FROM business_hours ORDER BY day_order ASC",
        ).all<BusinessHourRow>();

        return {
            success: true,
            result: (result.results ?? []).map(serializeBusinessHour),
        };
    }
}
