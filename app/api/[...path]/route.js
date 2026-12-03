import { gallery } from '../../../lib/gallery.js';
import { currentIntern } from '../../../lib/session.js';

// Every gallery and admin endpoint is served by backend/api.js. This file only
// resolves who is asking and hands the request over. NextAuth's own routes sit
// at the more specific /api/auth/* path, which Next matches ahead of this
// catch-all.
async function handle(request) {
  return gallery().fetch(request, await currentIntern());
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;

// Uploads and admin reads must never be cached or statically evaluated.
export const dynamic = 'force-dynamic';
