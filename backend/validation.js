import { cohortName } from '../shared/intern-cohort.js';
import { MAX_IMAGE_SIZE, FIELD_LIMITS } from '../shared/artwork-rules.js';

export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function readFields(form) {
  const fields = {};
  for (const [key, limit] of Object.entries(FIELD_LIMITS)) {
    const value = form.get(key);
    if (value !== null && typeof value !== 'string') throw new RequestError(`Invalid ${key}.`);
    fields[key] = (value || '').trim();
    if (fields[key].length > limit)
      throw new RequestError(`${key} must be ${limit} characters or fewer.`);
  }
  if (!fields.name || !fields.description)
    throw new RequestError('Your name and description are required.');
  const intern = cohortName(fields.name);
  if (!intern)
    throw new RequestError('Select a name from the intern cohort to upload artwork.', 403);
  fields.name = intern;
  return fields;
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
