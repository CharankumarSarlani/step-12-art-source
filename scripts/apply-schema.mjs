// Creates or updates every table the app needs. Safe to run repeatedly:
// the schema files use IF NOT EXISTS and migrate.sql only adds missing columns.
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
  for (const file of FILES) {
    const sql = readFileSync(new URL(`../backend/${file}`, import.meta.url), 'utf8');
    await client.query(sql);
    console.log(`Applied ${file}`);
  }
} finally {
  await client.end();
}
console.log('Schema is up to date.');
