import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const files = ['schema.sql', 'schema-auth.sql', 'migrate.sql'];
const sql = files.map((name) =>
  readFileSync(new URL(`../backend/${name}`, import.meta.url), 'utf8'),
);

async function migrate(db) {
  await db.transaction(async (tx) => {
    for (const query of sql) await tx.exec(query);
  });
}

test('the production migration is repeatable, preserves artwork, and does not invent owners', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE TABLE artworks (
      sequence BIGSERIAL PRIMARY KEY,
      id UUID NOT NULL UNIQUE,
      name TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      image_key TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );
  `);
  await db.query(
    'INSERT INTO artworks (id, name, description, image_key, created_at) VALUES ($1, $2, $3, $4, $5)',
    [
      'cbb02465-7cef-490f-a2d2-2c6131856adc',
      'Example Artist',
      'Legacy work',
      'legacy.png',
      '2026-11-01',
    ],
  );
  await migrate(db);
  await db.query('INSERT INTO interns (name, email, created_at) VALUES ($1, $2, $3)', [
    'Example Artist',
    'artist@example.test',
    '2026-12-01',
  ]);
  await migrate(db);
  const { rows } = await db.query('SELECT name, image_key, owner_name, hidden_at FROM artworks');
  assert.deepEqual(rows, [
    {
      name: 'Example Artist',
      image_key: 'legacy.png',
      owner_name: null,
      hidden_at: null,
    },
  ]);
  const indexes = await db.query("SELECT indexname FROM pg_indexes WHERE tablename = 'artworks'");
  assert.ok(indexes.rows.some(({ indexname }) => indexname === 'artworks_visible'));
  assert.ok(indexes.rows.some(({ indexname }) => indexname === 'artworks_owner'));
});

test('the release schema also initializes an empty database', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await migrate(db);
  const { rows } = await db.query('SELECT COUNT(*)::int AS artwork_count FROM artworks');
  assert.equal(rows[0].artwork_count, 0);
  const auth = await db.query('SELECT COUNT(*)::int AS session_count FROM sessions');
  assert.equal(auth.rows[0].session_count, 0);
});
