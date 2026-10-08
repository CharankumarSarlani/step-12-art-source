# STEP–12 Art

A React gallery with an upload form, latest artwork, and albums by intern.
GitHub Pages hosts the website. One Neon project provides the image bucket,
PostgreSQL database, and upload API. New submissions appear immediately,
without redeploying. Uploads require a name from the 60-person cohort and a shared upload code;
interns do not need accounts.

## Private source, public website

The source lives in the private **step-12-art-source** repository. Its Actions
workflow checks and builds the app, then pushes only `dist/` to the public
**step-12-art** repository. GitHub Pages serves `main` from that public repository.
The website URL and Neon upload service stay the same.

To migrate the existing public source repository, commit these changes locally
and run the setup from this directory. Do not push them to the old public repo:

```sh
git add .github/workflows/publish-artwork.yml scripts/setup-github.sh scripts/setup-private-source.mjs README.md
git commit -m "Publish private source through a public website repository"
npm run setup:github
```

Setup requires a signed-in `gh`, Git, SSH tools, installed npm dependencies,
and the existing repository variable `VITE_API_URL`. It runs checks first,
renames the existing repository to **step-12-art-source**, makes it private,
updates local `origin`, and creates a fresh public **step-12-art** repository.
It preserves source history privately and uploads only built website files.
Pages may be briefly unavailable during the migration.

Setup creates a write-enabled deploy key restricted to the public repository.
Its private half is stored as the private source repository's Actions secret
`PAGES_DEPLOY_KEY`; temporary local key files are deleted. It also sets the
source repository variable `PAGES_REPOSITORY` and retains `VITE_API_URL`.
No personal access token is needed. Setup can be retried after a partial failure.

After setup, `git push origin main` publishes changes automatically. Backend
changes still require `npm run backend:deploy`. Never push source files to the
public website repository. Compiled frontend JavaScript is public, while the
backend and development files stay in the private repository. Previously
published source may still exist in copies or forks.

## Publish with Neon

1. Create a free [Neon account](https://console.neon.tech/). For this app, create a
   project named **step-12-art** in **AWS US East (Ohio)**, with a PostgreSQL
   database. This region supports both Neon Functions and Object Storage.
2. Use Node.js **24 or later**. From this `gallery` directory, run:

   ```sh
   npm ci
   npm run setup:neon
   ```

   The script installs backend dependencies, opens Neon sign-in, and links this
   directory to your project. Select its **main** branch. It creates the artwork
   table, deploys a private image bucket and one API function, and saves the API
   URL for local development. If `gh` is signed in, it also sets the GitHub
   repository variable `VITE_API_URL` for Pages.

   A random upload code is saved in **backend/.env.production**. Open that file
   and share only the code with interns privately. It is ignored by Git and
   passed to the API as a server environment variable. Never put the code or
   database/storage credentials in a `VITE_` variable.

3. Publish the website changes:

   ```sh
   npm run format
   git add .
   git commit -m "Use Neon for artwork uploads"
   git push origin main
   ```

   This also commits the backend lockfile generated during setup. The existing
   Pages workflow builds with `VITE_API_URL`. If setup couldn't set the GitHub
   variable, run this first using the API URL it printed:

   ```sh
   gh variable set VITE_API_URL --body 'https://YOUR-NEON-FUNCTION-URL'
   ```

   If the website changes were already pushed, run
   `gh workflow run publish-artwork.yml` to rebuild with the new URL.

4. Open the Pages website, upload one JPEG, PNG, or GIF using the code, and refresh.
   Check Latest and Albums to confirm the submission was saved.

The setup is safe to re-run: the table uses `IF NOT EXISTS`, the upload code is
preserved, and Neon reconciles the declared bucket and function.

Neon Functions and Object Storage are required, not just a Postgres database.
If your console does not expose these services, check your region and account
availability before running setup. The script stops on provisioning errors;
it does not fall back to storing images in the database.

## Local development

```sh
npm ci
npm ci --prefix backend
npm run setup:neon
npm run dev
```

After setup, the local frontend calls your deployed Neon API. Uploads made in
this mode go into the linked Neon branch, so use a separate development branch
when testing artwork you don't want to publish. Keep the production deployment
linked to `main`.

For local backend changes, run `npm run backend:dev` in another terminal, then
set `VITE_API_URL` in the root `.env.local` to the local URL printed by Neon and
restart `npm run dev`. This still uses the linked branch's database and bucket.
Use `npm run backend:deploy` to publish backend changes.

Without `VITE_API_URL`, the gallery displays existing artwork and explains that
uploads have not been configured. Existing artwork under `public/` remains
visible alongside Neon uploads.

## Checks

```sh
npm ci --prefix backend
npm run format:check
npm test
npm run build
```

Image tests use real Sharp decoding to check resizing, transparency, orientation,
corrupt files, and the smaller-file fallback. API tests cover uploads,
validation, access control, pagination, and cleanup
when saving details fails. They use SQLite with the PostgreSQL identity/cast
syntax adapted, plus an in-memory image store. Storage tests verify the S3
request paths and error handling. A real Neon upload remains the final check
for the deployed PostgreSQL connection, credentials, and function runtime.

## Small, separate modules

- `src/components/`: gallery, albums, upload form, and dialogs.
- `src/api.js`: fetches existing artwork plus Neon submissions.
- `backend/api.js`: list, upload, and image routes.
- `backend/optimize-image.js`: server-side resizing and WebP compression.
- `backend/index.js`: connects the routes to a reused PostgreSQL pool and Neon storage.
- `backend/storage.js`: signed S3 requests using Neon's injected credentials.
- `backend/validation.js`: required fields, size limits, MIME and image signatures.
- `backend/neon.ts`: one private bucket and one API function.
- `backend/schema.sql`: one table; queries use bound parameters.

New JPEG/PNG/GIF uploads (up to **5 MB**) are optimized on the server before
anything is written to Neon storage. Sharp corrects orientation, resizes large
images proportionally to a **2,048-pixel maximum edge** without cropping or
upscaling, and encodes WebP at **quality 90** while preserving transparency.
If WebP is larger or equal in size, the original upload bytes are stored instead.
GIFs are processed with all frames, preserving animation, timing, looping,
and transparency. If animated WebP is larger, the original GIF is retained.
Only one copy is stored. The intern's local original is untouched, and the form
has no image preview or browser-side processing. Existing uploads are unchanged.
Resizing and lossy compression can remove fine detail; this is intended for
viewing artwork on the website, not preserving a print-quality original.

Sharp rejects corrupt or excessively large images (over 40 million pixels)
before writing anything to storage. The Neon function declares
`externalPackages: ['sharp']` so deployment includes its Linux ARM64 binaries.
Install backend dependencies with `npm ci --prefix backend`, then run
`npm run backend:deploy` to enable this behavior. No database migration is needed.

Downloads are served
through the API and can be cached by browsers. The gallery is public; a correct
upload code permits immediate publication. CORS limits browser access from
other origins but is not authentication; the code is checked on the server.

To rotate the code, edit `backend/.env.production` and run
`npm run backend:deploy`. To change the website origin, add `ALLOWED_ORIGINS`
(comma-separated origins, no paths) to the same file and redeploy.

To remove an upload, delete its PostgreSQL row and matching object in Neon's
console. The row's `image_key` identifies the object in the `artworks` bucket.
This version has no admin dashboard or moderation queue.

Neon's current free allowance includes **5 GB object storage** and a separate
**1 GB database** per project. Network transfer and compute also have free
limits. Check [Neon's current plan](https://neon.com/pricing) before deployment.
See the [Functions setup guide](https://neon.com/docs/compute/functions/get-started)
and [Object Storage overview](https://neon.com/blog/building-neon-object-storage).

## Upload cohort

The allowed names are defined once in `shared/intern-cohort.js`. The upload
form offers these names in an on-page searchable dropdown with touch and keyboard selection, and the server rejects any other name
before processing or storing an image. Matching ignores capitalization and
extra spaces; saved names use the cohort's spelling so albums stay consistent.
Existing artwork remains visible regardless of its artist's name.

The shared upload code is still required. This restricts submitted names, not
verified identities: someone with the code can select another cohort member's
name. Change the cohort file and deploy the backend before publishing the
frontend when updating the list.
