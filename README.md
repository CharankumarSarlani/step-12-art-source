# STEP–12 Art

A static React gallery hosted on GitHub Pages. Interns submit artwork through a GitHub Issue form. A maintainer adds the `publish-artwork` label, and GitHub Actions validates the image, updates the static collection, and deploys the website.

## Set up using GitHub CLI

From `gallery/`, with `gh` installed and authenticated:

```sh
npm run setup:github
```

This creates a public `step-12-art` repository under your signed-in account, enables Issues, creates the two labels, configures workflow permissions and Pages, pushes `main`, and starts deployment. It requires a clean, committed local checkout. Run `gh auth login` first if your login is invalid.

To choose another repository name:

```sh
npm run setup:github -- my-art-gallery
```

If setup fails partway through, fix the reported problem and rerun it with the same name. It resumes when `origin` already points to that repository, but refuses to overwrite an unrelated remote or connect to an unrelated existing repository. GitHub account or organization policy may still prevent a setting change.

## Publish on GitHub

Use **this `gallery/` folder as your repository root**. Its `.github/` folder must be at the GitHub repository root for the form and workflow to work. The commands below upload the existing files; they do not create a GitHub repository.

1. Create a public GitHub repository named, for example, `step-12-art`. Use `main` as its default branch and enable Issues.
2. From `gallery/`, commit and push the project:

   ```sh
   git add .
   git commit -m "Add GitHub artwork gallery"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/step-12-art.git
   git push -u origin main
   ```

3. Under **Issues → Labels**, create `artwork` and `publish-artwork` with those exact names.
4. Under **Settings → Actions → General → Workflow permissions**, allow **Read and write permissions**. Repository or organization policy must permit the workflow to push artwork commits to `main`.
5. Under **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**.
6. Open **Actions → Publish art gallery → Run workflow** on `main` to publish the first version. If the initial push ran before Pages was configured, rerun the workflow now.
7. Open the URL reported by the successful deployment. The workflow configures the repository name and Pages base path automatically; no personal access token or custom secret is required for deployment.

If branch protection prevents the bot from pushing to `main`, adjust your repository rules to permit this workflow before approving artwork. The workflow fails rather than deploy artwork that was not saved to the repository.

## Submit and publish artwork

1. Click **Upload artwork** on the website, then **Continue to GitHub**.
2. Sign in, enter the intern name and description, optionally add a title, and attach exactly one JPEG or PNG image up to 5 MB.
3. Submit the issue. Its `artwork` label identifies it as a submission.
4. A maintainer reviews it and adds `publish-artwork`.
5. Actions processes all approved artwork issues, commits accepted images and metadata, and deploys Pages. After deployment, the triggering issue receives a status comment with the gallery link or a correction request.

The website is public; submitting requires a GitHub account but does not require repository write access. Publication follows maintainer review. Anyone who can manage issue labels can approve artwork.

Use the same name on each submission to keep artwork in one album. Albums group names without regard to case. Closing an issue does not remove its artwork. To remove it from the gallery, remove either required label and let the next workflow run finish. Editing an approved issue triggers processing again. Invalid edits retain the last accepted version.

## What the workflow does

- Fetches all open and closed issues with both `artwork` and `publish-artwork` labels; pull requests are excluded.
- Validates the form fields and downloads only public GitHub attachments from permitted hosts, with redirect, timeout, and file-size limits.
- Decodes images with Sharp, accepts only PNG/JPEG, limits pixel counts, strips metadata, and resizes images to fit within 2,000 × 2,000 pixels.
- Uses issue numbers to avoid duplicate records and image hashes to prevent stale images after edits.
- Preserves existing accepted artwork if a corrected submission is invalid.
- Reconciles the full approved collection so superseded pending workflow runs do not lose submissions.
- Builds and deploys within the same workflow. Commits made with `GITHUB_TOKEN` do not trigger a second push workflow.

No polling job, upload server, database, or external storage account is needed. `public/artworks.json` and `public/artworks/` are the persistent gallery. The three existing local uploads have been migrated; their originals remain in the ignored `data/` directory.

## Local development

Requires Node.js 22 or newer.

```sh
npm ci
cp .env.example .env
# Edit VITE_GITHUB_REPOSITORY in .env to your owner/repository.
npm run dev
```

Open the URL printed by Vite. Local development reads the saved static collection. The submission link opens the real GitHub form; it does not save artwork locally.

```sh
npm test
npm run format:check
npm run build
npm run preview
```

To test a project-site build locally:

```sh
PAGES_BASE_PATH=/step-12-art/ VITE_GITHUB_REPOSITORY=YOUR-USERNAME/step-12-art npm run build
```

The home link, JSON request, favicon, and local image paths respect the Pages base path.

## Code organization

- `src/`: React gallery, albums, image details, and submission link.
- `shared/artwork-rules.js`: field and image size limits.
- `scripts/submission.mjs`: issue form parsing and approval rules.
- `scripts/images.mjs`: bounded attachment downloads and image decoding.
- `scripts/github.mjs`: authenticated, paginated GitHub API reads.
- `scripts/sync-artworks.mjs`: reconcile images and static gallery records.
- `scripts/migrate-local-artwork.mjs`: one-time migration of the former local uploads.
- `.github/ISSUE_TEMPLATE/artwork.yml`: intern submission form.
- `.github/workflows/publish-artwork.yml`: checks, processing, commits, and deployment.
- `tests/`: submission, image, API pagination, retry, edit, and removal tests.

Use `npm run format` to apply consistent formatting.

## Recovery and limits

If a run fails, inspect its Actions log and rerun it. A failed GitHub API request stops processing instead of emptying the gallery. Image validation errors appear in the processing summary and, for the triggering issue after a successful deployment, its status comment. A failed build, repository push, or Pages deployment leaves the previous published website available; rerun after correcting the failure.

The workflow targets `main`. If you use another default branch, update the trigger, checkout reference, and push target in its YAML. A custom domain may also require setting the appropriate Pages environment configuration; the workflow uses the base path returned by GitHub Pages.

This is intended for a small gallery. Each accepted image contributes to repository and published-site size. Public issues and repository history contain the intern's submitted information. Avoid secrets or private information in submissions. Standard runners for public repositories are free, but GitHub's storage and Pages usage limits still apply.

## References

- [GitHub Pages deployment workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [GitHub form fields](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-githubs-form-schema)
- [Attaching images](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)
- [GitHub Actions events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
- [GITHUB_TOKEN workflow behavior](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)

## Verification status

The local tests, formatting checks, and static builds can be run without a GitHub account. Live issue processing and Pages publication require a connected GitHub repository and the settings above; they have not been exercised in a live repository yet.
