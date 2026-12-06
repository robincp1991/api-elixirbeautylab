-- Create FAQs using the Supabase faqs table structure.

CREATE TABLE IF NOT EXISTS faqs (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(12)))),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    created_date TEXT,
    updated_date TEXT,
    created_by_id TEXT,
    is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_faqs_active_category_sort
ON faqs (active, category, sort_order, id);
