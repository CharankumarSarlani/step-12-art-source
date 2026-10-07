import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createRequire } from 'node:module';
import { optimizeImage } from '../backend/optimize-image.js';

const sharp = createRequire(new URL('../backend/package.json', import.meta.url))('sharp');

const pngImage = (bytes) => ({ bytes, type: 'image/png', extension: 'png' });

function canvas(width, height, background) {
  return sharp({ create: { width, height, channels: 4, background } });
}

test('large paintings resize proportionally without cropping and use less storage', async () => {
  const original = await canvas(3000, 1500, '#915bb8').png({ compressionLevel: 0 }).toBuffer();
  const result = await optimizeImage(pngImage(original));
  const metadata = await sharp(result.bytes).metadata();
  assert.equal(result.type, 'image/webp');
  assert.equal(result.extension, 'webp');
  assert.deepEqual([metadata.width, metadata.height], [2048, 1024]);
  assert.ok(result.bytes.length < original.length);
});

test('small digital artwork is not enlarged and transparency is retained', async () => {
  const original = await canvas(120, 80, { r: 100, g: 50, b: 200, alpha: 0.5 })
    .png({ compressionLevel: 0 })
    .toBuffer();
  const result = await optimizeImage(pngImage(original));
  const metadata = await sharp(result.bytes).metadata();
  assert.deepEqual([metadata.width, metadata.height], [120, 80]);
  assert.equal(metadata.hasAlpha, true);
  const { data, info } = await sharp(result.bytes).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.channels, 4);
  assert.ok(data[3] >= 127 && data[3] <= 128);
});

test('photo orientation is corrected before encoding', async () => {
  const bytes = await canvas(120, 80, '#915bb8').jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const result = await optimizeImage({ bytes, type: 'image/jpeg', extension: 'jpg' });
  const metadata = await sharp(result.bytes).metadata();
  assert.deepEqual([metadata.width, metadata.height], [80, 120]);
  assert.equal(metadata.orientation, undefined);
});

test('the original is retained when encoding would increase its size', async () => {
  const bytes = readFileSync(new URL('./fixtures/transparent.png', import.meta.url));
  const original = pngImage(bytes);
  assert.equal(await optimizeImage(original), original);
});

test('corrupt images and excessive pixel dimensions fail before storage', async () => {
  await assert.rejects(
    optimizeImage(pngImage(Buffer.from('not an image'))),
    /could not be processed/,
  );
  const oversized = readFileSync(new URL('./fixtures/artwork.png', import.meta.url));
  oversized.writeUInt32BE(50_000, 16);
  oversized.writeUInt32BE(50_000, 20);
  await assert.rejects(optimizeImage(pngImage(oversized)), /could not be processed/);
});
