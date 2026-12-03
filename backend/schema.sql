-- Application tables. NextAuth's own tables live in schema-auth.sql so the
-- adapter's schema stays clearly separated from ours.

CREATE TABLE IF NOT EXISTS artworks (
  sequence BIGSERIAL PRIMARY KEY,
  id UUID NOT NULL UNIQUE,
  name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  image_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  -- Set once at upload from the signed-in intern. Kept separate from `name` so
  -- an admin correcting the credited artist never transfers ownership.
  owner_name TEXT,
  -- Non-null means an admin withheld it from the public gallery.
  hidden_at TEXT
);

-- The upload allowlist and role table. Named `interns` rather than `users` so it
-- cannot collide with the NextAuth adapter's `users` table.
CREATE TABLE IF NOT EXISTS interns (
  id BIGSERIAL PRIMARY KEY,
  -- Cohort spelling, and the canonical display name for albums.
  name TEXT NOT NULL UNIQUE,
  -- NULL until the organizer records it; sign-in is refused until then.
  -- Postgres and SQLite both treat NULLs as distinct under UNIQUE.
  -- Always stored lowercase so lookups need no expression index.
  email TEXT UNIQUE,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  suspended_at TEXT,
  created_at TEXT NOT NULL
);

-- The public gallery lists only visible artwork, newest first.
CREATE INDEX IF NOT EXISTS artworks_visible ON artworks (sequence) WHERE hidden_at IS NULL;
CREATE INDEX IF NOT EXISTS artworks_owner ON artworks (owner_name);
