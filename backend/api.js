import { optimizeImage } from './optimize-image.js';
import {
  RequestError,
  readFields,
  readImage,
  readForm,
  readJson,
  textField,
  emailField,
} from './validation.js';

const PAGE_SIZE = 100;
const MAX_CURSOR = '9223372036854775807';
const json = (body, status = 200) => Response.json(body, { status });
const now = () => new Date().toISOString();

// `viewer` is resolved at the edge from the signed-in session and handed in per
// request, so every rule below is reachable from tests without NextAuth.
function requireViewer(viewer) {
  if (!viewer) throw new RequestError('Sign in with Google to upload artwork.', 401);
  if (viewer.suspendedAt) throw new RequestError('Your gallery access has been suspended.', 403);
  return viewer;
}

function requireAdmin(viewer) {
  if (!requireViewer(viewer).isAdmin)
    throw new RequestError('Only organizers can manage the gallery.', 403);
  return viewer;
}

const canModerate = (viewer) => Boolean(viewer?.isAdmin && !viewer.suspendedAt);

// Resolve image links in the browser, not against the server's bind address.
function imagePath(key) {
  return `/images/${key}`;
}

function artworkFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    description: row.description,
    image: imagePath(row.image_key),
    createdAt: row.created_at,
    owner: row.owner_name || null,
    hidden: Boolean(row.hidden_at),
  };
}

function internFromRow(row) {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email || null,
    isAdmin: Boolean(row.is_admin),
    suspendedAt: row.suspended_at || null,
  };
}

async function listArtworks(url, env, viewer) {
  const cursor = url.searchParams.get('cursor') || MAX_CURSOR;
  if (
    !/^[1-9]\d{0,18}$/.test(cursor) ||
    (cursor.length === MAX_CURSOR.length && cursor > MAX_CURSOR)
  )
    throw new RequestError('Invalid gallery page.');
  // Hidden artwork is visible only to an admin who asks for it explicitly.
  const includeHidden = url.searchParams.get('include') === 'hidden' && canModerate(viewer);
  const { rows: results } = await env.database.query(
    `SELECT * FROM artworks WHERE sequence < $1::bigint${
      includeHidden ? '' : ' AND hidden_at IS NULL'
    } ORDER BY sequence DESC LIMIT $2`,
    [cursor, PAGE_SIZE + 1],
  );
  const rows = results.slice(0, PAGE_SIZE);
  return json({
    artworks: rows.map(artworkFromRow),
    nextCursor: results.length > PAGE_SIZE ? String(rows.at(-1).sequence) : null,
  });
}

async function saveArtwork(request, env, viewer) {
  const intern = requireViewer(viewer);
  const form = await readForm(request);
  const fields = readFields(form);
  const image = await optimizeImage(await readImage(form));
  const id = crypto.randomUUID();
  const key = `${id}.${image.extension}`;
  const createdAt = now();
  await env.storage.put(key, image.bytes, image.type);
  try {
    await env.database.query(
      'INSERT INTO artworks (id, name, title, description, image_key, created_at, owner_name) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [id, intern.name, fields.title, fields.description, key, createdAt, intern.name],
    );
  } catch (error) {
    await env.storage.delete(key);
    throw error;
  }
  return json(
    {
      id,
      name: intern.name,
      title: fields.title,
      description: fields.description,
      image: imagePath(key),
      createdAt,
      owner: intern.name,
      hidden: false,
    },
    201,
  );
}

async function serveImage(url, env, viewer) {
  const key = url.pathname.slice('/images/'.length);
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(key))
    return json({ error: 'Image not found.' }, 404);
  const { rows } = await env.database.query('SELECT hidden_at FROM artworks WHERE image_key = $1', [
    key,
  ]);
  if (!rows.length || (rows[0].hidden_at && !canModerate(viewer)))
    return json({ error: 'Image not found.' }, 404);
  const image = await env.storage.get(key);
  if (!image) return json({ error: 'Image not found.' }, 404);
  const headers = new Headers();
  headers.set('Content-Type', image.headers.get('Content-Type'));
  if (image.headers.has('ETag')) headers.set('ETag', image.headers.get('ETag'));
  // Re-check visibility on each load; browser/shared caches cannot honor a later hide.
  headers.set('Cache-Control', 'private, no-store');
  return new Response(image.body, { headers });
}

function describeViewer(viewer) {
  if (!viewer) return json({ signedIn: false });
  return json({
    signedIn: true,
    name: viewer.name,
    email: viewer.email,
    isAdmin: Boolean(viewer.isAdmin),
    suspended: Boolean(viewer.suspendedAt),
  });
}

// --- Admin: artwork moderation --------------------------------------------

async function findArtwork(env, id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new RequestError('Unknown artwork.', 404);
  const { rows } = await env.database.query('SELECT * FROM artworks WHERE id = $1', [id]);
  if (!rows.length) throw new RequestError('Unknown artwork.', 404);
  return rows[0];
}

async function editArtwork(request, env, id) {
  const row = await findArtwork(env, id);
  const body = await readJson(request);
  const updates = [];
  const values = [];
  const set = (column, value) => {
    values.push(value);
    updates.push(`${column} = $${values.length}`);
  };
  if (body.hidden !== undefined) set('hidden_at', body.hidden ? now() : null);
  if (body.title !== undefined) set('title', textField(body.title, 'title'));
  if (body.description !== undefined)
    set('description', textField(body.description, 'description', true));
  if (body.name !== undefined) {
    const requested = textField(body.name, 'name', true);
    if (requested !== row.name) {
      const { rows } = await env.database.query(
        'SELECT name FROM interns WHERE LOWER(name) = LOWER($1) ORDER BY name LIMIT 2',
        [requested],
      );
      const match = rows.find(({ name }) => name === requested) || (rows.length === 1 && rows[0]);
      if (!match) throw new RequestError('Choose a credited artist from the roster.');
      set('name', match.name);
    } else {
      // A previously credited artist need not still be on the roster.
      set('name', row.name);
    }
  }
  if (!updates.length) throw new RequestError('Nothing to change.');
  values.push(row.id);
  const { rows } = await env.database.query(
    `UPDATE artworks SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING *`,
    values,
  );
  return json({ artwork: artworkFromRow(rows[0]) });
}

async function deleteArtwork(env, id) {
  const row = await findArtwork(env, id);
  // Remove the row first: a surviving row with a missing image breaks the
  // gallery, while an orphaned object only wastes storage.
  await env.database.query('DELETE FROM artworks WHERE id = $1', [row.id]);
  await env.storage.delete(row.image_key);
  return json({ deleted: row.id });
}

// --- Admin: interns and roles ---------------------------------------------

async function listInterns(env) {
  const { rows } = await env.database.query('SELECT * FROM interns ORDER BY name');
  return json({ interns: rows.map(internFromRow) });
}

// Serialize roster writes so two organizers cannot both remove the other's
// access after each reading the same count of active organizers.
async function writeRoster(database, run) {
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE interns IN SHARE ROW EXCLUSIVE MODE');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505')
      throw new RequestError('That name or Google account email is already on the roster.', 409);
    throw error;
  } finally {
    client.release();
  }
}

function roleFlag(value, message) {
  if (typeof value !== 'boolean') throw new RequestError(message);
  return value;
}

async function addIntern(request, env) {
  const body = await readJson(request);
  const name = textField(body.name, 'name', true).replace(/\s+/g, ' ');
  const email = emailField(body.email ?? null);
  if (!email) throw new RequestError('A Google account email is required.');
  const isAdmin = body.isAdmin === undefined ? false : roleFlag(body.isAdmin, 'Invalid role.');
  const person = await writeRoster(env.database, async (client) => {
    const { rows: matches } = await client.query(
      'SELECT id FROM interns WHERE LOWER(name) = LOWER($1) OR LOWER(email) = $2',
      [name, email],
    );
    if (matches.length)
      throw new RequestError('That name or Google account email is already on the roster.', 409);
    const { rows } = await client.query(
      'INSERT INTO interns (name, email, is_admin, created_at) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, email, isAdmin, now()],
    );
    return internFromRow(rows[0]);
  });
  return json({ intern: person }, 201);
}

async function editIntern(request, env, id) {
  if (!/^[1-9]\d{0,18}$/.test(id) || (id.length === MAX_CURSOR.length && id > MAX_CURSOR))
    throw new RequestError('Unknown person.', 404);
  const body = await readJson(request);
  const updates = [];
  const values = [];
  const set = (column, value) => {
    values.push(value);
    updates.push(column + ' = $' + values.length);
  };
  const email = body.email === undefined ? undefined : emailField(body.email);
  if (email !== undefined) set('email', email);
  if (body.isAdmin !== undefined) set('is_admin', roleFlag(body.isAdmin, 'Invalid role.'));
  if (body.suspended !== undefined)
    set('suspended_at', roleFlag(body.suspended, 'Invalid access status.') ? now() : null);
  if (!updates.length) throw new RequestError('Nothing to change.');

  const person = await writeRoster(env.database, async (client) => {
    const { rows: found } = await client.query('SELECT * FROM interns WHERE id = $1', [id]);
    if (!found.length) throw new RequestError('Unknown person.', 404);
    const current = found[0];
    if (email && email !== current.email) {
      const { rows } = await client.query(
        'SELECT id FROM interns WHERE LOWER(email) = $1 AND id <> $2',
        [email, id],
      );
      if (rows.length)
        throw new RequestError('That Google account email is already on the roster.', 409);
    }

    const nextAdmin = body.isAdmin ?? Boolean(current.is_admin);
    const nextEmail = email === undefined ? current.email : email;
    const nextSuspended = body.suspended ?? Boolean(current.suspended_at);
    const wasActiveAdmin = current.is_admin && current.email && !current.suspended_at;
    // Don't allow the last working organizer login to be removed or swapped.
    if (wasActiveAdmin && (!nextAdmin || nextSuspended || nextEmail !== current.email)) {
      const { rows } = await client.query(
        'SELECT COUNT(*) AS count FROM interns WHERE is_admin = true AND email IS NOT NULL AND suspended_at IS NULL AND id <> $1',
        [id],
      );
      if (Number(rows[0].count) === 0)
        throw new RequestError(
          'Add another organizer before changing the last organizer’s access.',
          409,
        );
    }
    if (nextAdmin && !nextEmail)
      throw new RequestError('An organizer needs a Google account email.');
    values.push(id);
    const { rows } = await client.query(
      'UPDATE interns SET ' + updates.join(', ') + ' WHERE id = $' + values.length + ' RETURNING *',
      values,
    );
    return internFromRow(rows[0]);
  });
  return json({ intern: person });
}

// --- Routing ---------------------------------------------------------------

const ADMIN_ARTWORK = /^\/api\/admin\/artworks\/([^/]+)$/;
const ADMIN_INTERN = /^\/api\/admin\/interns\/([^/]+)$/;

async function route(request, env, viewer) {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method;

  // Deny by default: everything under /api/admin/ is gated here, once, rather
  // than by a repeated check inside each handler.
  if (pathname.startsWith('/api/admin/')) requireAdmin(viewer);

  if (pathname === '/api/artworks') {
    if (method === 'GET') return listArtworks(url, env, viewer);
    if (method === 'POST') return saveArtwork(request, env, viewer);
    return json({ error: 'Method not allowed.' }, 405);
  }
  if (pathname === '/api/me' && method === 'GET') return describeViewer(viewer);
  if (pathname === '/api/admin/interns') {
    if (method === 'GET') return listInterns(env);
    if (method === 'POST') return addIntern(request, env);
    return json({ error: 'Method not allowed.' }, 405);
  }
  const artwork = pathname.match(ADMIN_ARTWORK);
  if (artwork) {
    if (method === 'PATCH') return editArtwork(request, env, artwork[1]);
    if (method === 'DELETE') return deleteArtwork(env, artwork[1]);
    return json({ error: 'Method not allowed.' }, 405);
  }
  const intern = pathname.match(ADMIN_INTERN);
  if (intern) {
    if (method === 'PATCH') return editIntern(request, env, intern[1]);
    return json({ error: 'Method not allowed.' }, 405);
  }
  if (pathname.startsWith('/images/') && method === 'GET') return serveImage(url, env, viewer);
  return json({ error: 'Not found.' }, 404);
}

export function createGalleryApi(env) {
  return {
    async fetch(request, viewer = null) {
      let response;
      try {
        response = await route(request, env, viewer);
      } catch (error) {
        if (!(error instanceof RequestError)) console.error('Artwork request failed:', error);
        response = json(
          {
            error:
              error instanceof RequestError
                ? error.message
                : 'The gallery is temporarily unavailable. Please try again.',
          },
          error.status || 500,
        );
      }
      response.headers.set('X-Content-Type-Options', 'nosniff');
      if (!response.headers.has('Cache-Control')) response.headers.set('Cache-Control', 'no-store');
      return response;
    },
  };
}
