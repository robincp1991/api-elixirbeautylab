-- Migration number: 0001
-- Create services using the Supabase services table structure.

CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(12)))),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL CHECK (price >= 0),
    duration INTEGER CHECK (duration IS NULL OR duration > 0),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    sort_order INTEGER NOT NULL DEFAULT 0,
    benefits TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(benefits)),
    created_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by_id TEXT,
    is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_services_active_sort
ON services (active, sort_order, id);
