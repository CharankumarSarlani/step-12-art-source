// Puts the cohort on the allowlist and promotes the first organizer.
//
// An allowlist creates a chicken-and-egg problem: on a fresh database nobody is
// recorded, so nobody can sign in, so nobody can record anyone. Setting
// SEED_ADMIN_EMAIL breaks that cycle once; everything after is done in the
// dashboard.
//
// Cohort members are seeded by name with no email address. Sign-in stays
// refused for them until an organizer records the address they will use.
import pg from 'pg';
import { INTERN_NAMES } from '../shared/intern-cohort.js';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const createdAt = new Date().toISOString();

try {
  const { rowCount } = await client.query(
    `INSERT INTO interns (name, created_at)
     SELECT name, $2 FROM unnest($1::text[]) AS name
     ON CONFLICT (name) DO NOTHING`,
    [INTERN_NAMES, createdAt],
  );
  console.log(`Cohort on the allowlist: ${INTERN_NAMES.length} names (${rowCount} added).`);

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) {
    console.log('SEED_ADMIN_EMAIL not set, so no organizer was promoted.');
  } else {
    const name = process.env.SEED_ADMIN_NAME?.trim() || 'Organizer';
    await client.query(
      `INSERT INTO interns (name, email, is_admin, created_at)
       VALUES ($1, $2, true, $3)
       ON CONFLICT (name)
         DO UPDATE SET email = EXCLUDED.email, is_admin = true, suspended_at = NULL`,
      [name, email, createdAt],
    );
    console.log(`Organizer ready: ${email} (${name}).`);
  }
} finally {
  await client.end();
}
