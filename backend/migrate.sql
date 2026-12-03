-- Add columns before indexing them so this also works on the original database.
ALTER TABLE artworks ADD COLUMN IF NOT EXISTS owner_name TEXT;
ALTER TABLE artworks ADD COLUMN IF NOT EXISTS hidden_at TEXT;

-- Legacy uploads used a shared code. Preserve display credit without assigning
-- ownership to any user based on an unauthenticated name.
CREATE INDEX IF NOT EXISTS artworks_visible ON artworks (sequence) WHERE hidden_at IS NULL;
CREATE INDEX IF NOT EXISTS artworks_owner ON artworks (owner_name);
