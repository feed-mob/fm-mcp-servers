const { execFileSync } = require('node:child_process');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const advisories = new Map([
  ['cross-spawn', ['GHSA-ghv9-86vm-4v8m', '<6.0.7 || >=7.0.0 <7.1.0']],
  ['proxy-addr', ['GHSA-jqcg-44mw-7w3h', '>=1.1.0 <2.0.8']],
  ['form-data', ['GHSA-fjxv-7rqg-78g4 / GHSA-hmw2-7cc7-3qxx', '<2.5.6 || >=3.0.0 <3.0.5 || >=4.0.0 <4.0.6']],
]);

const [mode, target] = process.argv.slice(2);

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function matrix(base) {
  const cwd = join(__dirname, '..');
  const paths = base
    ? execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', base, '--'], { cwd, encoding: 'utf8' }).split('\0')
    : [];
  const all = !base || paths.some((path) =>
    path === 'tsconfig.json' || path === '.github/workflows/verify-dependencies.yml' ||
    /^scripts\/verify-(?:dependencies\.cjs|package\.sh|package-smoke\.cjs)$/.test(path));
  const packages = readdirSync(join(cwd, 'src')).sort()
    .map((name) => `src/${name}`)
    .filter((dir) => existsSync(join(cwd, dir, 'package.json')) &&
      (all || paths.some((path) => path.startsWith(`${dir}/`))));

  return packages.flatMap((packageDir) => [
    { packageDir, manager: 'npm' },
    ...(existsSync(join(cwd, packageDir, 'yarn.lock')) ? [{ packageDir, manager: 'yarn' }] : []),
  ]);
}

function* npmLock(file) {
  const lock = readJson(file);
  if (!lock.packages) throw new Error(`${file}: expected an npm lockfile with a packages map`);
  for (const [path, pkg] of Object.entries(lock.packages)) {
    if (path) yield [pkg.name ?? path.split('node_modules/').at(-1), pkg.version, path];
  }
}

function* yarnLock(file) {
  const lock = require('@yarnpkg/lockfile').parse(readFileSync(file, 'utf8'));
  if (lock.type !== 'success') throw new Error(`${file}: expected a valid Yarn v1 lockfile`);
  for (const [descriptor, pkg] of Object.entries(lock.object)) {
    const name = descriptor.match(/@npm:((?:@[^/]+\/)?[^@]+)@/)?.[1]
      ?? descriptor.match(/^((?:@[^/]+\/)?[^@]+)@/)?.[1];
    yield [name, pkg.version, descriptor];
  }
}

function* installed(modules) {
  if (!existsSync(modules)) return;
  for (const entry of readdirSync(modules, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || !entry.isDirectory()) continue;
    const path = join(modules, entry.name);
    if (entry.name.startsWith('@')) {
      yield* installed(path);
      continue;
    }
    const pkg = readJson(join(path, 'package.json'));
    yield [pkg.name, pkg.version, path];
    yield* installed(join(path, 'node_modules'));
  }
}

if (mode === 'matrix') {
  console.log(JSON.stringify({ include: matrix(target) }));
} else {
  const sources = { 'npm-lock': npmLock, 'yarn-lock': yarnLock, installed };
  if (!Object.hasOwn(sources, mode) || !target) {
    throw new Error('Usage: verify-dependencies.cjs matrix [base] | npm-lock <file> | yarn-lock <file> | installed <node_modules>');
  }
  const { satisfies, valid } = require('semver');
  const checked = [];
  for (const [name, version, path] of sources[mode](target)) {
    const advisory = advisories.get(name);
    if (!advisory) continue;
    const [id, range] = advisory;
    checked.push(`${path} (${name}@${version})`);
    if (!valid(version) || satisfies(version, range, { includePrerelease: true })) {
      console.error(`${id}: ${path} resolves ${name}@${version}, expected a version outside ${range}`);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log(`${mode} ${target}: ${checked.join(', ') || 'no targeted dependencies'}`);
}
