# Elixir Beauty Lab API

Backend API for Elixir Beauty Lab, built with Cloudflare Workers, Hono, Chanfana, Zod, and Cloudflare D1. It is independent of the public website and administrative frontend.

## Services API

Interactive Swagger documentation is available at `/docs`; the OpenAPI document is at `/openapi.json`.

| Method | Route | Access |
| --- | --- | --- |
| `GET` | `/api/v1/services` | Public; active services only |
| `GET` | `/api/v1/services/:id` | Public; active services only |
| `POST` | `/api/v1/services` | Returns `403` until authentication is implemented |
| `PUT` | `/api/v1/services/:id` | Returns `403` until authentication is implemented |
| `DELETE` | `/api/v1/services/:id` | Returns `403` until authentication is implemented |

The list endpoint accepts optional `search` (matches name or description), `category`, `limit` (1–100, default 50), and `offset` (default 0). Results are ordered by `sort_order`, then `id`.

Example:

```text
GET /api/v1/services?category=Facials&search=glow&limit=20&offset=0
```

Service benefits are stored as JSON in D1 and returned as a string array. No service records are seeded automatically.

The D1 schema follows the Supabase columns: `name`, `slug`, `category`, `description`, `price`, `duration`, `active`, `sort_order`, `benefits`, `id`, `created_date`, `updated_date`, `created_by_id`, and `is_sample`. The `image` column was removed. IDs and slugs are text; IDs are generated when omitted. Prices are numbers without `$`, durations are integer minutes or `NULL`, booleans are stored as `0`/`1`, and benefits are JSON text.

To add a row, run an `INSERT` against the local database while developing. For example:

```powershell
pnpm exec wrangler d1 execute DB --local --command "INSERT INTO services (name, slug, category, description, price, duration, active, sort_order, benefits) VALUES ('Glow Facial', 'glow-facial', 'Facials', 'Brightening facial treatment', 160, 75, 1, 1, '[\"Radiance\",\"Hydration\"]');"
```

The translated rows from the Supabase export are in [data/services.sql](/D:/+%20Robin%20Websites%20+/api-elixirbeautylab/data/services.sql). Review the translations, then load them into the local D1 database once with `pnpm exec wrangler d1 execute DB --local --file .\data\services.sql`. When you decide to populate production, use `--remote` instead of `--local`.

## FAQs API

| Method | Route | Access |
| --- | --- | --- |
| `GET` | `/api/v1/faqs` | Public; active FAQs only |
| `GET` | `/api/v1/faqs/:id` | Public; active FAQs only |
| `POST` | `/api/v1/faqs` | Admin only |
| `PUT` | `/api/v1/faqs/:id` | Admin only |
| `DELETE` | `/api/v1/faqs/:id` | Admin only |

The list endpoint supports `category`, `search` (matches question or answer), `limit`, `offset`, and admin-only `include_inactive=true`. Results are ordered by category, sort order, then ID. The translated FAQ rows are in `data/faqs.sql`; apply migration `0002` and load the seed once with `pnpm exec wrangler d1 migrations apply DB --local` and `pnpm exec wrangler d1 execute DB --local --file .\\data\\faqs.sql`.

## Business hours API

| Method | Route | Access |
| --- | --- | --- |
| `GET` | `/api/v1/business-hours` | Public |
| `PUT` | `/api/v1/business-hours` | Admin only; replaces all seven days |

Migration `0003_create_business_hours_table.sql` creates and seeds Monday through Sunday with the supplied initial schedule. Apply pending migrations with `pnpm exec wrangler d1 migrations apply DB --local` locally or `--remote` when deploying. Open days require a non-empty `hours` value; closed days may use an empty value.

## Gallery API

| Method | Route | Access |
| --- | --- | --- |
| `GET` | `/api/v1/gallery` | Public; active photos only |
| `GET` | `/api/v1/gallery/:id` | Public; active photos only |
| `GET` | `/api/v1/gallery?include_inactive=true` | Admin only |
| `POST` | `/api/v1/gallery` | Admin only |
| `PUT` | `/api/v1/gallery/:id` | Admin only |
| `DELETE` | `/api/v1/gallery/:id` | Admin only |

`featured_only=true` returns only active featured photos for the home page. Migration `0004_create_gallery_table.sql` creates the D1 metadata table; image files are stored in R2 by the admin app, and `src` stores their public URLs. Apply pending migrations with `pnpm exec wrangler d1 migrations apply DB --local` locally or `--remote` when deploying.

## Contact messages

| Method | Route | Access |
| --- | --- | --- |
| `POST` | `/api/v1/messages` | Public; validates and stores contact form submissions |
| `GET` | `/api/v1/messages` | Admin only; lists messages and sent replies |
| `PATCH` | `/api/v1/messages/:id` | Admin only; updates status (`new`, `read`, `archived`) |
| `POST` | `/api/v1/messages/:id/replies` | Admin only; sends a reply through Resend and records it |

Migration `0005_create_messages_tables.sql` creates the inbox and reply history. To send replies, verify `elixirbeautylab.com` in Resend, create an API key, then add it to the API Worker as a secret with `pnpm exec wrangler secret put RESEND_API_KEY --name api-elixirbeautylab`. The sender is configured by `RESEND_FROM_EMAIL` in `wrangler.jsonc` and defaults to `Elixir Beauty Lab <hello@elixirbeautylab.com>`. For local sending, put `RESEND_API_KEY` in the ignored `.dev.vars` file.

## Local development

Install dependencies with pnpm, then start the Worker:

```powershell
pnpm install
pnpm exec wrangler dev
```

Apply migrations to the local D1 database when needed:

```powershell
pnpm exec wrangler d1 migrations apply DB --local
```

Run the Services integration tests:

```powershell
pnpm exec vitest run --config tests/vitest.config.mts tests/integration/services.test.ts
```

Apply remote migrations with `pnpm exec wrangler d1 migrations apply DB --remote` when preparing a deployment. The configured D1 database is `openapi-template-db`; its existing ID and migration history should be retained.
