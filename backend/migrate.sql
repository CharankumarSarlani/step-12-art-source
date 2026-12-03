-- Brings an already-deployed database up to the schema in schema.sql.
-- PostgreSQL only, and safe to run repeatedly. CREATE TABLE IF NOT EXISTS
-- cannot add columns to a table that already exists, so they are added here.

ALTER TABLE artworks ADD COLUMN IF NOT EXISTS owner_name TEXT;
ALTER TABLE artworks ADD COLUMN IF NOT EXISTS hidden_at TEXT;

-- Give existing artwork an owner by matching the credited name to a cohort
-- member, so earlier uploads become editable by the intern who made them.
-- Rows whose name matches nobody stay unowned and admin-only, which is correct:
-- guessing would hand someone else's work to the wrong account.
UPDATE artworks
SET owner_name = interns.name
FROM interns
WHERE artworks.owner_name IS NULL
  AND lower(artworks.name) = lower(interns.name);
