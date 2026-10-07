import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../', import.meta.url));
const websiteName = 'step-12-art';
const sourceName = 'step-12-art-source';
const websiteDescription = 'Published website for STEP–12 Art (built files only).';

function run(command, args, { cwd = directory, input, env = process.env } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    input,
    env,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args[0]} failed. ${result.stderr || result.error?.message}`);
  }
  return result.stdout.trim();
}

function repositoryInfo(repository) {
  const result = spawnSync('gh', ['api', `repos/${repository}`], {
    cwd: directory,
    encoding: 'utf8',
  });
  if (result.status === 0) {
    const info = JSON.parse(result.stdout);
    // GitHub redirects the old name after a rename until that name is reused.
    // A redirect to the source repository is not an existing website repository.
    return info.full_name.toLowerCase() === repository.toLowerCase() ? info : null;
  }
  if (result.stderr?.includes('HTTP 404')) return null;
  throw new Error(result.stderr || 'Could not reach GitHub. No repository changes made.');
}

function repositoryFromOrigin() {
  const url = run('git', ['remote', 'get-url', 'origin']);
  const match = url.match(
    /^(?:https:\/\/github\.com\/|git@github\.com:)([^/]+\/[^/]+?)(?:\.git)?$/,
  );
  if (!match) throw new Error('origin must point to your GitHub repository.');
  return match[1];
}

function prepareWebsite(repository, temporaryDirectory) {
  const checkout = join(temporaryDirectory, 'website');
  run('gh', ['repo', 'clone', repository, checkout]);
  run('git', ['checkout', '-B', 'main'], { cwd: checkout });
  // A repository description is editable; validate the files before replacing them.
  const allowedEntries = new Set([
    '.git',
    '.nojekyll',
    'README.md',
    'LICENSE',
    ...readdirSync(join(directory, 'dist')),
  ]);
  const unexpectedEntries = readdirSync(checkout).filter((entry) => !allowedEntries.has(entry));
  if (unexpectedEntries.length) {
    throw new Error(
      `${repository} contains files outside the built website: ${unexpectedEntries.join(
        ', ',
      )}. Nothing in that repository was replaced.`,
    );
  }
  for (const entry of readdirSync(checkout)) {
    if (entry !== '.git') rmSync(join(checkout, entry), { recursive: true, force: true });
  }
  cpSync(join(directory, 'dist'), checkout, { recursive: true });
  writeFileSync(join(checkout, '.nojekyll'), '');
  run('git', ['config', 'user.name', 'STEP Art publisher'], { cwd: checkout });
  run('git', ['config', 'user.email', 'publisher@users.noreply.github.com'], { cwd: checkout });
  run('git', ['add', '--all'], { cwd: checkout });
  const changes = run('git', ['status', '--porcelain'], { cwd: checkout });
  if (changes) run('git', ['commit', '-m', 'Publish built gallery'], { cwd: checkout });
  run('git', ['push', '-u', 'origin', 'main'], { cwd: checkout });
}

function configureDeployKey(source, website, temporaryDirectory) {
  const filename = join(temporaryDirectory, 'pages-key');
  run('ssh-keygen', ['-t', 'ed25519', '-N', '', '-C', 'STEP Art publishing', '-f', filename]);
  const title = `STEP Art publishing ${Date.now()}`;
  run('gh', ['api', `repos/${website}/keys`, '--method', 'POST', '--input', '-'], {
    input: JSON.stringify({
      title,
      key: readFileSync(`${filename}.pub`, 'utf8'),
      read_only: false,
    }),
  });
  run('gh', ['secret', 'set', 'PAGES_DEPLOY_KEY', '--repo', source], {
    input: readFileSync(filename, 'utf8'),
  });
  // Rotate keys only after the replacement has been stored successfully.
  const keys = JSON.parse(run('gh', ['api', `repos/${website}/keys`]));
  for (const key of keys) {
    if (key.title.startsWith('STEP Art publishing ') && key.title !== title) {
      run('gh', ['api', `repos/${website}/keys/${key.id}`, '--method', 'DELETE']);
    }
  }
}

let temporaryDirectory;
try {
  if (run('git', ['status', '--porcelain'])) {
    throw new Error('Commit your local changes before running setup.');
  }
  if (run('git', ['branch', '--show-current']) !== 'main') {
    throw new Error('Switch to main before running setup.');
  }
  run('gh', ['auth', 'status']);
  const origin = repositoryFromOrigin();
  const [owner, name] = origin.split('/');
  if (![websiteName, sourceName].includes(name)) {
    throw new Error('Expected origin to be step-12-art or step-12-art-source.');
  }
  const website = `${owner}/${websiteName}`;
  const source = `${owner}/${sourceName}`;
  const current = repositoryInfo(origin);
  if (!current) throw new Error('The origin repository does not exist.');
  if (current.full_name.toLowerCase() !== origin.toLowerCase()) {
    throw new Error(
      `origin redirects to ${current.full_name}. Update origin to that repository and retry.`,
    );
  }
  if (name === websiteName && repositoryInfo(source)) {
    throw new Error(`${source} already exists. Setup will not overwrite it.`);
  }
  const variables = JSON.parse(
    run('gh', ['variable', 'list', '--repo', origin, '--json', 'name,value']),
  );
  const apiUrl = variables.find((variable) => variable.name === 'VITE_API_URL')?.value;
  if (!apiUrl || new URL(apiUrl).protocol !== 'https:') {
    throw new Error('Set the VITE_API_URL repository variable to your Neon API URL first.');
  }
  console.log('Checking and building the website before changing repositories…');
  for (const check of ['format:check', 'test', 'build']) {
    console.log(
      run('npm', ['run', check], {
        env: { ...process.env, VITE_API_URL: apiUrl, PAGES_BASE_PATH: `/${websiteName}/` },
      }),
    );
  }
  if (name === websiteName) {
    console.log(`Moving source history to ${source}…`);
    run('gh', ['api', `repos/${website}`, '--method', 'PATCH', '-f', `name=${sourceName}`]);
    run('git', ['remote', 'set-url', 'origin', `https://github.com/${source}.git`]);
  }
  run('gh', ['api', `repos/${source}`, '--method', 'PATCH', '-f', 'visibility=private']);
  const publicRepository = repositoryInfo(website);
  if (!publicRepository) {
    run('gh', ['repo', 'create', website, '--public', '--description', websiteDescription]);
  } else if (publicRepository.private) {
    throw new Error(`${website} must be public to host the built website on GitHub Free.`);
  }
  // The renamed repository retains its variables. Always set them explicitly for retries.
  run('gh', ['variable', 'set', 'VITE_API_URL', '--repo', source, '--body', apiUrl]);
  run('gh', ['variable', 'set', 'PAGES_REPOSITORY', '--repo', source, '--body', website]);
  run('gh', ['auth', 'setup-git']);
  temporaryDirectory = mkdtempSync(join(tmpdir(), 'step-art-publish-'));
  prepareWebsite(website, temporaryDirectory);
  configureDeployKey(source, website, temporaryDirectory);
  const pages = {
    build_type: 'legacy',
    source: { branch: 'main', path: '/' },
  };
  // The fresh public repository has no Pages configuration. On retries, update it.
  const existingPages = spawnSync('gh', ['api', `repos/${website}/pages`], { encoding: 'utf8' });
  if (existingPages.status !== 0 && !existingPages.stderr?.includes('HTTP 404')) {
    throw new Error(existingPages.stderr || 'Could not check Pages configuration.');
  }
  run(
    'gh',
    [
      'api',
      `repos/${website}/pages`,
      '--method',
      existingPages.status === 0 ? 'PUT' : 'POST',
      '--input',
      '-',
    ],
    {
      input: JSON.stringify(pages),
    },
  );
  run('git', ['push', '-u', 'origin', 'main']);
  run('gh', ['workflow', 'run', 'publish-artwork.yml', '--repo', source, '--ref', 'main']);
  console.log(`Private source: https://github.com/${source}`);
  console.log(`Public built files: https://github.com/${website}`);
  console.log(`Website: https://${owner.toLowerCase()}.github.io/${websiteName}/`);
  console.log(`Follow publishing: gh run list --repo ${source}`);
} catch (error) {
  console.error(error.message);
  console.error('Fix the reported issue and run npm run setup:github again.');
  process.exitCode = 1;
} finally {
  if (temporaryDirectory) rmSync(temporaryDirectory, { recursive: true, force: true });
}
