import { gallery } from '../../../lib/gallery.js';
import { currentIntern } from '../../../lib/session.js';

export async function GET(request) {
  return gallery().fetch(request, await currentIntern());
}

export const dynamic = 'force-dynamic';
