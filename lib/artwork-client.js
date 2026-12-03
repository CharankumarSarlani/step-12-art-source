// Browser-side calls to the gallery API. Same origin now, so these are plain
// relative paths and the session cookie travels automatically.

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

const sendJson = (url, method, body) =>
  requestJson(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

async function fetchUploadedArtworks(includeHidden) {
  const artworks = [];
  let cursor = '';
  do {
    const query = new URLSearchParams(cursor ? { cursor } : {});
    if (includeHidden) query.set('include', 'hidden');
    const page = await requestJson(`/api/artworks?${query}`, { cache: 'no-store' });
    artworks.push(...page.artworks);
    cursor = page.nextCursor || '';
  } while (cursor);
  return artworks;
}

export async function fetchArtworks({ includeHidden = false } = {}) {
  // Artwork committed with the site, kept visible alongside uploads.
  const response = await fetch('/artworks.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('The gallery could not be loaded. Please try again.');
  const existing = (await response.json()).map((artwork) => ({
    ...artwork,
    image: `/${artwork.image}`,
  }));
  return [...(await fetchUploadedArtworks(includeHidden)), ...existing];
}

// Moderation works only on artwork stored in the database, so this skips the
// static entries that fetchArtworks merges in.
export const fetchModeratableArtworks = () => fetchUploadedArtworks(true);

export const uploadArtwork = (form) => requestJson('/api/artworks', { method: 'POST', body: form });

export const fetchViewer = () => requestJson('/api/me', { cache: 'no-store' });

// --- Admin ----------------------------------------------------------------

export const fetchInterns = () => requestJson('/api/admin/interns', { cache: 'no-store' });

export const addIntern = (intern) => sendJson('/api/admin/interns', 'POST', intern);

export const updateIntern = (id, changes) =>
  sendJson(`/api/admin/interns/${id}`, 'PATCH', changes);

export const updateArtwork = (id, changes) =>
  sendJson(`/api/admin/artworks/${id}`, 'PATCH', changes);

export const deleteArtwork = (id) =>
  requestJson(`/api/admin/artworks/${id}`, { method: 'DELETE' });
