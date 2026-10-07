import sharp from 'sharp';
import { RequestError } from './validation.js';

export async function optimizeImage(image) {
  let bytes;
  try {
    bytes = await sharp(Buffer.from(image.bytes), { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 90, effort: 4 })
      .toBuffer();
  } catch {
    throw new RequestError('This image could not be processed. Choose another JPEG or PNG.');
  }
  if (bytes.length >= image.bytes.length) return image;
  return { bytes, type: 'image/webp', extension: 'webp' };
}
