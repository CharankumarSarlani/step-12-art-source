import AdminDashboard from '@/components/AdminDashboard.jsx';
import { currentIntern } from '@/lib/session.js';

export default async function AdminPage() {
  // Safe to read again: the layout has already refused non-admins.
  const viewer = await currentIntern();
  return <AdminDashboard viewerName={viewer.name} />;
}
