import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, resolve, join } from 'node:path';
import { processImage } from './images.mjs';

const records = JSON.parse(await readFile(resolve('data/artworks.json'), 'utf8'));
const publicDirectory = resolve('public');
const migrated = [];
let existing = [];
try {
  existing = JSON.parse(await readFile(join(publicDirectory, 'artworks.json'), 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
await mkdir(join(publicDirectory, 'artworks'), { recursive: true });

for (const artwork of records) {
  if (!/^[a-f0-9-]{36}$/.test(artwork.id)) throw new Error('Unexpected local artwork identifier.');
  const input = await readFile(join('data', 'uploads', basename(artwork.image)));
  const image = await processImage(input);
  const filename = `legacy-${artwork.id}.${image.extension}`;
  await writeFile(join(publicDirectory, 'artworks', filename), image.bytes);
  migrated.push({ ...artwork, image: `artworks/${filename}` });
}

const migratedIds = new Set(migrated.map((artwork) => artwork.id));
const collection = [
  ...existing.filter((artwork) => !migratedIds.has(artwork.id)),
  ...migrated,
].sort((first, second) => second.createdAt.localeCompare(first.createdAt));

await writeFile(join(publicDirectory, 'artworks.json'), JSON.stringify(collection, null, 2) + '\n');
console.log(`Migrated ${migrated.length} existing artworks. Original files remain in data/.`);
