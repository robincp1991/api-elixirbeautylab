-- English service records prepared for the local D1 database.
-- Prices are numeric USD amounts, durations are minutes, booleans are 0/1,
-- and benefits are JSON arrays stored as text. Image data has been removed.

INSERT INTO services (
    name, slug, category, description, price, duration, active, sort_order,
    benefits, id, created_date, updated_date, created_by_id, is_sample
) VALUES
(
    'Acne-Prone Skin Facial', 'acne-prone-skin-facial', 'Customized Facials',
    'A customized treatment for blemishes, clogged pores, and acne-prone skin.',
    185, 90, 0, 4,
    '["Purified pores", "Less visible congestion", "Shine control"]',
    '6ae621387719c47abcd78cc0', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Back Facial Treatment', 'back-facial-treatment', 'Customized Facials',
    'Customized cleansing and care for the back, ideal for congestion and blemishes.',
    160, 75, 0, 6,
    '["Deep back cleansing", "More even texture", "Fewer blemishes"]',
    '6ae621387719c47abcd78cc2', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Customized Chemical Peel', 'custom-chemical-peel', 'Peels and Treatments',
    'A peel tailored to acne, dark spots, uneven texture, or signs of aging. Includes an at-home care kit.',
    200, 75, 0, 7,
    '["Cell renewal", "More even skin tone", "At-home care kit included"]',
    '6ae621387719c47abcd78cc3', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Circadia SWiCH', 'circadia-swich', 'Peels and Treatments',
    'A professional treatment designed to revitalize the appearance of the skin.',
    225, 75, 0, 8,
    '["Revitalized-looking skin", "Supports natural renewal", "A more rested appearance"]',
    '6ae621387719c47abcd78cc4', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Microneedling', 'microneedling', 'Peels and Treatments',
    'Collagen induction treatment for scars, uneven texture, pores, fine lines, and hyperpigmentation.',
    250, 105, 1, 9,
    '["Collagen induction", "Improves the appearance of scars and texture", "Less visible pores"]',
    '6ae621387719c47abcd78cc5', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Microneedling with PRP', 'microneedling-prp', 'Peels and Treatments',
    'A combined protocol designed to improve skin texture and quality.',
    350, NULL, 1, 10,
    '["Improves skin texture and quality", "Combined protocol", "Recommended after an evaluation"]',
    '6ae621387719c47abcd78cc6', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Customized Deep Cleansing Facial with Dermaplaning', 'custom-deep-cleansing-facial-dermaplaning', 'Peels and Treatments',
    'Combines customized deep cleansing and dermaplaning to smooth skin texture and improve radiance.',
    175, 90, 1, 11,
    '["Removes facial hair and dead skin cells", "Smoother, brighter-looking skin", "Helps skin absorb products"]',
    '6ae621387719c47abcd78cc7', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Customized Oxygen RX Facial — Circadia', 'oxygen-rx-facial', 'Peels and Treatments',
    'A treatment using Oxygen RX technology for a more even, revitalized appearance.',
    180, 75, 1, 12,
    '["More even-looking skin", "Skin oxygenation", "Revitalizing effect"]',
    '6ae621387719c47abcd78cc8', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Cosmelan® — Mesoestetic', 'cosmelan', 'Specialty Treatments',
    'A professional depigmentation program focused on melasma and dark spots.',
    850, NULL, 1, 13,
    '["Targets melasma and dark spots", "More even skin tone", "Professional follow-up"]',
    '6ae621387719c47abcd78cc9', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Blemiderm® MD — Mesoestetic', 'blemiderm-md', 'Specialty Treatments',
    'A professional program for acne-prone skin and blemishes.',
    600, NULL, 1, 14,
    '["For acne-prone skin", "Fewer visible blemishes", "Customized after an evaluation"]',
    '6ae621387719c47abcd78cca', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Microneedling with Exosomes — Mesoestetic', 'microneedling-exosomes', 'Specialty Treatments',
    'A single combined treatment session based on a professional evaluation.',
    280, NULL, 1, 15,
    '["Supports skin renewal and firmness", "Single session", "Based on professional recommendation"]',
    '6ae621387719c47abcd78ccb', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    '3-Session Microneedling with Exosomes Package', 'microneedling-exosomes-package', 'Specialty Treatments',
    'A three-session program offered at a preferred package price.',
    780, NULL, 1, 16,
    '["Three sessions at a preferred price", "Progressive results", "Timing based on professional recommendation"]',
    '6ae621387719c47abcd78ccc', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Skin Tag / Small Skin Lesion Removal', 'skin-tag-removal', 'Specialty Treatments',
    'Pricing varies based on the number, size, and location of lesions. Starting at $40.',
    40, NULL, 1, 17,
    '["Targeted removal", "Pre-treatment evaluation", "Price varies by number and size"]',
    '6ae621387719c47abcd78ccd', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Underarm Brightening Treatment', 'underarm-brightening', 'Specialty Treatments',
    'Designed to improve the appearance of uneven underarm skin tone.',
    120, 45, 1, 18,
    '["More even-looking underarm tone", "Customized care", "45-minute session"]',
    '6ae621387719c47abcd78cce', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
),
(
    'Dermamelan Intimate MD', 'dermamelan-intimate-md', 'Specialty Treatments',
    'A depigmentation treatment for uneven skin tone in the external intimate area.',
    700, NULL, 1, 19,
    '["Depigmentation focus", "More even skin tone", "Follow-up and at-home care"]',
    '6ae621387719c47abcd78ccf', '2026-10-31 17:11:20.423+00', '2026-10-31 17:20:52.264+00',
    '6ae55ea355f13c2c1962f73a', 0
);
