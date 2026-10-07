import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { syncArtworks } from '../scripts/sync-artworks.mjs';
import { createGitHubClient } from '../scripts/github.mjs';

const attachmentUrl =
  'https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc';
function issue(number, name = 'An Intern') {
  return {
    number,
    user: { login: 'intern' },
    labels: ['artwork', 'publish-artwork'],
    created_at: `2026-10-07T10:${String(number).padStart(2, '0')}:00Z`,
    body: `### Your name\n\n${name}\n\n### Artwork title\n\nColors\n\n### Description\n\nA little experiment\n\n### Artwork image\n\n![Art](${attachmentUrl})`,
  };
}
async function setup(testContext) {
  const directory = await mkdtemp(join(tmpdir(), 'step-art-'));
  testContext.after(() => rm(directory, { recursive: true, force: true }));
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#336699' } })
    .png()
    .toBuffer();
  return { directory, download: async () => png };
}
async function collection(directory) {
  return JSON.parse(await readFile(join(directory, 'artworks.json'), 'utf8'));
}

test('processes all approved submissions and retries without creating duplicates', async (context) => {
  const options = await setup(context);
  const issues = [issue(1), issue(2)];
  await syncArtworks({ ...options, issues });
  await syncArtworks({
    ...options,
    issues,
    download: async () => {
      throw new Error('Unchanged images should not download again');
    },
  });
  const records = await collection(options.directory);
  assert.equal(records.length, 2);
  assert.equal(records[0].issueNumber, 2);
  assert.equal(records[0].name, 'An Intern');
  assert.ok((await readFile(join(options.directory, records[0].image))).length);
});

test('valid edits update the record and invalid edits preserve previously accepted artwork', async (context) => {
  const options = await setup(context);
  await syncArtworks({ ...options, issues: [issue(1)] });
  await syncArtworks({ ...options, issues: [issue(1, 'New Name')] });
  const results = await syncArtworks({ ...options, issues: [issue(1, '')] });
  assert.equal(results[0].status, 'invalid');
  assert.equal((await collection(options.directory))[0].name, 'New Name');
});

test('removing approval removes an issue record while preserving migrated local artwork', async (context) => {
  const options = await setup(context);
  const legacy = {
    id: 'legacy',
    name: 'Existing Intern',
    image: 'artworks/legacy.png',
    createdAt: '2026-10-01T00:00:00Z',
  };
  await writeFile(join(options.directory, 'artworks.json'), JSON.stringify([legacy]));
  await syncArtworks({ ...options, issues: [issue(1)] });
  const publishedImage = (await collection(options.directory)).find(
    (record) => record.issueNumber === 1,
  ).image;
  await syncArtworks({ ...options, issues: [{ ...issue(1), labels: ['artwork'] }] });
  assert.deepEqual(await collection(options.directory), [legacy]);
  await assert.rejects(readFile(join(options.directory, publishedImage)), { code: 'ENOENT' });
});

test('GitHub API fetches every page and reports failures instead of returning an empty list', async () => {
  let page = 0;
  const client = createGitHubClient('owner/gallery', 'test-token', async () =>
    Response.json(
      ++page === 1 ? Array.from({ length: 100 }, (_, number) => issue(number)) : [issue(101)],
    ),
  );
  assert.equal((await client.listApprovedIssues()).length, 101);
  const unavailable = createGitHubClient(
    'owner/gallery',
    'test-token',
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(unavailable.listApprovedIssues(), /503/);
});
