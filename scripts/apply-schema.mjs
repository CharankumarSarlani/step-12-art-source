// Creates or updates every table the app needs. Safe to run repeatedly:
// the schema files use IF NOT EXISTS and migrations are additive.
import { readFileSync } from 'node:fs';
import pg from 'pg';

const FILES = ['schema.sql', 'schema-auth.sql', 'migrate.sql'];

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('BEGIN');
  for (const file of FILES) {
    const sql = readFileSync(new URL(`../backend/${file}`, import.meta.url), 'utf8');
    await client.query(sql);
  }
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
console.log('Schema is up to date.');
