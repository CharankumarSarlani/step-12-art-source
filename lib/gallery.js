import { createGalleryApi } from '../backend/api.js';
import { pool } from './db.js';
import { getStorage } from './storage.js';

// The route handlers are deliberately thin wrappers over this. All gallery
// behaviour lives in backend/api.js, which takes its database and storage as
// arguments and so stays testable without Next.js or a real Neon project.
let api;

export function gallery() {
  if (!api) api = createGalleryApi({ database: pool, storage: getStorage() });
  return api;
}
