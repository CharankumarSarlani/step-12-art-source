import assert from 'node:assert/strict';
import test from 'node:test';
import { galleryUrl, readGalleryLocation } from '../src/hooks/useGalleryNavigation.js';

const base = 'https://charankumarsarlani.github.io/step-12-art/';

test('a shared album URL restores the intern selection after refresh', () => {
  const location = { activeTab: 'albums', selectedArtist: 'Charan Kumar' };
  const url = galleryUrl(base, location);
  assert.equal(url.pathname, '/step-12-art/');
  assert.equal(url.searchParams.get('intern'), 'Charan Kumar');
  assert.deepEqual(readGalleryLocation(url.href), location);
});

test('intern names with Unicode and URL punctuation round trip safely', () => {
  const location = { activeTab: 'albums', selectedArtist: 'अनु & Ravi / #1' };
  const url = galleryUrl(base, location);
  assert.deepEqual(readGalleryLocation(url.href), location);
  assert.equal(url.hash, '');
});

test('switching views clears the intern while retaining unrelated URL parameters', () => {
  const current = `${base}?view=albums&intern=Charan&source=shared#gallery`;
  const latest = galleryUrl(current, { activeTab: 'latest', selectedArtist: null });
  assert.equal(latest.searchParams.has('intern'), false);
  assert.equal(latest.searchParams.has('view'), false);
  assert.equal(latest.searchParams.get('source'), 'shared');
  assert.equal(latest.hash, '#gallery');
  assert.deepEqual(readGalleryLocation(latest.href), { activeTab: 'latest', selectedArtist: null });
  const albums = galleryUrl(current, { activeTab: 'albums', selectedArtist: null });
  assert.deepEqual(readGalleryLocation(albums.href), { activeTab: 'albums', selectedArtist: null });
});

test('an intern parameter opens albums even without a view parameter', () => {
  assert.deepEqual(readGalleryLocation(`${base}?intern=Charan`), {
    activeTab: 'albums',
    selectedArtist: 'Charan',
  });
});

test('empty and unknown view parameters default to the latest gallery', () => {
  assert.deepEqual(readGalleryLocation(`${base}?view=unknown&intern=%20`), {
    activeTab: 'latest',
    selectedArtist: null,
  });
});
