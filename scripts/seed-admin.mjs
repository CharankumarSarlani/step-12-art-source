// Bootstrap the first organizer on a fresh database. Add everyone else through
// the dashboard; never overwrite a roster entry merely because names match.
import pg from 'pg';
import { emailField, textField } from '../backend/validation.js';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const email = emailField(process.env.SEED_ADMIN_EMAIL ?? null);
if (!email) {
  console.error('Set SEED_ADMIN_EMAIL to the first organizer’s Google account email.');
  process.exit(1);
}
const name = textField(process.env.SEED_ADMIN_NAME || 'Organizer', 'name', true).replace(
  /\s+/g,
  ' ',
);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

try {
  await client.query('BEGIN');
  await client.query('LOCK TABLE interns IN SHARE ROW EXCLUSIVE MODE');
  const { rows } = await client.query(
    'SELECT is_admin, suspended_at FROM interns WHERE email = $1',
    [email],
  );
  if (rows.length) {
    if (!rows[0].is_admin || rows[0].suspended_at)
      throw new Error('The seed email is already on the roster without active organizer access.');
  } else {
    const { rows: roster } = await client.query(
      'SELECT id FROM interns WHERE LOWER(name) = LOWER($1) OR (is_admin = true AND email IS NOT NULL AND suspended_at IS NULL) LIMIT 1',
      [name],
    );
    if (roster.length)
      throw new Error(
        'The roster already has this name or an active organizer. Manage access in People.',
      );
    await client.query(
      'INSERT INTO interns (name, email, is_admin, created_at) VALUES ($1, $2, true, $3)',
      [name, email, new Date().toISOString()],
    );
  }
  await client.query('COMMIT');
  console.log('First organizer is ready.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
