# STEP–12 Art

A Next.js art gallery. Visitors can browse without signing in. Interns use the Google account their organizer has approved to upload JPEG, PNG or GIF artwork. The server sets the artist credit from the signed-in intern. Organizers can manage the roster and hide, restore or delete uploads in the dashboard.

## Run and check

Use Node.js 24 or later.

```sh
npm ci
npm run format:check
npm test
npm run build
```

The automated suite uses temporary data, including a PostgreSQL-compatible migration test against the original schema. It does not open a real Google sign-in session or write to Neon.

For a working local app, copy `.env.example` to `.env.local` and fill it with **development** credentials. Configure a Google OAuth web client for the exact callback `http://localhost:3000/api/auth/callback/google`. Use a separate development database and image bucket. Then run:

```sh
node --env-file=.env.local scripts/apply-schema.mjs
node --env-file=.env.local scripts/seed-admin.mjs
npm run dev
```

Open the gallery at `http://localhost:3000`. In the organizer dashboard, open **People → Add person** to approve a Google account and choose its role. Existing roster entries remain unchanged; a fresh database starts with only the seeded organizer. Set `SEED_ADMIN_NAME` and `SEED_ADMIN_EMAIL` to the intended organizer before running the seed script. Do not commit credentials, roster emails, database exports, or image backups.

## Stage before deploying

This is a server application, not a static export. GitHub Pages can continue serving the existing Vite site while the Next.js app is tested. Use a Node.js 24 host or the supplied Dockerfile for the Next.js app; use HTTPS for staging and production. The host must be able to reach PostgreSQL and the image bucket.

1. Snapshot the existing database and confirm the rollback point. Create a staging copy of the schema and test data with a separate bucket and Google OAuth credentials. Do not point staging at the production bucket.
2. At runtime, configure the database and storage credentials, Google client credentials, `NEXTAUTH_SECRET`, and `NEXTAUTH_URL` as shown in `.env.example`. Register the exact staging URL plus `/api/auth/callback/google` in Google. Keep all secrets server-side.
3. Run `npm run db:schema` with the staging database credentials in the environment. The schema changes are additive and applied together in one transaction. Existing artwork and credits remain unchanged; the old shared-code credits do not grant ownership. Existing rows keep their image keys. Do not import new ownership based on display names.
4. Seed the intended organizer on the staging database using `npm run seed:admin`. Verify anonymous browsing, allowlisted Google sign-in, refusal for an unlisted account, JPEG/PNG/GIF uploads, persistence after refresh, and admin moderation. Confirm a hidden upload leaves the gallery and is no longer publicly served. Confirm the organizer can still see it for review, then restore it.
5. Confirm public sharing permissions for the roster and contributed work. Arrange the production URL and Google callback before migration; the old GitHub Pages address does not run the OAuth callbacks. Keep the old deployment available until production checks pass. Use a maintenance window when switching the shared-code app to prevent concurrent writes during cutover. HTTPS host, snapshot, storage compatibility, actual sign-in, and live smoke tests are release gates.

This release checks image visibility before serving each upload and disables persistent browser caching so moderation takes effect on subsequent loads. It cannot recall copies already downloaded or cached by the legacy site. For a necessary takedown, also review the legacy image service and any caches before sharing links.

## Layout

- `app/`, `components/`, `hooks/`: gallery, sign-in, and organizer dashboard.
- `lib/auth.js` and `lib/session.js`: Google sign-in, account allowlist, and server-side role lookup.
- `backend/api.js`: public browsing, gated uploads, moderation, and image access.
- `backend/schema.sql`, `backend/schema-auth.sql`, `backend/migrate.sql`: PostgreSQL schema and safe upgrade.
- `tests/`: API, client resilience, migration, and image tests.
