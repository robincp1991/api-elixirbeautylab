import { fromHono } from "chanfana";
import { Hono } from "hono";
import { GalleryList } from "./galleryList";
import { GalleryRead } from "./galleryRead";
import { GalleryCreate } from "./galleryCreate";
import { GalleryUpdate } from "./galleryUpdate";
import { GalleryDelete } from "./galleryDelete";

export const galleryRouter = fromHono(new Hono());
galleryRouter.get("/", GalleryList);
galleryRouter.get("/:id", GalleryRead);
galleryRouter.post("/", GalleryCreate);
galleryRouter.put("/:id", GalleryUpdate);
galleryRouter.delete("/:id", GalleryDelete);
