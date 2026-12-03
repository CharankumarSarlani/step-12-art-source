import { redirect } from 'next/navigation';
import { currentIntern } from '@/lib/session.js';

export const metadata = { title: 'Dashboard · STEP–12 Art' };

// The single gate for every admin page. Anything added under app/admin/ is
// protected by this file, so a new page cannot be shipped unguarded by
// forgetting a check. The API routes are gated separately and independently,
// by the /api/admin/ prefix rule in backend/api.js.
export default async function AdminLayout({ children }) {
  const viewer = await currentIntern();
  if (!viewer) redirect('/signin');
  if (!viewer.isAdmin || viewer.suspendedAt) redirect('/');
  return <div className="admin">{children}</div>;
}
