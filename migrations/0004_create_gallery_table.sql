CREATE TABLE IF NOT EXISTS gallery (
    src TEXT,
    alt TEXT,
    category TEXT,
    sort_order INTEGER,
    active INTEGER CHECK (active IN (0, 1)),
    id TEXT NOT NULL PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    created_date TEXT,
    updated_date TEXT,
    created_by_id TEXT,
    is_sample INTEGER CHECK (is_sample IN (0, 1)),
    featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_gallery_active_featured_sort
ON gallery (active, featured, sort_order, id);
