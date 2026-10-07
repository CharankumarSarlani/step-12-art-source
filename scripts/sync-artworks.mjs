import { createHash } from 'node:crypto';
import { access, mkdir, readFile, writeFile, rename, readdir, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createGitHubClient } from './github.mjs';
import { isApprovedArtwork, parseSubmission } from './submission.mjs';
import { downloadAttachment, processImage } from './images.mjs';

const digest = (value) => createHash('sha256').update(value).digest('hex');

async function readCollection(directory) {
  try {
    return JSON.parse(await readFile(join(directory, 'artworks.json'), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function buildRecord(issue, previous, directory, download) {
  const sourceHash = digest(issue.body || '');
  if (previous?.sourceHash === sourceHash) {
    try {
      await access(join(directory, previous.image));
      return previous;
    } catch {}
  }

  const submission = parseSubmission(issue);
  const image = await processImage(await download(submission.attachmentUrl));
  const filename = `issue-${issue.number}-${digest(image.bytes).slice(0, 12)}.${image.extension}`;
  await writeFile(join(directory, 'artworks', filename), image.bytes);
  return {
    id: `issue-${issue.number}`,
    issueNumber: issue.number,
    submitter: issue.user.login,
    name: submission.name,
    title: submission.title,
    description: submission.description,
    image: `artworks/${filename}`,
    createdAt: issue.created_at,
    sourceHash,
  };
}

async function saveCollection(directory, records) {
  const sorted = records.sort(
    (first, second) =>
      second.createdAt.localeCompare(first.createdAt) || second.id.localeCompare(first.id),
  );
  const temporary = join(directory, 'artworks.json.tmp');
  await writeFile(temporary, JSON.stringify(sorted, null, 2) + '\n');
  await rename(temporary, join(directory, 'artworks.json'));
  const imagesInUse = new Set(records.map((record) => record.image));
  for (const filename of await readdir(join(directory, 'artworks'))) {
    if (
      /^issue-\d+-[a-f0-9]{12}\.(jpg|png)$/.test(filename) &&
      !imagesInUse.has(`artworks/${filename}`)
    ) {
      await unlink(join(directory, 'artworks', filename));
    }
  }
}

export async function syncArtworks({ issues, directory, download = downloadAttachment }) {
  const previous = await readCollection(directory);
  const records = previous.filter((record) => !record.issueNumber);
  const results = [];
  await mkdir(join(directory, 'artworks'), { recursive: true });

  for (const issue of issues.filter(isApprovedArtwork)) {
    const existing = previous.find((record) => record.issueNumber === issue.number);
    try {
      records.push(await buildRecord(issue, existing, directory, download));
      results.push({ issueNumber: issue.number, status: 'accepted' });
    } catch (error) {
      if (existing) records.push(existing);
      results.push({ issueNumber: issue.number, status: 'invalid', error: error.message });
    }
  }
  await saveCollection(directory, records);
  return results;
}

async function main() {
  const github = createGitHubClient(process.env.GITHUB_REPOSITORY, process.env.GH_TOKEN);
  const results = await syncArtworks({
    issues: await github.listApprovedIssues(),
    directory: resolve('public'),
  });
  await mkdir('.workflow', { recursive: true });
  await writeFile('.workflow/results.json', JSON.stringify(results, null, 2));
  const summary = results
    .map(
      (result) =>
        `Issue #${result.issueNumber}: ${result.status}${result.error ? ` — ${result.error}` : ''}`,
    )
    .join('\n');
  console.log(summary || 'No approved submissions.');
  if (process.env.GITHUB_STEP_SUMMARY)
    await writeFile(
      process.env.GITHUB_STEP_SUMMARY,
      `## Artwork processing\n\n${summary || 'No approved submissions.'}\n`,
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
