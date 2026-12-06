CREATE TABLE IF NOT EXISTS business_hours (
    day_order INTEGER PRIMARY KEY NOT NULL CHECK (day_order BETWEEN 1 AND 7),
    day TEXT NOT NULL UNIQUE,
    hours TEXT NOT NULL DEFAULT '',
    is_closed INTEGER NOT NULL DEFAULT 0 CHECK (is_closed IN (0, 1)),
    updated_date TEXT
);

INSERT INTO business_hours (day_order, day, hours, is_closed, updated_date) VALUES
    (1, 'Monday', '', 1, '2026-11-16 14:10:22.214+00'),
    (2, 'Tuesday', '9:00 am – 6:00 pm', 0, '2026-11-16 14:10:22.214+00'),
    (3, 'Wednesday', '9:00 am – 6:00 pm', 0, '2026-11-16 14:10:22.214+00'),
    (4, 'Thursday', '9:00 am – 6:00 pm', 0, '2026-11-16 14:10:22.214+00'),
    (5, 'Friday', '9:00 am – 6:00 pm', 0, '2026-11-16 14:10:22.214+00'),
    (6, 'Saturday', '9:00 am – 6:00 pm', 0, '2026-11-16 14:10:22.214+00'),
    (7, 'Sunday', 'Appointment Only', 0, '2026-11-16 14:10:22.214+00');
