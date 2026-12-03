export function storageRegion(env) {
  const host = new URL(env.AWS_ENDPOINT_URL_S3).hostname;
  const match = `${env.AWS_REGION || ''} ${host}`.match(/\b[a-z]{2}(?:-[a-z]+)+-\d\b/);
  if (!match) throw new Error('The Neon storage region is missing.');
  return match[0];
}

export function createStorage(client, endpoint, bucket = 'artworks') {
  const base = endpoint.replace(/\/$/, '');

  async function request(key, options = {}) {
    return client.fetch(`${base}/${encodeURIComponent(bucket)}/${encodeURIComponent(key)}`, {
      ...options,
      signal: AbortSignal.timeout(20000),
    });
  }

  return {
    async put(key, bytes, type) {
      const response = await request(key, {
        method: 'PUT',
        headers: { 'Content-Type': type, 'Content-Length': String(bytes.byteLength) },
        body: bytes,
      });
      if (!response.ok) throw new Error(`Image upload failed (${response.status}).`);
    },
    async get(key) {
      const response = await request(key, { method: 'GET' });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Image download failed (${response.status}).`);
      return response;
    },
    async delete(key) {
      const response = await request(key, { method: 'DELETE' });
      if (!response.ok && response.status !== 404)
        throw new Error(`Image cleanup failed (${response.status}).`);
    },
  };
}
