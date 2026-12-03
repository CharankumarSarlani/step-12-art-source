import { gallery } from '../../../lib/gallery.js';

// Images are public and immutable, so this route needs no session lookup.
export async function GET(request) {
  return gallery().fetch(request);
}

export const dynamic = 'force-dynamic';
