import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSubmission, isApprovedArtwork } from '../scripts/submission.mjs';
import { groupByArtist } from '../src/artworks.js';

export const attachmentUrl =
  'https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc';
export function submissionBody({
  name = 'An Intern',
  title = '_No response_',
  description = 'A tiny artwork',
  image = `![Art](${attachmentUrl})`,
} = {}) {
  return `### Your name\n\n${name}\n\n### Artwork title\n\n${title}\n\n### Description\n\n${description}\n\n### Artwork image\n\n${image}`;
}

test('parses the GitHub form and normalizes missing titles and whitespace', () => {
  const artwork = parseSubmission({ body: submissionBody({ name: ' An   Intern ' }) });
  assert.equal(artwork.name, 'An Intern');
  assert.equal(artwork.title, 'Untitled artwork');
  assert.equal(artwork.attachmentUrl, attachmentUrl);
});

test('rejects missing fields, oversized fields, unexpected URLs, and multiple attachments', () => {
  for (const fields of [
    { name: '' },
    { description: '' },
    { title: 'x'.repeat(121) },
    { image: 'https://example.com/image.png' },
    { image: `${attachmentUrl}\n${attachmentUrl}` },
  ]) {
    assert.throws(() => parseSubmission({ body: submissionBody(fields) }));
  }
  assert.throws(() =>
    parseSubmission({
      body: submissionBody({ description: 'A picture\n### Your name\nOther name' }),
    }),
  );
});

test('only issues with both required labels qualify for publication', () => {
  assert.equal(
    isApprovedArtwork({ labels: [{ name: 'artwork' }, { name: 'publish-artwork' }] }),
    true,
  );
  assert.equal(isApprovedArtwork({ labels: ['artwork'] }), false);
  assert.equal(
    isApprovedArtwork({ labels: ['artwork', 'publish-artwork'], pull_request: {} }),
    false,
  );
});

test('albums safely group artist names without depending on case', () => {
  const albums = groupByArtist([
    { name: 'An Intern' },
    { name: 'an intern' },
    { name: '__proto__' },
    { name: 'constructor' },
  ]);
  assert.equal(albums.length, 3);
  assert.equal(albums[0].items.length, 2);
});
