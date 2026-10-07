import sharp from 'sharp';
import { MAX_IMAGE_SIZE } from '../shared/artwork-rules.js';

const INITIAL_HOSTS = new Set(['github.com', 'user-images.githubusercontent.com']);
const REDIRECT_HOSTS = new Set([...INITIAL_HOSTS, 'objects.githubusercontent.com']);
const GITHUB_STORAGE_HOST =
  /^github-production-user-asset-[a-z0-9-]+\.s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com$/;

function validateUrl(value, initial) {
  const url = new URL(value);
  const allowedHost = initial
    ? INITIAL_HOSTS.has(url.hostname)
    : REDIRECT_HOSTS.has(url.hostname) || GITHUB_STORAGE_HOST.test(url.hostname);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowedHost) {
    throw new Error('Only public GitHub image attachments are accepted.');
  }
  if (
    initial &&
    url.hostname === 'github.com' &&
    !/^\/user-attachments\/assets\/[a-f0-9-]+$/i.test(url.pathname)
  ) {
    throw new Error('Use an image attached directly to the GitHub Issue.');
  }
  return url;
}

async function readLimitedBody(response) {
  if (Number(response.headers.get('content-length')) > MAX_IMAGE_SIZE)
    throw new Error('The image must be smaller than 5 MB.');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_IMAGE_SIZE) {
      throw new Error('The image must be smaller than 5 MB.');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function downloadAttachment(value, fetchImage = fetch) {
  let url = validateUrl(value, true);
  const signal = AbortSignal.timeout(20000);
  for (let redirects = 0; redirects <= 3; redirects++) {
    const response = await fetchImage(url, { redirect: 'manual', signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (!location) throw new Error('GitHub returned an incomplete image redirect.');
      url = validateUrl(new URL(location, url).href, false);
      continue;
    }
    if (!response.ok) throw new Error(`Could not download the image (HTTP ${response.status}).`);
    return readLimitedBody(response);
  }
  throw new Error('The image redirected too many times.');
}

export async function processImage(bytes) {
  if (!bytes.length || bytes.length > MAX_IMAGE_SIZE)
    throw new Error('Choose an image smaller than 5 MB.');
  const image = sharp(bytes, { limitInputPixels: 40000000, failOn: 'warning' });
  const metadata = await image.metadata();
  if (!['jpeg', 'png'].includes(metadata.format))
    throw new Error('Only JPEG and PNG images are accepted.');

  const extension = metadata.format === 'jpeg' ? 'jpg' : 'png';
  const output = await image
    .rotate()
    .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
    .toBuffer();
  if (output.length > MAX_IMAGE_SIZE)
    throw new Error('The processed image is too large. Try a smaller image.');
  return { bytes: output, extension };
}
