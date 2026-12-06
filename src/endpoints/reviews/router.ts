import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings, AppContext } from "../../types";
import { createAuth } from "../../auth";
import { requireAdmin } from "../services/authz";

const router = new Hono<{ Bindings: AppBindings }>();
const reviewCreateSchema = z.object({
	booking_id: z.string().trim().min(1).max(100),
	rating: z.number().int().min(1).max(5),
	review: z.string().trim().min(1).max(1500),
});
const reviewUpdateSchema = z.object({
	status: z.enum(["pending", "published", "rejected"]).optional(),
	featured: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0);

type ReviewRow = {
	id: string;
	booking_id: string;
	user_id: string;
	client_name: string;
	service_name: string;
	rating: number;
	review: string;
	status: "pending" | "published" | "rejected";
	featured: number;
	created_date: string;
	updated_date: string;
};

function fail(c: AppContext, error: string, status: 400 | 401 | 403 | 404 | 409 | 422) {
	return c.json({ success: false, error }, status);
}

async function signedInClient(c: AppContext) {
	const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
	if (!session) return fail(c, "Authentication required", 401);
	if (session.user.role !== "client") return fail(c, "Client account required", 403);
	return session.user;
}

router.get("/", async (c) => {
	const includePending = c.req.query("include_pending") === "true";
	if (includePending) {
		const denied = await requireAdmin(c as AppContext);
		if (denied instanceof Response) return denied;
	}
	const status = includePending ? c.req.query("status") : "published";
	const results = await c.env.DB.prepare(`
		SELECT id, booking_id, client_name, service_name, rating, review, status, featured, created_date, updated_date
		FROM reviews ${status ? "WHERE status = ?" : ""} ORDER BY created_date DESC LIMIT 200
	`).bind(...(status ? [status] : [])).all<ReviewRow>();
	return c.json({ success: true, result: (results.results ?? []).map((row) => ({ ...row, featured: Boolean(row.featured) })) });
});

router.get("/eligible", async (c) => {
	const user = await signedInClient(c as AppContext);
	if (user instanceof Response) return user;
	const results = await c.env.DB.prepare(`
		SELECT b.id, b.service_name, b.scheduled_date, b.completed_at
		FROM bookings b LEFT JOIN reviews r ON r.booking_id = b.id
		WHERE b.user_id = ? AND b.status = 'completed' AND r.id IS NULL
		ORDER BY b.completed_at DESC LIMIT 100
	`).bind(user.id).all<{ id: string; service_name: string; scheduled_date: string; completed_at: string | null }>();
	return c.json({ success: true, result: results.results ?? [] });
});

router.post("/", async (c) => {
	const user = await signedInClient(c as AppContext);
	if (user instanceof Response) return user;
	let raw: unknown;
	try { raw = await c.req.json(); } catch { return fail(c as AppContext, "Invalid request body", 400); }
	const parsed = reviewCreateSchema.safeParse(raw);
	if (!parsed.success) return fail(c as AppContext, "Select a completed appointment and write a review", 422);
	const booking = await c.env.DB.prepare(`
		SELECT id, user_id, client_name, service_name FROM bookings
		WHERE id = ? AND user_id = ? AND status = 'completed'
	`).bind(parsed.data.booking_id, user.id).first<{ id: string; user_id: string; client_name: string; service_name: string }>();
	if (!booking) return fail(c as AppContext, "Only completed appointments can be reviewed", 403);
	const id = crypto.randomUUID();
	try {
		const row = await c.env.DB.prepare(`
			INSERT INTO reviews (id, booking_id, user_id, client_name, service_name, rating, review)
			VALUES (?, ?, ?, ?, ?, ?, ?)
			RETURNING id, booking_id, client_name, service_name, rating, review, status, featured, created_date
		`).bind(id, booking.id, user.id, booking.client_name, booking.service_name, parsed.data.rating, parsed.data.review)
			.first<ReviewRow>();
		return c.json({ success: true, result: row }, 201);
	} catch (error) {
		if (error instanceof Error && /UNIQUE constraint/i.test(error.message)) return fail(c as AppContext, "A review has already been submitted for this appointment", 409);
		throw error;
	}
});

router.patch("/admin/:id", async (c) => {
	const denied = await requireAdmin(c as AppContext);
	if (denied instanceof Response) return denied;
	let raw: unknown;
	try { raw = await c.req.json(); } catch { return fail(c as AppContext, "Invalid request body", 400); }
	const parsed = reviewUpdateSchema.safeParse(raw);
	if (!parsed.success) return fail(c as AppContext, "Invalid review update", 422);
	const assignments: string[] = [];
	const values: (string | number)[] = [];
	if (parsed.data.status !== undefined) { assignments.push("status = ?"); values.push(parsed.data.status); }
	if (parsed.data.featured !== undefined) { assignments.push("featured = ?"); values.push(Number(parsed.data.featured)); }
	assignments.push("updated_date = CURRENT_TIMESTAMP");
	const row = await c.env.DB.prepare(`UPDATE reviews SET ${assignments.join(", ")} WHERE id = ? RETURNING *`)
		.bind(...values, c.req.param("id")).first<ReviewRow>();
	if (!row) return fail(c as AppContext, "Review not found", 404);
	return c.json({ success: true, result: { ...row, featured: Boolean(row.featured) } });
});

export const reviewsRouter = router;
