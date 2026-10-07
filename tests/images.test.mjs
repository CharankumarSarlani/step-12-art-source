import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { downloadAttachment, processImage } from '../scripts/images.mjs';
import { MAX_IMAGE_SIZE } from '../shared/artwork-rules.js';

const attachmentUrl =
  'https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc';

export function makePng() {
  return sharp({ create: { width: 2, height: 2, channels: 3, background: '#cc6633' } })
    .png()
    .toBuffer();
}

test('decodes real PNG and JPEG images and rejects non-images', async () => {
  const png = await makePng();
  const processed = await processImage(png);
  assert.equal(processed.extension, 'png');
  assert.equal((await sharp(processed.bytes).metadata()).width, 2);
  const jpeg = await sharp(png).jpeg().toBuffer();
  assert.equal((await processImage(jpeg)).extension, 'jpg');
  await assert.rejects(processImage(Buffer.from('not an image')));
  await assert.rejects(processImage(Buffer.alloc(MAX_IMAGE_SIZE + 1)));
  const gif = await sharp(png).gif().toBuffer();
  await assert.rejects(processImage(gif), /JPEG and PNG/);
});

test('downloads public GitHub attachments without passing an authentication token', async () => {
  const png = await makePng();
  let requestOptions;
  const bytes = await downloadAttachment(attachmentUrl, async (_url, options) => {
    requestOptions = options;
    return new Response(png);
  });
  assert.deepEqual(bytes, png);
  assert.equal(requestOptions.headers, undefined);
});

test('rejects arbitrary URLs, unsafe redirects, and oversized streaming downloads', async () => {
  await assert.rejects(downloadAttachment('https://example.com/art.png'), /GitHub/);
  await assert.rejects(
    downloadAttachment(
      attachmentUrl,
      async () =>
        new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/private' } }),
    ),
    /GitHub/,
  );
  await assert.rejects(
    downloadAttachment(attachmentUrl, async () => new Response(Buffer.alloc(MAX_IMAGE_SIZE + 1))),
    /5 MB/,
  );
});
