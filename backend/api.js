import { optimizeImage } from './optimize-image.js';
import { RequestError, readFields, readImage, readForm } from './validation.js';

const PAGE_SIZE = 100;
const json = (body, status = 200) => Response.json(body, { status });

function artworkFromRow(row, origin) {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    description: row.description,
    image: `${origin}/images/${row.image_key}`,
    createdAt: row.created_at,
  };
}

async function listArtworks(url, env) {
  const cursor = url.searchParams.get('cursor') || '9223372036854775807';
  if (!/^\d{1,19}$/.test(cursor)) throw new RequestError('Invalid gallery page.');
  const { rows: results } = await env.database.query(
    'SELECT * FROM artworks WHERE sequence < $1::bigint ORDER BY sequence DESC LIMIT $2',
    [cursor, PAGE_SIZE + 1],
  );
  const rows = results.slice(0, PAGE_SIZE);
  return json({
    artworks: rows.map((row) => artworkFromRow(row, url.origin)),
    nextCursor: results.length > PAGE_SIZE ? String(rows.at(-1).sequence) : null,
  });
}

async function saveArtwork(request, url, env) {
  if (!env.UPLOAD_CODE) throw new RequestError('Uploads are not configured yet.', 503);
  if (request.headers.get('X-Upload-Code') !== env.UPLOAD_CODE)
    throw new RequestError('The upload code is incorrect. Please ask your organizer.', 403);
  const form = await readForm(request);
  const fields = readFields(form);
  const image = await optimizeImage(await readImage(form));
  const id = crypto.randomUUID();
  const key = `${id}.${image.extension}`;
  const createdAt = new Date().toISOString();
  await env.storage.put(key, image.bytes, image.type);
  try {
    await env.database.query(
      'INSERT INTO artworks (id, name, title, description, image_key, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [id, fields.name, fields.title, fields.description, key, createdAt],
    );
  } catch (error) {
    await env.storage.delete(key);
    throw error;
  }
  return json({ id, ...fields, image: `${url.origin}/images/${key}`, createdAt }, 201);
}

async function serveImage(url, env) {
  const key = url.pathname.slice('/images/'.length);
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(key))
    return json({ error: 'Image not found.' }, 404);
  const image = await env.storage.get(key);
  if (!image) return json({ error: 'Image not found.' }, 404);
  const headers = new Headers();
  headers.set('Content-Type', image.headers.get('Content-Type'));
  if (image.headers.has('ETag')) headers.set('ETag', image.headers.get('ETag'));
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  return new Response(image.body, { headers });
}

async function route(request, env) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (url.pathname === '/api/artworks') {
    if (request.method === 'GET') return listArtworks(url, env);
    if (request.method === 'POST') return saveArtwork(request, url, env);
    return json({ error: 'Method not allowed.' }, 405);
  }
  if (url.pathname.startsWith('/images/') && request.method === 'GET') return serveImage(url, env);
  return json({ error: 'Not found.' }, 404);
}

export function createGalleryApi(env) {
  return {
    async fetch(request) {
      const origin = request.headers.get('Origin');
      const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((value) => value.trim());
      let response;
      if (origin && !allowed.includes(origin)) {
        response = json({ error: 'This website is not allowed to access the gallery.' }, 403);
      } else {
        try {
          response = await route(request, env);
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
      }
      response.headers.set('X-Content-Type-Options', 'nosniff');
      if (request.method !== 'GET' || !request.url.includes('/images/'))
        response.headers.set('Cache-Control', 'no-store');
      if (origin && allowed.includes(origin)) {
        response.headers.set('Access-Control-Allow-Origin', origin);
        response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        response.headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Upload-Code');
        response.headers.set('Vary', 'Origin');
      }
      return response;
    },
  };
}
