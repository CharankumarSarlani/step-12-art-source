import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createGalleryApi } from '../backend/api.js';
import { INTERN_NAMES } from '../shared/intern-cohort.js';
import { MAX_IMAGE_SIZE } from '../shared/artwork-rules.js';

const sharp = createRequire(new URL('../package.json', import.meta.url))('sharp');

const api = 'https://art.example';
const png = readFileSync(new URL('./fixtures/artwork.png', import.meta.url));
const jpeg = readFileSync(new URL('./fixtures/artwork.jpg', import.meta.url));

const viewer = (name, extra = {}) => ({
  id: 1,
  name,
  email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
  isAdmin: false,
  suspendedAt: null,
  ...extra,
});
const intern = viewer('Jyoshna');
const admin = viewer('Aditya CH', { id: 2, isAdmin: true });

function environment() {
  const database = new DatabaseSync(':memory:');
  // SQLite runs the SQL locally; adapt only PostgreSQL's identity and cast syntax.
  const schema = readFileSync(new URL('../backend/schema.sql', import.meta.url), 'utf8');
  database.exec(schema.replaceAll('BIGSERIAL PRIMARY KEY', 'INTEGER PRIMARY KEY AUTOINCREMENT'));
  const objects = new Map();
  const databaseClient = {
    async query(sql, params = []) {
      // SQLite already serializes writes to its in-memory connection.
      if (sql.startsWith('LOCK TABLE')) return { rows: [] };
      const statement = database.prepare(sql.replace('$1::bigint', 'CAST($1 AS INTEGER)'));
      const values = Object.fromEntries(
        params.map((value, index) => [
          `$${index + 1}`,
          typeof value === 'boolean' ? Number(value) : value,
        ]),
      );
      return { rows: statement.all(values) };
    },
    async connect() {
      return { query: this.query, release() {} };
    },
  };
  return {
    database,
    objects,
    databaseClient,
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
  description = 'My painting',
  title,
  file = png,
  type = 'image/png',
  extra = {},
} = {}) {
  const form = new FormData();
  if (description !== undefined) form.set('description', description);
  if (title !== undefined) form.set('title', title);
  for (const [key, value] of Object.entries(extra)) form.set(key, value);
  form.set('image', new Blob([file], { type }), 'artwork.png');
  return new Request(`${api}/api/artworks`, { method: 'POST', body: form });
}

const jsonRequest = (path, method, body) =>
  new Request(`${api}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

async function call(request, env, as = null) {
  return createGalleryApi({ ...env, database: env.databaseClient }).fetch(request, as);
}

function localEnv(t) {
  const env = environment();
  t.after(() => env.database.close());
  return env;
}

function addIntern(env, { name, email, isAdmin = false, suspended = null }) {
  env.database
    .prepare(
      'INSERT INTO interns (name, email, is_admin, suspended_at, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(name, email, isAdmin ? 1 : 0, suspended, '2026-11-10');
}

async function uploadOne(env, as = intern) {
  const response = await call(uploadRequest(), env, as);
  assert.equal(response.status, 201);
  return response.json();
}

// --- Uploading -------------------------------------------------------------

test('a signed-in intern uploads, and the artwork is then publicly listed and served', async (t) => {
  const env = localEnv(t);
  const artwork = await uploadOne(env);
  assert.equal(artwork.name, 'Jyoshna');
  assert.equal(artwork.owner, 'Jyoshna');
  assert.equal(artwork.title, '');
  assert.equal(artwork.hidden, false);
  assert.equal(env.objects.size, 1);
  // A hosting proxy can give the server a different origin than the browser uses.
  const list = await call(new Request('https://0.0.0.0:3000/api/artworks'), env);
  assert.deepEqual((await list.json()).artworks, [artwork]);
  assert.match(artwork.image, /^\/images\/[0-9a-f-]{36}\.webp$/);
  const image = await call(new Request(new URL(artwork.image, api)), env);
  assert.match(artwork.image, /\.webp$/);
  assert.equal(image.headers.get('Content-Type'), 'image/webp');
  assert.equal(image.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(image.headers.get('Cache-Control'), 'private, no-store');
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.ok(bytes.length < png.length);
  assert.equal((await sharp(bytes).metadata()).format, 'webp');
});

test('uploading without a session is refused before anything is stored', async (t) => {
  const env = localEnv(t);
  const response = await call(uploadRequest(), env);
  assert.equal(response.status, 401);
  assert.match((await response.json()).error, /Sign in/);
  assert.equal(env.objects.size, 0);
  assert.equal(env.database.prepare('SELECT COUNT(*) AS count FROM artworks').get().count, 0);
});

test('a suspended intern cannot upload', async (t) => {
  const env = localEnv(t);
  const response = await call(
    uploadRequest(),
    env,
    viewer('Jyoshna', { suspendedAt: '2026-11-10' }),
  );
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /suspended/);
  assert.equal(env.objects.size, 0);
});

test('the artist comes from the session, so a forged name field is ignored', async (t) => {
  const env = localEnv(t);
  const response = await call(uploadRequest({ extra: { name: 'Someone Else' } }), env, intern);
  assert.equal(response.status, 201);
  const artwork = await response.json();
  assert.equal(artwork.name, 'Jyoshna');
  assert.equal(artwork.owner, 'Jyoshna');
});

test('every cohort member can upload as themselves', async (t) => {
  const env = localEnv(t);
  for (const name of INTERN_NAMES) {
    const response = await call(uploadRequest(), env, viewer(name));
    assert.equal(response.status, 201, name);
    assert.equal((await response.json()).name, name);
  }
  assert.equal(env.objects.size, INTERN_NAMES.length);
});

test('required and oversized fields are rejected before storage', async (t) => {
  const env = localEnv(t);
  for (const fields of [
    { description: '' },
    { description: '   ' },
    { description: 'x'.repeat(1001) },
    { title: 'x'.repeat(121) },
  ]) {
    assert.equal((await call(uploadRequest(fields), env, intern)).status, 400);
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
    assert.equal((await call(uploadRequest(image), env, intern)).status, 400);
  }
  assert.equal(
    (await call(uploadRequest({ file: new Uint8Array(MAX_IMAGE_SIZE + 1) }), env, intern)).status,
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
    headers: { 'Content-Type': 'multipart/form-data; boundary=test' },
  });
  assert.equal((await call(request, env, intern)).status, 413);
  assert.equal(env.objects.size, 0);
});

test('malformed multipart and unsupported content types return useful errors', async (t) => {
  const env = localEnv(t);
  for (const type of ['application/json', 'multipart/form-data; boundary=missing']) {
    const response = await call(
      new Request(`${api}/api/artworks`, {
        method: 'POST',
        body: '{}',
        headers: { 'Content-Type': type },
      }),
      env,
      intern,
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
  const response = await call(uploadRequest(), env, intern);
  assert.equal(response.status, 500);
  assert.equal(env.objects.size, 0);
  assert.equal(
    (await response.json()).error,
    'The gallery is temporarily unavailable. Please try again.',
  );
});

// --- Listing ---------------------------------------------------------------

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

test('the public list never exposes an email address', async (t) => {
  const env = localEnv(t);
  await uploadOne(env);
  const body = await (await call(new Request(`${api}/api/artworks`), env)).text();
  assert.ok(!body.includes('@'), body);
});

test('missing images and unknown routes return 404', async (t) => {
  const env = localEnv(t);
  for (const path of [
    '/images/not-a-key',
    '/images/00000000-0000-0000-0000-000000000000.png',
    '/missing',
  ]) {
    assert.equal((await call(new Request(`${api}${path}`), env)).status, 404);
  }
});

test('/api/me reports the viewer, including anonymous visitors', async (t) => {
  const env = localEnv(t);
  const anonymous = await (await call(new Request(`${api}/api/me`), env)).json();
  assert.deepEqual(anonymous, { signedIn: false });
  const signedIn = await (await call(new Request(`${api}/api/me`), env, admin)).json();
  assert.equal(signedIn.signedIn, true);
  assert.equal(signedIn.isAdmin, true);
  assert.equal(signedIn.name, 'Aditya CH');
});

// --- Authorization ---------------------------------------------------------

test('every admin route refuses anonymous visitors and plain interns', async (t) => {
  const env = localEnv(t);
  const artwork = await uploadOne(env);
  const routes = [
    ['GET', `/api/admin/interns`, undefined],
    ['POST', `/api/admin/interns`, { name: 'Akshay' }],
    ['PATCH', `/api/admin/interns/1`, { isAdmin: true }],
    ['PATCH', `/api/admin/artworks/${artwork.id}`, { hidden: true }],
    ['DELETE', `/api/admin/artworks/${artwork.id}`, undefined],
  ];
  for (const [method, path, body] of routes) {
    const build = () =>
      body ? jsonRequest(path, method, body) : new Request(`${api}${path}`, { method });
    assert.equal((await call(build(), env)).status, 401, `anonymous ${method} ${path}`);
    assert.equal((await call(build(), env, intern)).status, 403, `intern ${method} ${path}`);
  }
  // Nothing was changed by any of the refused calls.
  assert.equal(env.database.prepare('SELECT COUNT(*) AS count FROM artworks').get().count, 1);
  assert.equal(env.objects.size, 1);
});

test('an unknown admin path is not silently allowed through the gate', async (t) => {
  const env = localEnv(t);
  assert.equal((await call(new Request(`${api}/api/admin/anything`), env, intern)).status, 403);
  assert.equal((await call(new Request(`${api}/api/admin/anything`), env, admin)).status, 404);
});

// --- Admin: moderation -----------------------------------------------------

test('an admin hides and unhides artwork, and hidden work leaves the public list', async (t) => {
  const env = localEnv(t);
  const artwork = await uploadOne(env);
  const hidden = await call(
    jsonRequest(`/api/admin/artworks/${artwork.id}`, 'PATCH', { hidden: true }),
    env,
    admin,
  );
  assert.equal(hidden.status, 200);
  assert.equal((await hidden.json()).artwork.hidden, true);

  const publicList = await (await call(new Request(`${api}/api/artworks`), env)).json();
  assert.deepEqual(publicList.artworks, []);
  const hiddenImage = await call(new Request(new URL(artwork.image, api)), env);
  assert.equal(hiddenImage.status, 404);
  assert.equal(hiddenImage.headers.get('Cache-Control'), 'no-store');
  const organizerImage = await call(new Request(new URL(artwork.image, api)), env, admin);
  assert.equal(organizerImage.status, 200);
  assert.equal(organizerImage.headers.get('Cache-Control'), 'private, no-store');

  const adminList = await (
    await call(new Request(`${api}/api/artworks?include=hidden`), env, admin)
  ).json();
  assert.equal(adminList.artworks.length, 1);
  // A plain intern asking for hidden work still gets only the public list.
  const internList = await (
    await call(new Request(`${api}/api/artworks?include=hidden`), env, intern)
  ).json();
  assert.deepEqual(internList.artworks, []);
  const suspendedAdmin = { ...admin, suspendedAt: '2026-12-03' };
  const suspendedList = await (
    await call(new Request(`${api}/api/artworks?include=hidden`), env, suspendedAdmin)
  ).json();
  assert.deepEqual(suspendedList.artworks, []);

  await call(
    jsonRequest(`/api/admin/artworks/${artwork.id}`, 'PATCH', { hidden: false }),
    env,
    admin,
  );
  const restored = await (await call(new Request(`${api}/api/artworks`), env)).json();
  assert.equal(restored.artworks.length, 1);
  assert.equal((await call(new Request(new URL(artwork.image, api)), env)).status, 200);
});

test('an admin edits the title, description and credited artist', async (t) => {
  const env = localEnv(t);
  const artwork = await uploadOne(env);
  addIntern(env, { name: 'New Artist', email: 'new-artist@example.com' });
  const response = await call(
    jsonRequest(`/api/admin/artworks/${artwork.id}`, 'PATCH', {
      title: 'Sunrise',
      description: 'Reworked description',
      name: '  new artist  ',
    }),
    env,
    admin,
  );
  assert.equal(response.status, 200);
  const updated = (await response.json()).artwork;
  assert.equal(updated.title, 'Sunrise');
  assert.equal(updated.image, artwork.image);
  assert.equal(updated.description, 'Reworked description');
  // Roster spelling is used so albums stay consistent.
  assert.equal(updated.name, 'New Artist');
  // Re-crediting must not transfer ownership.
  assert.equal(updated.owner, 'Jyoshna');
});

test('artwork edits are validated and unknown artwork is a 404', async (t) => {
  const env = localEnv(t);
  const artwork = await uploadOne(env);
  const cases = [
    [{ name: 'Not In Cohort' }, 400],
    [{ description: '' }, 400],
    [{ title: 'x'.repeat(121) }, 400],
    [{}, 400],
  ];
  for (const [body, status] of cases) {
    const response = await call(
      jsonRequest(`/api/admin/artworks/${artwork.id}`, 'PATCH', body),
      env,
      admin,
    );
    assert.equal(response.status, status, JSON.stringify(body));
  }
  const missing = crypto.randomUUID();
  assert.equal(
    (
      await call(
        jsonRequest(`/api/admin/artworks/${missing}`, 'PATCH', { hidden: true }),
        env,
        admin,
      )
    ).status,
    404,
  );
});

test('deleting artwork removes both the row and the stored image', async (t) => {
  const env = localEnv(t);
  const artwork = await uploadOne(env);
  assert.equal(env.objects.size, 1);
  const response = await call(
    new Request(`${api}/api/admin/artworks/${artwork.id}`, { method: 'DELETE' }),
    env,
    admin,
  );
  assert.equal(response.status, 200);
  assert.equal(env.objects.size, 0);
  assert.equal(env.database.prepare('SELECT COUNT(*) AS count FROM artworks').get().count, 0);
  assert.equal((await call(new Request(new URL(artwork.image, api)), env)).status, 404);
});

// --- Admin: interns and roles ---------------------------------------------

test('an admin lists, adds and updates interns', async (t) => {
  const env = localEnv(t);
  addIntern(env, { name: 'Aditya CH', email: 'admin@example.com', isAdmin: true });
  const added = await call(
    jsonRequest('/api/admin/interns', 'POST', {
      name: ' New   Artist ',
      email: 'Artist@Example.com ',
    }),
    env,
    admin,
  );
  assert.equal(added.status, 201);
  const created = (await added.json()).intern;
  assert.equal(created.name, 'New Artist');
  assert.equal(created.email, 'artist@example.com');
  assert.equal(created.isAdmin, false);

  const listed = await (await call(new Request(`${api}/api/admin/interns`), env, admin)).json();
  assert.deepEqual(
    listed.interns.map((person) => person.name),
    ['Aditya CH', 'New Artist'],
  );

  const promoted = await call(
    jsonRequest(`/api/admin/interns/${created.id}`, 'PATCH', { isAdmin: true }),
    env,
    admin,
  );
  assert.equal((await promoted.json()).intern.isAdmin, true);

  const suspended = await call(
    jsonRequest(`/api/admin/interns/${created.id}`, 'PATCH', { suspended: true }),
    env,
    admin,
  );
  assert.ok((await suspended.json()).intern.suspendedAt);
});

test('intern records are validated', async (t) => {
  const env = localEnv(t);
  for (const body of [
    { name: 'X'.repeat(81), email: 'a@b.com' },
    { name: 'New Artist', email: 'a@b.com', isAdmin: 'false' },
    { name: 'New Artist' },
    { name: 'Jyoshna', email: 'not-an-email' },
    { name: '', email: 'a@b.com' },
  ]) {
    assert.equal(
      (await call(jsonRequest('/api/admin/interns', 'POST', body), env, admin)).status,
      400,
      JSON.stringify(body),
    );
  }
  assert.equal(
    (await call(jsonRequest('/api/admin/interns/999', 'PATCH', { isAdmin: true }), env, admin))
      .status,
    404,
  );
});

test('legacy people can still receive a Google email, but email is required for new people', async (t) => {
  const env = localEnv(t);
  addIntern(env, { name: 'Legacy Artist', email: null });
  const legacy = env.database.prepare('SELECT id FROM interns').get();
  const response = await call(
    jsonRequest('/api/admin/interns', 'POST', { name: 'New Artist', email: null }),
    env,
    admin,
  );
  assert.equal(response.status, 400);
  const updated = await call(
    jsonRequest('/api/admin/interns/' + legacy.id, 'PATCH', { email: 'Artist@Example.com' }),
    env,
    admin,
  );
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).intern.email, 'artist@example.com');
});

test('organizers can be added directly, and duplicate names and emails are rejected', async (t) => {
  const env = localEnv(t);
  const post = (body) => call(jsonRequest('/api/admin/interns', 'POST', body), env, admin);
  const original = await post({ name: 'New Organizer', email: 'new@example.com', isAdmin: true });
  assert.equal(original.status, 201);
  assert.equal((await original.json()).intern.isAdmin, true);
  for (const candidate of [
    { name: 'new   organizer', email: 'other@example.com' },
    { name: 'Someone Else', email: 'NEW@example.com' },
  ]) {
    assert.equal((await post(candidate)).status, 409);
  }
  const second = await post({ name: 'New Artist', email: 'artist@example.com' });
  const { intern: person } = await second.json();
  const duplicateEdit = await call(
    jsonRequest('/api/admin/interns/' + person.id, 'PATCH', { email: 'NEW@EXAMPLE.COM' }),
    env,
    admin,
  );
  assert.equal(duplicateEdit.status, 409);
});

test('saving an unchanged legacy credit does not transfer artwork ownership', async (t) => {
  const env = localEnv(t);
  const artwork = await uploadOne(env);
  const response = await call(
    jsonRequest('/api/admin/artworks/' + artwork.id, 'PATCH', {
      title: 'Updated title',
      name: artwork.name,
    }),
    env,
    admin,
  );
  assert.equal(response.status, 200);
  const { artwork: updated } = await response.json();
  assert.equal(updated.name, artwork.name);
  assert.equal(updated.owner, artwork.owner);
});

test('the last remaining admin cannot be demoted or suspended', async (t) => {
  const env = localEnv(t);
  addIntern(env, { name: 'Aditya CH', email: 'admin@example.com', isAdmin: true });
  const onlyAdmin = env.database.prepare('SELECT id FROM interns').get().id;
  for (const body of [
    { isAdmin: false },
    { suspended: true },
    { email: null },
    { email: 'other@example.com' },
  ]) {
    const response = await call(
      jsonRequest(`/api/admin/interns/${onlyAdmin}`, 'PATCH', body),
      env,
      admin,
    );
    assert.equal(response.status, 409, JSON.stringify(body));
    assert.match((await response.json()).error, /another organizer/);
  }
  // With a second admin in place, the first can step down.
  addIntern(env, { name: 'Akshay', email: 'akshay@example.com', isAdmin: true });
  const response = await call(
    jsonRequest(`/api/admin/interns/${onlyAdmin}`, 'PATCH', { isAdmin: false }),
    env,
    admin,
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).intern.isAdmin, false);
});

// --- Images ----------------------------------------------------------------

test('JPEG uploads are optimized and served as WebP', async (t) => {
  const env = localEnv(t);
  const response = await call(uploadRequest({ file: jpeg, type: 'image/jpeg' }), env, intern);
  assert.equal(response.status, 201);
  const artwork = await response.json();
  assert.match(artwork.image, /\.webp$/);
  const image = await call(new Request(new URL(artwork.image, api)), env);
  assert.equal(image.headers.get('Content-Type'), 'image/webp');
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.ok(bytes.length < jpeg.length);
  assert.equal((await sharp(bytes).metadata()).format, 'webp');
});

test('unreadable images with valid signatures do not create stored objects or rows', async (t) => {
  const env = localEnv(t);
  const corrupted = Buffer.from(png);
  corrupted.fill(0, 33);
  const response = await call(uploadRequest({ file: corrupted }), env, intern);
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /could not be processed/);
  assert.equal(env.objects.size, 0);
  assert.equal(env.database.prepare('SELECT COUNT(*) AS count FROM artworks').get().count, 0);
});

test('small original PNGs and previously uploaded JPEGs still serve correctly', async (t) => {
  const env = localEnv(t);
  const original = readFileSync(new URL('./fixtures/transparent.png', import.meta.url));
  const response = await call(uploadRequest({ file: original }), env, intern);
  const artwork = await response.json();
  assert.match(artwork.image, /\.png$/);
  const image = await call(new Request(new URL(artwork.image, api)), env);
  assert.equal(image.headers.get('Content-Type'), 'image/png');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), original);
  const oldKey = `${crypto.randomUUID()}.jpg`;
  await env.storage.put(oldKey, jpeg, 'image/jpeg');
  env.database
    .prepare(
      'INSERT INTO artworks (id, name, description, image_key, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(crypto.randomUUID(), 'Example Artist', 'Previously published', oldKey, '2026-11-10');
  const oldImage = await call(new Request(`${api}/images/${oldKey}`), env);
  assert.equal(oldImage.headers.get('Content-Type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await oldImage.arrayBuffer()), jpeg);
});

test('GIF uploads store one animated image and serve it with the correct type', async (t) => {
  const env = localEnv(t);
  const file = readFileSync(new URL('./fixtures/animated.gif', import.meta.url));
  const response = await call(uploadRequest({ file, type: 'image/gif' }), env, intern);
  assert.equal(response.status, 201);
  const artwork = await response.json();
  assert.match(artwork.image, /\.webp$/);
  assert.equal(env.objects.size, 1);
  const image = await call(new Request(new URL(artwork.image, api)), env);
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
  const response = await call(uploadRequest({ file, type: 'image/gif' }), env, intern);
  assert.equal(response.status, 201);
  const artwork = await response.json();
  assert.match(artwork.image, /\.gif$/);
  const image = await call(new Request(new URL(artwork.image, api)), env);
  assert.equal(image.headers.get('Content-Type'), 'image/gif');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), file);
});

test('fake, truncated, and MIME-mismatched GIFs are rejected without storing images', async (t) => {
  const env = localEnv(t);
  const gif = readFileSync(new URL('./fixtures/animated.gif', import.meta.url));
  const fake = Buffer.from('GIF89a invalid image;');
  for (const file of [png, fake, gif.subarray(0, gif.length - 10)]) {
    assert.equal((await call(uploadRequest({ file, type: 'image/gif' }), env, intern)).status, 400);
  }
  assert.equal(
    (await call(uploadRequest({ file: gif, type: 'image/png' }), env, intern)).status,
    400,
  );
  assert.equal(env.objects.size, 0);
});
