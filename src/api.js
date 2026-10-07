import { apiUrl } from './config.js';

async function requestJson(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('Could not connect to the gallery. Check your connection and try again.');
  }
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error('The gallery returned an unexpected response. Please try again.');
  }
  if (!response.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
  return body;
}

async function fetchUploadedArtworks() {
  const artworks = [];
  let cursor = '';
  do {
    const page = await requestJson(`${apiUrl}/api/artworks?cursor=${cursor}`, {
      cache: 'no-store',
    });
    artworks.push(...page.artworks);
    cursor = page.nextCursor || '';
  } while (cursor);
  return artworks;
}

export async function fetchArtworks() {
  const basePath = import.meta.env.BASE_URL;
  const response = await fetch(`${basePath}artworks.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('The gallery could not be loaded. Please try again.');
  const existing = (await response.json()).map((artwork) => ({
    ...artwork,
    image: `${basePath}${artwork.image}`,
  }));
  const uploaded = apiUrl ? await fetchUploadedArtworks() : [];
  return [...uploaded, ...existing];
}

export async function uploadArtwork(form, code) {
  if (!apiUrl) throw new Error('Uploads are not configured yet. Please contact the organizer.');
  return requestJson(`${apiUrl}/api/artworks`, {
    method: 'POST',
    headers: { 'X-Upload-Code': code },
    body: form,
  });
}
