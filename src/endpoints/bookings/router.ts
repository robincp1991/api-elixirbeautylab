import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings, AppContext } from "../../types";
import { createAuth } from "../../auth";
import { requireAdmin } from "../services/authz";
import {
	formatSlotLabel,
	getSlotKeys,
	localDateTimeParts,
	localDateTimeToUtc,
	MIN_ADVANCE_HOURS,
	parseBusinessHours,
	parseLocalDate,
	SLOT_INTERVAL_MINUTES,
} from "./schedule";

const router = new Hono<{ Bindings: AppBindings }>();
const bookingSchema = z.object({
	service_id: z.string().trim().min(1).max(100),
	scheduled_date: z.string().datetime({ offset: true }),
	client_phone: z.string().trim().min(7).max(40),
	notes: z.string().trim().max(1000).nullable().optional(),
});
const statusSchema = z.object({
	status: z.enum(["scheduled", "completed", "cancelled", "no_show"]),
	internal_notes: z.string().trim().max(2000).optional(),
});

type BookingStatus = "scheduled" | "completed" | "cancelled" | "no_show";
type ServiceRow = { id: string; name: string; price: number; duration: number | null; active: number };
type BookingRow = {
	id: string;
	user_id: string;
	client_name: string;
	client_email: string;
	client_phone: string;
	service_id: string;
	service_name: string;
	service_price: number;
	service_duration: number;
	scheduled_date: string;
	status: BookingStatus;
	completed_at: string | null;
	cancelled_at: string | null;
	notes: string | null;
	internal_notes?: string | null;
	created_date: string;
	updated_date: string;
};

function fail(c: AppContext, error: string, status: 400 | 401 | 403 | 404 | 409 | 422 | 500) {
	return c.json({ success: false, error }, status);
}

async function signedInClient(c: AppContext) {
	const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
	if (!session) return fail(c, "Authentication required", 401);
	if (session.user.role !== "client") return fail(c, "Client account required", 403);
	return session.user;
}

async function getAvailability(c: AppContext, date: string, serviceId: string) {
	const parsedDate = parseLocalDate(date);
	if (!parsedDate) return fail(c, "Date must use YYYY-MM-DD format", 422);
	const service = await c.env.DB.prepare(
		"SELECT id, name, price, duration, active FROM services WHERE id = ? AND active = 1",
	).bind(serviceId).first<ServiceRow>();
	if (!service) return fail(c, "Service not found or unavailable", 404);
	if (!service.duration) return fail(c, "This service is not available for online booking until its duration is set", 422);

	const hours = await c.env.DB.prepare(
		"SELECT hours, is_closed FROM business_hours WHERE day_order = ?",
	).bind(parsedDate.dayOrder).first<{ hours: string; is_closed: number }>();
	const range = hours && !hours.is_closed ? parseBusinessHours(hours.hours) : null;
	if (!range) return c.json({ success: true, result: [] });

	const startOfDay = localDateTimeToUtc(date, 0)!;
	const nextDate = new Date(Date.UTC(parsedDate.year, parsedDate.month - 1, parsedDate.day + 1)).toISOString().slice(0, 10);
	const endOfDay = localDateTimeToUtc(nextDate, 0)!;
	const occupiedRows = await c.env.DB.prepare(`
		SELECT slot_start_utc FROM booking_slots
		WHERE slot_start_utc >= ? AND slot_start_utc < ?
	`).bind(startOfDay.toISOString(), endOfDay.toISOString()).all<{ slot_start_utc: string }>();
	const occupied = new Set((occupiedRows.results ?? []).map((row) => row.slot_start_utc));
	const earliest = Date.now() + MIN_ADVANCE_HOURS * 60 * 60 * 1000;
	const result: Array<{ scheduled_date: string; label: string }> = [];
	for (let minutes = range.open; minutes + service.duration <= range.close; minutes += SLOT_INTERVAL_MINUTES) {
		const start = localDateTimeToUtc(date, minutes);
		if (!start || start.getTime() < earliest) continue;
		const slots = getSlotKeys(start, service.duration);
		if (slots.some((slot) => occupied.has(slot))) continue;
		result.push({ scheduled_date: start.toISOString(), label: formatSlotLabel(start) });
	}
	return c.json({ success: true, result });
}

router.get("/availability", async (c) => {
	const user = await signedInClient(c as AppContext);
	if (user instanceof Response) return user;
	const date = c.req.query("date") ?? "";
	const serviceId = c.req.query("service_id") ?? "";
	if (!serviceId) return fail(c as AppContext, "service_id is required", 422);
	return getAvailability(c as AppContext, date, serviceId);
});

router.get("/mine", async (c) => {
	const user = await signedInClient(c as AppContext);
	if (user instanceof Response) return user;
	const result = await c.env.DB.prepare(`
		SELECT b.id, b.user_id, b.client_name, b.client_email, b.client_phone, b.service_id,
		b.service_name, b.service_price, b.service_duration, b.scheduled_date, b.status,
		b.completed_at, b.cancelled_at, b.notes, b.created_date, b.updated_date,
		EXISTS(SELECT 1 FROM reviews r WHERE r.booking_id = b.id) AS has_review
		FROM bookings b WHERE b.user_id = ? ORDER BY b.scheduled_date DESC LIMIT 100
	`).bind(user.id).all<BookingRow & { has_review: number }>();
	return c.json({ success: true, result: result.results ?? [] });
});

router.post("/", async (c) => {
	const user = await signedInClient(c as AppContext);
	if (user instanceof Response) return user;
	let raw: unknown;
	try { raw = await c.req.json(); } catch { return fail(c as AppContext, "Invalid request body", 400); }
	const parsed = bookingSchema.safeParse(raw);
	if (!parsed.success) return fail(c as AppContext, "Check the service, appointment time, and phone number", 422);
	const body = parsed.data;
	const start = new Date(body.scheduled_date);
	const local = localDateTimeParts(start);
	if (!local || start.getTime() < Date.now() + MIN_ADVANCE_HOURS * 60 * 60 * 1000) {
		return fail(c as AppContext, "Appointments must be booked at least 48 hours in advance", 422);
	}
	const service = await c.env.DB.prepare(
		"SELECT id, name, price, duration, active FROM services WHERE id = ? AND active = 1",
	).bind(body.service_id).first<ServiceRow>();
	if (!service) return fail(c as AppContext, "Service not found or unavailable", 404);
	if (!service.duration) return fail(c as AppContext, "This service is not available for online booking until its duration is set", 422);

	const parsedDate = parseLocalDate(local.date)!;
	const hours = await c.env.DB.prepare("SELECT hours, is_closed FROM business_hours WHERE day_order = ?")
		.bind(parsedDate.dayOrder).first<{ hours: string; is_closed: number }>();
	const range = hours && !hours.is_closed ? parseBusinessHours(hours.hours) : null;
	if (!range || local.minutes < range.open || local.minutes + service.duration > range.close || (local.minutes - range.open) % SLOT_INTERVAL_MINUTES !== 0) {
		return fail(c as AppContext, "That time is outside the online booking schedule", 422);
	}

	const locks = getSlotKeys(start, service.duration);
	const bookingId = crypto.randomUUID();
	const statements = [c.env.DB.prepare(`
		INSERT INTO bookings (
			id, user_id, client_name, client_email, client_phone, service_id, service_name,
			service_price, service_duration, scheduled_date, notes
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`).bind(
		bookingId, user.id, user.name, user.email, body.client_phone, service.id,
		service.name, service.price, service.duration, start.toISOString(), body.notes || null,
	)];
	for (const slot of locks) statements.push(c.env.DB.prepare(
		"INSERT INTO booking_slots (slot_start_utc, booking_id) VALUES (?, ?)",
	).bind(slot, bookingId));
	try {
		await c.env.DB.batch(statements);
	} catch (error) {
		if (error instanceof Error && /booking_slots|UNIQUE constraint/i.test(error.message)) {
			return fail(c as AppContext, "That time was just booked. Please choose another available time", 409);
		}
		throw error;
	}
	const booking = await c.env.DB.prepare("SELECT * FROM bookings WHERE id = ?").bind(bookingId).first<BookingRow>();
	return c.json({ success: true, result: booking }, 201);
});

router.post("/:id/cancel", async (c) => {
	const user = await signedInClient(c as AppContext);
	if (user instanceof Response) return user;
	const booking = await c.env.DB.prepare(
		"SELECT id, user_id, scheduled_date, status FROM bookings WHERE id = ? AND user_id = ?",
	).bind(c.req.param("id"), user.id).first<Pick<BookingRow, "id" | "user_id" | "scheduled_date" | "status">>();
	if (!booking) return fail(c as AppContext, "Booking not found", 404);
	if (booking.status !== "scheduled") return fail(c as AppContext, "Only scheduled appointments can be cancelled", 409);
	const lateCancellation = new Date(booking.scheduled_date).getTime() - Date.now() < 24 * 60 * 60 * 1000;
	const results = await c.env.DB.batch([
		c.env.DB.prepare(`UPDATE bookings SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP,
			updated_date = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? AND status = 'scheduled'
			RETURNING id, status, cancelled_at`).bind(booking.id, user.id),
		c.env.DB.prepare("DELETE FROM booking_slots WHERE booking_id = ?").bind(booking.id),
	]);
	const updated = results[0]?.results?.[0] as { id: string; status: BookingStatus; cancelled_at: string } | undefined;
	if (!updated) return fail(c as AppContext, "The appointment could not be cancelled", 409);
	return c.json({ success: true, result: { ...updated, late_cancellation: lateCancellation } });
});

router.get("/admin", async (c) => {
	const denied = await requireAdmin(c as AppContext);
	if (denied instanceof Response) return denied;
	const status = c.req.query("status");
	if (status && !["scheduled", "completed", "cancelled", "no_show"].includes(status)) return fail(c as AppContext, "Invalid booking status", 422);
	const rows = await c.env.DB.prepare(`
		SELECT * FROM bookings ${status ? "WHERE status = ?" : ""}
		ORDER BY scheduled_date DESC LIMIT 200
	`).bind(...(status ? [status] : [])).all<BookingRow>();
	return c.json({ success: true, result: rows.results ?? [] });
});

router.patch("/admin/:id", async (c) => {
	const denied = await requireAdmin(c as AppContext);
	if (denied instanceof Response) return denied;
	let raw: unknown;
	try { raw = await c.req.json(); } catch { return fail(c as AppContext, "Invalid request body", 400); }
	const parsed = statusSchema.safeParse(raw);
	if (!parsed.success) return fail(c as AppContext, "Invalid booking update", 422);
	const { status, internal_notes } = parsed.data;
	const booking = await c.env.DB.prepare("SELECT id, status, scheduled_date, service_duration FROM bookings WHERE id = ?")
		.bind(c.req.param("id")).first<{ id: string; status: BookingStatus; scheduled_date: string; service_duration: number }>();
	if (!booking) return fail(c as AppContext, "Booking not found", 404);
	const update = c.env.DB.prepare(`
		UPDATE bookings SET status = ?,
		completed_at = CASE WHEN ? = 'completed' THEN COALESCE(completed_at, CURRENT_TIMESTAMP) ELSE NULL END,
		cancelled_at = CASE WHEN ? = 'cancelled' THEN COALESCE(cancelled_at, CURRENT_TIMESTAMP) ELSE NULL END,
		internal_notes = COALESCE(?, internal_notes), updated_date = CURRENT_TIMESTAMP
		WHERE id = ? RETURNING *
	`).bind(status, status, status, internal_notes ?? null, c.req.param("id"));
	let results;
	if (status === "cancelled") {
		results = await c.env.DB.batch([update, c.env.DB.prepare("DELETE FROM booking_slots WHERE booking_id = ?").bind(booking.id)]);
	} else if (booking.status === "cancelled" && status === "scheduled") {
		const locks = getSlotKeys(new Date(booking.scheduled_date), booking.service_duration);
		try {
			results = await c.env.DB.batch([
				update,
				...locks.map((slot) => c.env.DB.prepare("INSERT INTO booking_slots (slot_start_utc, booking_id) VALUES (?, ?)").bind(slot, booking.id)),
			]);
		} catch (error) {
			if (error instanceof Error && /booking_slots|UNIQUE constraint/i.test(error.message)) return fail(c as AppContext, "That appointment time is now occupied", 409);
			throw error;
		}
	} else {
		results = await c.env.DB.batch([update]);
	}
	const row = results[0]?.results?.[0] as BookingRow | undefined;
	if (!row) return fail(c as AppContext, "Booking not found", 404);
	return c.json({ success: true, result: row });
});

export const bookingsRouter = router;
