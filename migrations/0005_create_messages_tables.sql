CREATE TABLE IF NOT EXISTS messages (
    id TEXT NOT NULL PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    subject TEXT NOT NULL,
    message TEXT NOT NULL CHECK (length(message) <= 1500),
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'archived')),
    created_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_messages_status_created
ON messages (status, created_date DESC);

CREATE TABLE IF NOT EXISTS message_replies (
    id TEXT NOT NULL PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    resend_id TEXT,
    created_by_id TEXT,
    created_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_message_replies_message_created
ON message_replies (message_id, created_date ASC);
