import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchArtworks } from '../lib/artwork-client.js';

const old = { id: 'archive', image: 'art/archive.png' };
const live = { id: 'live', image: '/images/live.png' };

test('the archive remains available when the upload service is unavailable', async () => {
  const result = await fetchArtworks({
    fetcher: async (url) =>
      url === '/artworks.json' ? Response.json([old]) : Response.json({}, { status: 503 }),
  });
  assert.deepEqual(result.artworks, [{ ...old, image: '/art/archive.png' }]);
  assert.match(result.error, /Recent uploads/);
});

test('the live gallery remains available when the archive is unavailable', async () => {
  const result = await fetchArtworks({
    fetcher: async (url) =>
      url === '/artworks.json'
        ? new Response(null, { status: 404 })
        : Response.json({ artworks: [live] }),
  });
  assert.deepEqual(result.artworks, [live]);
  assert.match(result.error, /Archived artwork/);
});

test('already loaded pages are deduplicated if the page token stops advancing', async () => {
  let pages = 0;
  const result = await fetchArtworks({
    fetcher: async (url) => {
      if (url === '/artworks.json') return Response.json([]);
      pages++;
      return Response.json({ artworks: [live], nextCursor: 'repeat' });
    },
  });
  assert.equal(pages, 2);
  assert.deepEqual(result.artworks, [live]);
  assert.match(result.error, /Recent uploads/);
});
