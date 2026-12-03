import { getServerSession } from 'next-auth';
import { authOptions } from './auth.js';
import { pool } from './db.js';

// The authority on who is making a request. The row is re-read every time, so
// suspending or demoting someone takes effect on their very next action instead
// of whenever their session happens to expire.
export async function currentIntern() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return null;
  const { rows } = await pool.query('SELECT * FROM interns WHERE email = $1', [email]);
  if (!rows.length) return null;
  const row = rows[0];
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    isAdmin: Boolean(row.is_admin),
    suspendedAt: row.suspended_at || null,
  };
}
