import NeonAdapter from '@auth/neon-adapter';
import Google from 'next-auth/providers/google';
import { pool } from './db.js';

export const authOptions = {
  adapter: NeonAdapter(pool),
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  // Sessions are rows in the `sessions` table and the cookie holds only an
  // opaque token, so deleting the row signs that person out immediately.
  session: { strategy: 'database' },
  pages: { signIn: '/signin', error: '/signin' },
  callbacks: {
    // The allowlist. Google will authenticate anybody; only addresses already
    // recorded against a cohort member are allowed to finish signing in.
    async signIn({ profile }) {
      const email = profile?.email?.trim().toLowerCase();
      // Without a verified address, someone could attach an intern's Gmail to
      // an account they do not control.
      if (!email || profile.email_verified === false) return false;
      const { rows } = await pool.query(
        'SELECT id FROM interns WHERE email = $1 AND suspended_at IS NULL',
        [email],
      );
      return rows.length > 0;
    },
    // Convenience for rendering only. Never treat this as the authority on a
    // role: it is fixed when the session row is read, so a demotion would not
    // show up here until the session expired. Authorization re-reads the
    // `interns` row per request in lib/session.js.
    async session({ session, user }) {
      const { rows } = await pool.query(
        'SELECT name, is_admin FROM interns WHERE email = $1',
        [user.email?.toLowerCase()],
      );
      session.user.name = rows[0]?.name || session.user.name;
      session.user.isAdmin = Boolean(rows[0]?.is_admin);
      return session;
    },
  },
};
