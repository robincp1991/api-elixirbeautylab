import { contentJson, OpenAPIRoute } from "chanfana";
import type { AppContext } from "../../types";
import { BusinessHourRow, businessHoursResponseSchema, serializeBusinessHour } from "./base";

export class BusinessHoursList extends OpenAPIRoute {
    schema = {
        tags: ["Business Hours"],
        summary: "List business hours",
        operationId: "business-hours-list",
        responses: {
            "200": { description: "Business hours ordered by day", ...contentJson(businessHoursResponseSchema) },
        },
    };

    async handle(c: AppContext) {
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
