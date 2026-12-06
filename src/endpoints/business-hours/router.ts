import { fromHono } from "chanfana";
import { Hono } from "hono";
import { BusinessHoursList } from "./businessHoursList";
import { BusinessHoursUpdate } from "./businessHoursUpdate";

export const businessHoursRouter = fromHono(new Hono());
businessHoursRouter.get("/", BusinessHoursList);
businessHoursRouter.put("/", BusinessHoursUpdate);
