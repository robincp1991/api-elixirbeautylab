-- Existing accounts were created before email verification was enabled.
-- Grandfather them so verification requirements only affect new registrations.
UPDATE user SET emailVerified = 1 WHERE emailVerified = 0;
