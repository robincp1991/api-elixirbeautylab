import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings, AppContext } from "../../types";
import { requireAdmin } from "../services/authz";

const router = new Hono<{ Bindings: AppBindings }>();

const createSchema = z.object({
	name: z.string().trim().min(1).max(120),
	email: z.string().trim().email().max(254),
	phone: z.string().trim().max(40).nullable().optional(),
	subject: z.string().trim().min(1).max(160),
	message: z.string().trim().min(1).max(1500),
});

const statusSchema = z.object({ status: z.enum(["new", "read", "archived"]) });
const replySchema = z.object({ body: z.string().trim().min(1).max(10000) });

type MessageStatus = "new" | "read" | "archived";
type MessageRow = {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	subject: string;
	message: string;
	status: MessageStatus;
	created_date: string;
	updated_date: string;
};
type ReplyRow = {
	id: string;
	message_id: string;
	body: string;
	resend_id: string | null;
	created_by_id: string | null;
	created_date: string;
};

function error(c: AppContext, message: string, status: 400 | 404 | 422 | 502 | 503) {
	return c.json({ success: false, error: message }, status);
}

router.post("/", async (c) => {
	let input: unknown;
	try { input = await c.req.json(); } catch { return error(c, "Invalid request body", 400); }
	const parsed = createSchema.safeParse(input);
	if (!parsed.success) return c.json({ success: false, error: "Please check the submitted contact details." }, 422);
	const body = parsed.data;
	const row = await c.env.DB.prepare(`
		INSERT INTO messages (name, email, phone, subject, message)
		VALUES (?, ?, ?, ?, ?) RETURNING id, status, created_date
	`).bind(body.name, body.email, body.phone || null, body.subject, body.message)
		.first<{ id: string; status: MessageStatus; created_date: string }>();
	if (!row) throw new Error("Message insert returned no row");
	return c.json({ success: true, result: row }, 201);
});

router.get("/", async (c) => {
	const denied = await requireAdmin(c as AppContext);
	if (denied instanceof Response) return denied;
	const statusParam = c.req.query("status");
	if (statusParam && !["new", "read", "archived"].includes(statusParam)) return error(c as AppContext, "Invalid message status", 422);
	const limit = Math.min(Math.max(Number(c.req.query("limit") || 100), 1), 100);
	const offset = Math.max(Number(c.req.query("offset") || 0), 0);
	const rows = await c.env.DB.prepare(`
		SELECT * FROM messages ${statusParam ? "WHERE status = ?" : ""}
		ORDER BY created_date DESC, id DESC LIMIT ? OFFSET ?
	`).bind(...(statusParam ? [statusParam, limit, offset] : [limit, offset])).all<MessageRow>();
	const messages = rows.results ?? [];
	if (!messages.length) return c.json({ success: true, result: [] });
	const placeholders = messages.map(() => "?").join(", ");
	const replies = await c.env.DB.prepare(`
		SELECT id, message_id, body, resend_id, created_by_id, created_date
		FROM message_replies WHERE message_id IN (${placeholders}) ORDER BY created_date ASC, id ASC
	`).bind(...messages.map((message) => message.id)).all<ReplyRow>();
	const repliesByMessage = new Map<string, ReplyRow[]>();
	for (const reply of replies.results ?? []) {
		const current = repliesByMessage.get(reply.message_id) ?? [];
		current.push(reply);
		repliesByMessage.set(reply.message_id, current);
	}
	return c.json({ success: true, result: messages.map((message) => ({ ...message, replies: repliesByMessage.get(message.id) ?? [] })) });
});

router.patch("/:id", async (c) => {
	const denied = await requireAdmin(c as AppContext);
	if (denied instanceof Response) return denied;
	let input: unknown;
	try { input = await c.req.json(); } catch { return error(c as AppContext, "Invalid request body", 400); }
	const parsed = statusSchema.safeParse(input);
	if (!parsed.success) return error(c as AppContext, "Invalid message status", 422);
	const row = await c.env.DB.prepare(`
		UPDATE messages SET status = ?, updated_date = CURRENT_TIMESTAMP WHERE id = ? RETURNING id, status, updated_date
	`).bind(parsed.data.status, c.req.param("id")).first<{ id: string; status: MessageStatus; updated_date: string }>();
	if (!row) return error(c as AppContext, "Message not found", 404);
	return c.json({ success: true, result: row });
});

router.post("/:id/replies", async (c) => {
	const denied = await requireAdmin(c as AppContext);
	if (denied instanceof Response) return denied;
	let input: unknown;
	try { input = await c.req.json(); } catch { return error(c as AppContext, "Invalid request body", 400); }
	const parsed = replySchema.safeParse(input);
	if (!parsed.success) return error(c as AppContext, "Write a reply before sending", 422);
	const message = await c.env.DB.prepare("SELECT id, name, email, subject, status FROM messages WHERE id = ?")
		.bind(c.req.param("id")).first<{ id: string; name: string; email: string; subject: string; status: MessageStatus }>();
	if (!message) return error(c as AppContext, "Message not found", 404);
	if (!c.env.RESEND_API_KEY || !c.env.RESEND_FROM_EMAIL) return error(c as AppContext, "Email sending is not configured on the API", 503);

	const resendResponse = await fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${c.env.RESEND_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			from: c.env.RESEND_FROM_EMAIL,
			to: [message.email],
			subject: `Re: ${message.subject}`,
			text: parsed.data.body,
		}),
	});
	if (!resendResponse.ok) {
		const providerError = await resendResponse.text();
		console.error("Resend rejected a message reply", resendResponse.status, providerError.slice(0, 1000));
		return error(c as AppContext, "Resend could not send the reply. Check the sender domain and API key configuration.", 502);
	}
	const resendResult = await resendResponse.json() as { id?: string };
	const reply = await c.env.DB.prepare(`
		INSERT INTO message_replies (message_id, body, resend_id, created_by_id)
		VALUES (?, ?, ?, ?) RETURNING id, message_id, body, resend_id, created_by_id, created_date
	`).bind(message.id, parsed.data.body, resendResult.id ?? null, denied.userId).first<ReplyRow>();
	await c.env.DB.prepare(`
		UPDATE messages SET status = CASE WHEN status = 'new' THEN 'read' ELSE status END,
		updated_date = CURRENT_TIMESTAMP WHERE id = ?
	`).bind(message.id).run();
	return c.json({ success: true, result: reply }, 201);
});

export const messagesRouter = router;
