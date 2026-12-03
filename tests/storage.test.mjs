import assert from 'node:assert/strict';
import test from 'node:test';
import { createStorage, storageRegion } from '../backend/storage.js';

const endpoint = 'https://br-example.storage.c-1.us-east-2.aws.neon.tech';

test('storage uses path-style signed requests and preserves uploaded bytes and MIME type', async () => {
  const calls = [];
  const responses = [
    new Response(null, { status: 200 }),
    new Response('image'),
    new Response(null, { status: 204 }),
  ];
  const storage = createStorage(
    {
      async fetch(url, options) {
        calls.push({ url, options });
        return responses.shift();
      },
    },
    `${endpoint}/`,
  );
  const bytes = new Uint8Array([1, 2, 3]);
  await storage.put('image.png', bytes, 'image/png');
  assert.equal(calls[0].url, `${endpoint}/artworks/image.png`);
  assert.equal(calls[0].options.method, 'PUT');
  assert.equal(calls[0].options.body, bytes);
  assert.equal(calls[0].options.headers['Content-Type'], 'image/png');
  assert.equal(calls[0].options.headers['Content-Length'], '3');
  assert.ok(calls[0].options.signal instanceof AbortSignal);
  assert.equal(await (await storage.get('image.png')).text(), 'image');
  await storage.delete('image.png');
  assert.deepEqual(
    calls.map(({ options }) => options.method),
    ['PUT', 'GET', 'DELETE'],
  );
});

test('storage distinguishes missing images from provider failures', async () => {
  const storage = createStorage(
    {
      async fetch() {
        return new Response(null, { status: 404 });
      },
    },
    endpoint,
  );
  assert.equal(await storage.get('missing.png'), null);
  await storage.delete('missing.png');
  await assert.rejects(storage.put('image.png', new Uint8Array(), 'image/png'), /upload failed/);
  const unavailable = createStorage(
    {
      async fetch() {
        return new Response(null, { status: 503 });
      },
    },
    endpoint,
  );
  await assert.rejects(unavailable.get('image.png'), /download failed/);
  await assert.rejects(unavailable.delete('image.png'), /cleanup failed/);
});

test('storage extracts the AWS signing region from normal and cell-based values', () => {
  assert.equal(
    storageRegion({ AWS_REGION: 'us-east-2', AWS_ENDPOINT_URL_S3: endpoint }),
    'us-east-2',
  );
  assert.equal(
    storageRegion({ AWS_REGION: 'c-3.us-east-2.aws.neon.tech', AWS_ENDPOINT_URL_S3: endpoint }),
    'us-east-2',
  );
  assert.equal(
    storageRegion({
      AWS_ENDPOINT_URL_S3: 'https://example.storage.c-1.ap-southeast-1.aws.neon.tech',
    }),
    'ap-southeast-1',
  );
  assert.throws(
    () => storageRegion({ AWS_ENDPOINT_URL_S3: 'https://invalid.example' }),
    /region is missing/,
  );
});
