import { env, SELF } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";

async function insertService(overrides: Partial<{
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
}> = {}) {
	const service = {
		id: overrides.id,
		name: "Facial Glow",
		slug: overrides.slug ?? (overrides.name ?? "facial-glow").toLowerCase().replaceAll(" ", "-"),
		category: "Facials",
		description: "A brightening facial treatment",
		benefits: JSON.stringify(["Radiance", "Hydration"]),
		price: 160,
		duration: 75,
		sort_order: 1,
		active: 1,
		...overrides,
	};
		const result = await env.DB.prepare(`
		INSERT INTO services (id, name, slug, category, description, benefits, price, duration, sort_order, active)
		VALUES (COALESCE(?, lower(hex(randomblob(12)))), ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`).bind(
		service.id ?? null, service.name, service.slug, service.category, service.description, service.benefits,
		service.price, service.duration, service.sort_order, service.active,
	).run();
	const row = await env.DB.prepare("SELECT id FROM services WHERE slug = ?").bind(service.slug).first<{ id: string }>();
	return row!.id;
}

describe("Services API", () => {
	beforeEach(async () => {
		await env.DB.prepare("DELETE FROM services").run();
	});

	it("lists active services ordered by sort_order and id, with pagination", async () => {
		await insertService({ id: "id-03", name: "Later", sort_order: 3 });
		const firstId = await insertService({ id: "id-01", name: "First", sort_order: 1 });
		await insertService({ id: "id-00", name: "Inactive", sort_order: 0, active: 0 });
		await insertService({ id: "id-02", name: "Second", sort_order: 1 });

		const response = await SELF.fetch("http://local.test/api/v1/services?limit=2&offset=0");
		const body = await response.json<{ success: boolean; result: Array<{ id: string; name: string; benefits: string[]; active: boolean }> }>();

		expect(response.status).toBe(200);
		expect(body.success).toBe(true);
		expect(body.result.map(({ name }) => name)).toEqual(["First", "Second"]);
		expect(body.result[0]).toMatchObject({ id: firstId, benefits: ["Radiance", "Hydration"], active: true });
		const nextPage = await SELF.fetch("http://local.test/api/v1/services?limit=2&offset=1");
		const nextPageBody = await nextPage.json<{ result: Array<{ name: string }> }>();
		expect(nextPageBody.result.map(({ name }) => name)).toEqual(["Second", "Later"]);
	});

	it("filters by category and searches name or description", async () => {
		await insertService({ name: "Glow", category: "Facials" });
		await insertService({ name: "Microneedling", category: "Advanced", description: "Supports collagen" });

		const categoryResponse = await SELF.fetch("http://local.test/api/v1/services?category=Facials");
		const categoryBody = await categoryResponse.json<{ result: Array<{ name: string }> }>();
		expect(categoryBody.result.map(({ name }) => name)).toEqual(["Glow"]);

		const searchResponse = await SELF.fetch("http://local.test/api/v1/services?search=collagen");
		const searchBody = await searchResponse.json<{ result: Array<{ name: string }> }>();
		expect(searchBody.result.map(({ name }) => name)).toEqual(["Microneedling"]);
	});

	it("returns only active services by id and reports missing or inactive services as 404", async () => {
		const activeId = await insertService();
		const inactiveId = await insertService({ name: "Hidden", active: 0 });

		const response = await SELF.fetch(`http://local.test/api/v1/services/${activeId}`);
		const body = await response.json<{ success: boolean; result: { id: string } }>();
		expect(response.status).toBe(200);
		expect(body.result.id).toBe(activeId);
		expect((await SELF.fetch(`http://local.test/api/v1/services/${inactiveId}`)).status).toBe(404);
		expect((await SELF.fetch("http://local.test/api/v1/services/999999")).status).toBe(404);
	});

	it("requires authentication before any write route", async () => {
		const payload = { name: "Attempted service" };
		const create = await SELF.fetch("http://local.test/api/v1/services", {
			method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
		});
		const update = await SELF.fetch("http://local.test/api/v1/services/1", {
			method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
		});
		const remove = await SELF.fetch("http://local.test/api/v1/services/1", { method: "DELETE" });

		for (const response of [create, update, remove]) {
			expect(response.status).toBe(401);
			expect(await response.json()).toMatchObject({ success: false, errors: [{ message: "Authentication required" }] });
		}
		const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM services").first<{ count: number }>();
		expect(count?.count).toBe(0);
	});

	it("serves Swagger UI and an OpenAPI document outside the API prefix", async () => {
		const docs = await SELF.fetch("http://local.test/docs");
		const spec = await SELF.fetch("http://local.test/openapi.json");
		expect(docs.status).toBe(200);
		expect(spec.status).toBe(200);
		const document = await spec.json<{ paths: Record<string, unknown> }>();
		expect(document.paths).toHaveProperty("/api/v1/services");
		expect(document.paths).toHaveProperty("/api/v1/services/{id}");
	});
});
