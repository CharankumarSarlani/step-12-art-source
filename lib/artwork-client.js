// Browser-side calls to the gallery API. Same origin now, so these are plain
// relative paths and the session cookie travels automatically.

const REQUEST_TIMEOUT = 15000;
const MAX_PAGES = 200;

async function requestJson(url, options, fetcher = fetch) {
  let response;
  try {
    const deadline = AbortSignal.timeout(REQUEST_TIMEOUT);
    response = await fetcher(url, {
      ...options,
      signal: options?.signal ? AbortSignal.any([options.signal, deadline]) : deadline,
    });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    if (error.name === 'TimeoutError') throw new Error('The gallery took too long to respond.');
    throw new Error('Could not connect to the gallery. Check your connection and try again.');
  }
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error('The gallery returned an unexpected response. Please try again.');
  }
  if (!response.ok) throw new Error(body?.error || 'Something went wrong. Please try again.');
  return body;
}

const sendJson = (url, method, body) =>
  requestJson(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export function mergeArtworks(...sources) {
  const seen = new Set();
  return sources.flat().filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

async function fetchUploadedArtworks({ includeHidden, allowPartial, signal, fetcher } = {}) {
  const artworks = [];
  const seen = new Set();
  let cursor = '';
  try {
    for (let i = 0; i < MAX_PAGES; i++) {
      const query = new URLSearchParams(cursor ? { cursor } : {});
      if (includeHidden) query.set('include', 'hidden');
      const page = await requestJson(
        `/api/artworks?${query}`,
        { cache: 'no-store', signal },
        fetcher,
      );
      if (!Array.isArray(page?.artworks)) throw new Error('Invalid gallery response.');
      artworks.push(...page.artworks);
      if (page.nextCursor == null || page.nextCursor === '') return { artworks };
      if (typeof page.nextCursor !== 'string' || seen.has(page.nextCursor))
        throw new Error('Gallery pagination did not advance.');
      cursor = page.nextCursor;
      seen.add(cursor);
    }
    throw new Error('Gallery page limit reached.');
  } catch (error) {
    if (!allowPartial || signal?.aborted) throw error;
    return { artworks, incomplete: true };
  }
}

export async function fetchArtworks({ signal, fetcher = fetch } = {}) {
  async function loadArchive() {
    const rows = await requestJson('/artworks.json', { cache: 'no-store', signal }, fetcher);
    if (!Array.isArray(rows)) throw new Error('Invalid archive.');
    return rows.map((artwork) => ({ ...artwork, image: `/${artwork.image}` }));
  }
  const [archive, uploaded] = await Promise.allSettled([
    loadArchive(),
    fetchUploadedArtworks({ allowPartial: true, signal, fetcher }),
  ]);
  signal?.throwIfAborted();
  const errors = [];
  if (uploaded.status === 'rejected' || uploaded.value.incomplete)
    errors.push('Recent uploads couldn’t be fully loaded.');
  if (archive.status === 'rejected') errors.push('Archived artwork couldn’t be loaded.');
  return {
    artworks: mergeArtworks(uploaded.value?.artworks ?? [], archive.value ?? []),
    error: errors.join(' '),
  };
}

// Moderation uses the database only and must not mistake a partial list for a
// complete one.
export async function fetchModeratableArtworks() {
  return (await fetchUploadedArtworks({ includeHidden: true })).artworks;
}

export const uploadArtwork = (form) => requestJson('/api/artworks', { method: 'POST', body: form });

export const fetchViewer = () => requestJson('/api/me', { cache: 'no-store' });

// --- Admin ----------------------------------------------------------------

export const fetchInterns = () => requestJson('/api/admin/interns', { cache: 'no-store' });

export const addIntern = (intern) => sendJson('/api/admin/interns', 'POST', intern);

export const updateIntern = (id, changes) => sendJson(`/api/admin/interns/${id}`, 'PATCH', changes);

export const updateArtwork = (id, changes) =>
  sendJson(`/api/admin/artworks/${id}`, 'PATCH', changes);

export const deleteArtwork = (id) => requestJson(`/api/admin/artworks/${id}`, { method: 'DELETE' });
