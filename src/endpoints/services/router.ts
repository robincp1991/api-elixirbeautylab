import { Hono } from "hono";
import { fromHono } from "chanfana";

import { ServiceList } from "./serviceList";
import { ServiceRead } from "./serviceRead";
import { ServiceCreate } from "./serviceCreate";
import { ServiceUpdate } from "./serviceUpdate";
import { ServiceDelete } from "./serviceDelete";

export const servicesRouter = fromHono(new Hono());

servicesRouter.get("/", ServiceList);
servicesRouter.get("/:id", ServiceRead);

servicesRouter.post("/", ServiceCreate);
servicesRouter.put("/:id", ServiceUpdate);
servicesRouter.delete("/:id", ServiceDelete);
