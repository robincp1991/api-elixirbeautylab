import { contentJson, OpenAPIRoute } from "chanfana";
import { z } from "zod";

import type { AppContext } from "../../types";
import {
    ServiceRow,
    serializeService,
    serviceResponseSchema,
} from "./base";

export class ServiceRead extends OpenAPIRoute {
    schema = {
        tags: ["Services"],
        summary: "Get an active service",
        operationId: "services-read",
        request: {
            params: z.object({
				id: z.string().min(1),
            }),
        },
        responses: {
            "200": {
                description: "Service details",
                ...contentJson(serviceResponseSchema),
            },
            "404": {
                description: "Service not found",
            },
        },
    };

    async handle(c: AppContext) {
        const { params } =
            await this.getValidatedData<typeof this.schema>();

        const service = await c.env.DB
            .prepare(`
                SELECT *
                FROM services
                WHERE id = ? AND active = 1
            `)
            .bind(params.id)
            .first<ServiceRow>();

        if (!service) {
            return c.json({
                success: false,
                errors: [
                    {
                        code: 404,
                        message: "Service not found",
                    },
                ],
            }, 404);
        }

        return {
            success: true,
            result: serializeService(service),
        };
    }
}
