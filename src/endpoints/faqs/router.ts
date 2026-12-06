import { Hono } from "hono";
import { fromHono } from "chanfana";
import { FAQList } from "./faqList";
import { FAQRead } from "./faqRead";
import { FAQCreate } from "./faqCreate";
import { FAQUpdate } from "./faqUpdate";
import { FAQDelete } from "./faqDelete";

export const faqsRouter = fromHono(new Hono());
faqsRouter.get("/", FAQList);
faqsRouter.get("/:id", FAQRead);
faqsRouter.post("/", FAQCreate);
faqsRouter.put("/:id", FAQUpdate);
faqsRouter.delete("/:id", FAQDelete);
