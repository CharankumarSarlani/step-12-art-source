import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const galleryDirectory = fileURLToPath(new URL('../', import.meta.url));
const backendDirectory = fileURLToPath(new URL('../backend/', import.meta.url));

function run(command, args, capture = false, cwd = backendDirectory) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args[0]} failed. Correct the error above and run setup again.`);
  }
  return result.stdout;
}

const neon = (...args) => run('npx', ['--yes', 'neon@latest', ...args]);

function prepareUploadCode() {
  const filename = new URL('../backend/.env.production', import.meta.url);
  if (existsSync(filename)) return;
  const code = randomBytes(18).toString('base64url');
  writeFileSync(filename, `UPLOAD_CODE=${code}\n`, { mode: 0o600, flag: 'wx' });
  console.log(
    'Your upload code was saved in backend/.env.production. Share it privately with interns.',
  );
}

function saveFrontendUrl(url) {
  const filename = new URL('../.env.local', import.meta.url);
  const contents = existsSync(filename) ? readFileSync(filename, 'utf8') : '';
  const entry = `VITE_API_URL=${url}`;
  const updated = /^VITE_API_URL=.*$/m.test(contents)
    ? contents.replace(/^VITE_API_URL=.*$/m, entry)
    : `${contents}${contents && !contents.endsWith('\n') ? '\n' : ''}${entry}\n`;
  writeFileSync(filename, updated, { mode: 0o600 });
}

try {
  if (Number(process.versions.node.split('.')[0]) < 24) {
    throw new Error('Use Node.js 24 or later for the Neon backend.');
  }
  console.log('Installing the small Neon backend and linking your account…');
  run('npm', [
    existsSync(new URL('../backend/package-lock.json', import.meta.url)) ? 'ci' : 'install',
  ]);
  prepareUploadCode();
  const settings = parseEnv(
    readFileSync(new URL('../backend/.env.production', import.meta.url), 'utf8'),
  );
  if (!settings.UPLOAD_CODE)
    throw new Error('Set UPLOAD_CODE in backend/.env.production and run setup again.');
  process.env.UPLOAD_CODE = settings.UPLOAD_CODE;
  if (settings.ALLOWED_ORIGINS) process.env.ALLOWED_ORIGINS = settings.ALLOWED_ORIGINS;
  neon('auth');
  if (!existsSync(new URL('../backend/.neon', import.meta.url))) {
    console.log('Select or create step-12-art on the Free plan. Choose AWS US East (Ohio).');
    neon('link', '--no-env-pull');
  }
  neon('psql', '--', '-v', 'ON_ERROR_STOP=1', '-f', 'schema.sql');
  neon('deploy', '--env', '.env.production');
  const output = run(
    'npx',
    ['--yes', 'neon@latest', 'functions', 'get', 'gallery', '--output', 'json'],
    true,
  );
  const info = JSON.parse(output);
  const url = info.invocation_url?.replace(/\/$/, '');
  if (!url || new URL(url).protocol !== 'https:') {
    throw new Error(
      'Could not read the function URL. Run neon functions get gallery in backend and set VITE_API_URL manually.',
    );
  }
  saveFrontendUrl(url);
  console.log(`Backend deployed: ${url}`);

  const githubLogin = spawnSync('gh', ['auth', 'status'], {
    cwd: galleryDirectory,
    stdio: 'ignore',
  });
  if (!githubLogin.error && githubLogin.status === 0) {
    run('gh', ['variable', 'set', 'VITE_API_URL', '--body', url], false, galleryDirectory);
    console.log('GitHub Pages now has the API URL for its next build.');
  } else {
    console.log(`Set the GitHub repository variable VITE_API_URL to ${url} before publishing.`);
  }
  console.log('Next: commit and push the website changes. See README.md for the commands.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
