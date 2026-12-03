import { MAX_IMAGE_SIZE, FIELD_LIMITS } from '../shared/artwork-rules.js';

export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function textField(value, key, required = false) {
  if (value !== null && value !== undefined && typeof value !== 'string')
    throw new RequestError(`Invalid ${key}.`);
  const text = (value || '').trim();
  if (text.length > FIELD_LIMITS[key])
    throw new RequestError(`${key} must be ${FIELD_LIMITS[key]} characters or fewer.`);
  if (required && !text) throw new RequestError(`A ${key} is required.`);
  return text;
}

// The artist is taken from the signed-in session, so the form carries only the
// artwork's own details.
export function readFields(form) {
  return {
    title: textField(form.get('title'), 'title'),
    description: textField(form.get('description'), 'description', true),
  };
}

export function emailField(value) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new RequestError('Invalid email address.');
  const email = value.trim().toLowerCase();
  if (!email) return null;
  // Deliberately permissive: this only rejects obvious mistakes. Whether the
  // address is real is settled by Google, not by a pattern.
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new RequestError('Enter a valid email address.');
  return email;
}

export async function readJson(request) {
  if (!request.headers.get('Content-Type')?.includes('application/json'))
    throw new RequestError('Send the change as JSON.');
  let body;
  try {
    body = await request.json();
  } catch {
    throw new RequestError('The request could not be read.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new RequestError('The request could not be read.');
  return body;
}

export async function readImage(form) {
  const file = form.get('image');
  if (!file || typeof file.arrayBuffer !== 'function' || !file.size)
    throw new RequestError('Choose an image.');
  if (file.size > MAX_IMAGE_SIZE) throw new RequestError('Images must be 5 MB or smaller.', 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  const isPng =
    bytes.length >= 33 &&
    png.every((value, index) => bytes[index] === value) &&
    String.fromCharCode(...bytes.slice(12, 16)) === 'IHDR';
  const isJpeg =
    bytes.length >= 4 &&
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255 &&
    bytes[bytes.length - 2] === 255 &&
    bytes[bytes.length - 1] === 217;
  const gifHeader = String.fromCharCode(...bytes.slice(0, 6));
  const isGif =
    bytes.length >= 14 &&
    ['GIF87a', 'GIF89a'].includes(gifHeader) &&
    bytes[bytes.length - 1] === 59;
  const type = isPng ? 'image/png' : isJpeg ? 'image/jpeg' : isGif ? 'image/gif' : '';
  if (!type || file.type !== type)
    throw new RequestError('Choose a valid JPEG, PNG, or GIF image.');
  return { bytes, type, extension: isPng ? 'png' : isGif ? 'gif' : 'jpg' };
}

export async function readForm(request) {
  if (!request.headers.get('Content-Type')?.startsWith('multipart/form-data;')) {
    throw new RequestError('Submit the artwork using the upload form.');
  }
  const maxBody = MAX_IMAGE_SIZE + 64 * 1024;
  if (Number(request.headers.get('Content-Length')) > maxBody)
    throw new RequestError('The upload is too large.', 413);
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError('The upload is empty.');
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBody) {
      await reader.cancel();
      throw new RequestError('The upload is too large.', 413);
    }
    chunks.push(value);
  }
  try {
    return await new Response(new Blob(chunks), {
      headers: { 'Content-Type': request.headers.get('Content-Type') },
    }).formData();
  } catch {
    throw new RequestError('The upload could not be read. Please try again.');
  }
}
