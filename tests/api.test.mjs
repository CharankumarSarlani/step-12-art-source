import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createGalleryApi } from '../backend/api.js';
import { INTERN_NAMES } from '../shared/intern-cohort.js';
import { MAX_IMAGE_SIZE } from '../shared/artwork-rules.js';

const sharp = createRequire(new URL('../backend/package.json', import.meta.url))('sharp');

const origin = 'https://charankumarsarlani.github.io';
const api = 'https://gallery.example';
const png = readFileSync(new URL('./fixtures/artwork.png', import.meta.url));
const jpeg = readFileSync(new URL('./fixtures/artwork.jpg', import.meta.url));

function environment() {
  const database = new DatabaseSync(':memory:');
  // SQLite runs the SQL locally; adapt only PostgreSQL's identity and cast syntax.
  const schema = readFileSync(new URL('../backend/schema.sql', import.meta.url), 'utf8');
  database.exec(schema.replace('BIGSERIAL PRIMARY KEY', 'INTEGER PRIMARY KEY AUTOINCREMENT'));
  const objects = new Map();
  return {
    ALLOWED_ORIGINS: origin,
    UPLOAD_CODE: 'private-test-code',
    database,
    objects,
    databaseClient: {
      async query(sql, params = []) {
        const statement = database.prepare(sql.replace('$1::bigint', 'CAST($1 AS INTEGER)'));
        const values = Object.fromEntries(params.map((value, index) => [`$${index + 1}`, value]));
        return { rows: statement.all(values) };
      },
    },
    storage: {
      async put(key, bytes, type) {
        objects.set(key, { bytes, type });
      },
      async delete(key) {
        objects.delete(key);
      },
      async get(key) {
        const object = objects.get(key);
        return object
          ? new Response(object.bytes, {
              headers: { 'Content-Type': object.type, ETag: '"test-etag"' },
            })
          : null;
      },
    },
  };
}

function uploadRequest({
  code = 'private-test-code',
  from = origin,
  name = 'Jyoshna',
  description = 'My painting',
  file = png,
  type = 'image/png',
} = {}) {
  const form = new FormData();
  form.set('name', name);
  form.set('description', description);
  form.set('image', new Blob([file], { type }), 'artwork.png');
  return new Request(`${api}/api/artworks`, {
    method: 'POST',
    headers: { Origin: from, 'X-Upload-Code': code },
    body: form,
  });
}

async function call(request, env) {
  return createGalleryApi({ ...env, database: env.databaseClient }).fetch(request);
}

function localEnv(t) {
  const env = environment();
  t.after(() => env.database.close());
  return env;
}

test('upload persists image and fields, then public list and image routes serve it', async (t) => {
  const env = localEnv(t);
  const saved = await call(uploadRequest({ name: '  Jyoshna  ' }), env);
  assert.equal(saved.status, 201);
  assert.equal(saved.headers.get('Access-Control-Allow-Origin'), origin);
  const artwork = await saved.json();
  assert.equal(artwork.name, 'Jyoshna');
  assert.equal(artwork.title, '');
  assert.equal(env.objects.size, 1);
  const list = await call(new Request(`${api}/api/artworks`), env);
  assert.deepEqual((await list.json()).artworks, [artwork]);
  const image = await call(new Request(artwork.image), env);
  assert.match(artwork.image, /\.webp$/);
  assert.equal(image.headers.get('Content-Type'), 'image/webp');
  assert.equal(image.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.match(image.headers.get('Cache-Control'), /immutable/);
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.ok(bytes.length < png.length);
  const metadata = await sharp(bytes).metadata();
  assert.equal(metadata.format, 'webp');
  assert.equal(env.objects.size, 1);
});

test('wrong code, missing secret, and unapproved origins never write to storage', async (t) => {
  const env = localEnv(t);
  assert.equal((await call(uploadRequest({ code: 'wrong' }), env)).status, 403);
  const denied = await call(uploadRequest({ from: 'https://other.example' }), env);
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
  delete env.UPLOAD_CODE;
  assert.equal((await call(uploadRequest(), env)).status, 503);
  assert.equal(env.objects.size, 0);
});

test('required and oversized fields are rejected before storage', async (t) => {
  const env = localEnv(t);
  for (const fields of [
    { name: '  ' },
    { description: '' },
    { name: 'x'.repeat(81) },
    { description: 'x'.repeat(1001) },
  ]) {
    assert.equal((await call(uploadRequest(fields), env)).status, 400);
  }
  assert.equal(env.objects.size, 0);
});

test('fake images, mismatched MIME types, and oversized files are rejected', async (t) => {
  const env = localEnv(t);
  for (const image of [
    { file: '<script>alert(1)</script>' },
    { type: 'image/jpeg' },
    { file: '' },
  ]) {
    assert.equal((await call(uploadRequest(image), env)).status, 400);
  }
  assert.equal(
    (await call(uploadRequest({ file: new Uint8Array(MAX_IMAGE_SIZE + 1) }), env)).status,
    413,
  );
  assert.equal(env.objects.size, 0);
});

test('a streamed request without content length still has a body size limit', async (t) => {
  const env = localEnv(t);
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_IMAGE_SIZE + 65537));
      controller.close();
    },
  });
  const request = new Request(`${api}/api/artworks`, {
    method: 'POST',
    duplex: 'half',
    body,
    headers: {
      'Content-Type': 'multipart/form-data; boundary=test',
      'X-Upload-Code': env.UPLOAD_CODE,
    },
  });
  assert.equal((await call(request, env)).status, 413);
  assert.equal(env.objects.size, 0);
});

test('malformed multipart and unsupported content types return useful errors', async (t) => {
  const env = localEnv(t);
  for (const type of ['application/json', 'multipart/form-data; boundary=missing']) {
    const response = await call(
      new Request(`${api}/api/artworks`, {
        method: 'POST',
        body: '{}',
        headers: { 'Content-Type': type, 'X-Upload-Code': env.UPLOAD_CODE },
      }),
      env,
    );
    assert.equal(response.status, 400);
    assert.ok((await response.json()).error);
  }
});

test('failed database insert removes the image so failed uploads do not consume storage', async (t) => {
  const env = localEnv(t);
  t.mock.method(console, 'error', () => {});
  // A real database failure verifies image cleanup.
  env.database.exec('DROP TABLE artworks');
  const response = await call(uploadRequest(), env);
  assert.equal(response.status, 500);
  assert.equal(env.objects.size, 0);
  assert.equal(
    (await response.json()).error,
    'The gallery is temporarily unavailable. Please try again.',
  );
});

test('cursor pagination includes every artwork once, newest first', async (t) => {
  const env = localEnv(t);
  const insert = env.database.prepare(
    'INSERT INTO artworks (id, name, description, image_key, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  const expectedIds = Array.from({ length: 205 }, () => crypto.randomUUID());
  for (const id of expectedIds) insert.run(id, 'Intern', 'Art', `${id}.png`, '2026-10-07');
  const ids = [];
  let cursor = '';
  do {
    const response = await call(new Request(`${api}/api/artworks?cursor=${cursor}`), env);
    const page = await response.json();
    ids.push(...page.artworks.map((artwork) => artwork.id));
    cursor = page.nextCursor || '';
  } while (cursor);
  assert.deepEqual(ids, expectedIds.reverse());
  assert.equal((await call(new Request(`${api}/api/artworks?cursor=invalid`), env)).status, 400);
});

test('preflight accepts upload headers, and missing images and unknown routes return 404', async (t) => {
  const env = localEnv(t);
  const response = await call(
    new Request(`${api}/api/artworks`, { method: 'OPTIONS', headers: { Origin: origin } }),
    env,
  );
  assert.equal(response.status, 204);
  assert.match(response.headers.get('Access-Control-Allow-Headers'), /X-Upload-Code/);
  for (const path of [
    '/images/not-a-key',
    '/images/00000000-0000-0000-0000-000000000000.png',
    '/missing',
  ]) {
    assert.equal((await call(new Request(`${api}${path}`), env)).status, 404);
  }
});

test('JPEG uploads are optimized and served as WebP', async (t) => {
  const env = localEnv(t);
  const response = await call(uploadRequest({ file: jpeg, type: 'image/jpeg' }), env);
  assert.equal(response.status, 201);
  const artwork = await response.json();
  assert.match(artwork.image, /\.webp$/);
  const image = await call(new Request(artwork.image), env);
  assert.equal(image.headers.get('Content-Type'), 'image/webp');
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.ok(bytes.length < jpeg.length);
  assert.equal((await sharp(bytes).metadata()).format, 'webp');
});

test('unreadable images with valid signatures do not create stored objects or rows', async (t) => {
  const env = localEnv(t);
  const corrupted = Buffer.from(png);
  corrupted.fill(0, 33);
  const response = await call(uploadRequest({ file: corrupted }), env);
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /could not be processed/);
  assert.equal(env.objects.size, 0);
  assert.equal(env.database.prepare('SELECT COUNT(*) AS count FROM artworks').get().count, 0);
});

test('small original PNGs and previously uploaded JPEGs still serve correctly', async (t) => {
  const env = localEnv(t);
  const original = readFileSync(new URL('./fixtures/transparent.png', import.meta.url));
  const response = await call(uploadRequest({ file: original }), env);
  const artwork = await response.json();
  assert.match(artwork.image, /\.png$/);
  const image = await call(new Request(artwork.image), env);
  assert.equal(image.headers.get('Content-Type'), 'image/png');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), original);
  const oldKey = `${crypto.randomUUID()}.jpg`;
  await env.storage.put(oldKey, jpeg, 'image/jpeg');
  const oldImage = await call(new Request(`${api}/images/${oldKey}`), env);
  assert.equal(oldImage.headers.get('Content-Type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await oldImage.arrayBuffer()), jpeg);
});

test('every cohort member can upload with the shared code', async (t) => {
  const env = localEnv(t);
  for (const name of INTERN_NAMES) {
    const response = await call(uploadRequest({ name }), env);
    assert.equal(response.status, 201, name);
    assert.equal((await response.json()).name, name);
  }
  assert.equal(env.objects.size, INTERN_NAMES.length);
});

test('names outside the cohort cannot store artwork even with a valid code', async (t) => {
  const env = localEnv(t);
  for (const name of ['Other Intern', 'Jyoshna Smith', 'Aditya']) {
    const response = await call(uploadRequest({ name }), env);
    assert.equal(response.status, 403);
    assert.match((await response.json()).error, /intern cohort/);
  }
  assert.equal(env.objects.size, 0);
  assert.equal(env.database.prepare('SELECT COUNT(*) AS count FROM artworks').get().count, 0);
});

test('cohort spelling is canonicalized for consistent albums and success messages', async (t) => {
  const env = localEnv(t);
  const response = await call(uploadRequest({ name: '  aditya   ch  ' }), env);
  assert.equal(response.status, 201);
  assert.equal((await response.json()).name, 'Aditya CH');
});

test('GIF uploads store one animated image and serve it with the correct type', async (t) => {
  const env = localEnv(t);
  const file = readFileSync(new URL('./fixtures/animated.gif', import.meta.url));
  const response = await call(uploadRequest({ file, type: 'image/gif' }), env);
  assert.equal(response.status, 201);
  const artwork = await response.json();
  assert.match(artwork.image, /\.webp$/);
  assert.equal(env.objects.size, 1);
  const image = await call(new Request(artwork.image), env);
  assert.equal(image.headers.get('Content-Type'), 'image/webp');
  const metadata = await sharp(Buffer.from(await image.arrayBuffer()), {
    animated: true,
  }).metadata();
  assert.equal(metadata.pages, 2);
  assert.deepEqual(metadata.delay, [100, 250]);
});

test('original GIF fallback remains viewable through the image route', async (t) => {
  const env = localEnv(t);
  const file = readFileSync(new URL('./fixtures/tiny.gif', import.meta.url));
  const response = await call(uploadRequest({ file, type: 'image/gif' }), env);
  assert.equal(response.status, 201);
  const artwork = await response.json();
  assert.match(artwork.image, /\.gif$/);
  const image = await call(new Request(artwork.image), env);
  assert.equal(image.headers.get('Content-Type'), 'image/gif');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), file);
});

test('fake, truncated, and MIME-mismatched GIFs are rejected without storing images', async (t) => {
  const env = localEnv(t);
  const gif = readFileSync(new URL('./fixtures/animated.gif', import.meta.url));
  const fake = Buffer.from('GIF89a invalid image;');
  for (const file of [png, fake, gif.subarray(0, gif.length - 10)]) {
    assert.equal((await call(uploadRequest({ file, type: 'image/gif' }), env)).status, 400);
  }
  assert.equal((await call(uploadRequest({ file: gif, type: 'image/png' }), env)).status, 400);
  assert.equal(env.objects.size, 0);
});
