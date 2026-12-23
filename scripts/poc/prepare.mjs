// Build only from one committed revision. Never publish or reuse an earlier output.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, zipSync } from 'fflate';
import { seal, verify } from './checksums.mjs';
import { rehearse } from './rehearse.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Use npm run poc:prepare');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const revision = git('rev-parse', 'HEAD');
if (git('status', '--porcelain', '--untracked-files=no')) {
  throw new Error('Commit the intended source changes first. Only files from HEAD enter a review.');
}
const out = join(root, 'output/poc');
await mkdir(out, { recursive: true });
const staging = await mkdtemp(join(out, '.building-'));
const destination = join(out, revision.slice(0, 12) + '-' + basename(staging).slice(-6));
const work = await mkdtemp(join(tmpdir(), 'hardwire proof '));
const source = join(work, 'Hardwire');
const resource = name => join(source, 'scripts/poc', name);
const target = name => join(staging, name);
const node = (args, cwd = source, stdio = 'inherit') => execFileSync(process.execPath, args,
  { cwd, stdio, encoding: 'utf8', timeout: 360000 });
const run = (...args) => node([npm, 'run', ...args]);
const install = cwd => node([npm, 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], cwd);
const zip = entries => zipSync(entries, { mtime: new Date(2000, 0, 1), level: 6 });

// Only our own git archive and freshly built ZIPs use this extraction path.
async function extract(file, directory) {
  const entries = unzipSync(await readFile(file));
  for (const [name, bytes] of Object.entries(entries)) {
    if (name.endsWith('/')) continue;
    if (name.split('/').some(part => !part || part === '.' || part === '..' || /[\\:]/.test(part))) {
      throw new Error('Unexpected archive path');
    }
    const path = join(directory, name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes, { flag: 'wx' });
  }
  return entries;
}

async function integration() {
  const project = join(work, 'starter');
  await mkdir(project);
  const [{ filename }] = JSON.parse(node([npm, 'pack', '--json', '--ignore-scripts',
    '--pack-destination', project], source, 'pipe'));
  const manifest = {
    name: 'hardwire-consent-example', version: '1.0.0', private: true, type: 'module',
    engines: { node: '>=22' }, dependencies: { hardwire: 'file:' + filename },
    scripts: { sample: 'hardwire-form', validate: 'hardwire validate contracts/preferences.json',
      test: 'node --test contracts/action.test.mjs' },
  };
  await writeFile(join(project, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  node([npm, 'install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], project);
  const entries = {};
  for (const name of [filename, 'package.json', 'package-lock.json']) {
    entries['Hardwire-integration/' + name] = await readFile(join(project, name));
  }
  for (const name of ['preferences.json', 'action.test.mjs']) {
    entries['Hardwire-integration/contracts/' + name] = await readFile(join(source, 'examples/ci', name));
  }
  entries['Hardwire-integration/README.md'] = Buffer.from(
    (await readFile(resource('integration.md'), 'utf8')).replace('PACKAGE_FILE', filename));
  const file = target('Hardwire-integration.zip');
  await writeFile(file, zip(entries));
  await extract(file, work);
  const copy = join(work, 'Hardwire-integration');
  run('test:package', '--', join(copy, filename));
  install(copy);
  const sample = JSON.parse(node([npm, 'run', '--silent', 'sample', '--', '--json'], copy, 'pipe'));
  assert.equal(sample.tool.name, 'preferences');
  assert.equal(sample.executed, false);
  const test = () => node([npm, 'test'], copy, 'pipe');
  test();
  const path = join(copy, 'contracts/preferences.json');
  const original = await readFile(path);
  const changed = JSON.parse(original);
  changed.ports[0].confirmation = 'none';
  await writeFile(path, JSON.stringify(changed));
  node([npm, 'run', 'validate'], copy);
  assert.throws(test, e => e.status === 1 && e.stdout.includes('Email changes require user confirmation'));
  await writeFile(path, original);
  test();
  return filename;
}

async function demos() {
  const offline = name => join(source, 'output', name);
  const pilot = 'Hardwire-developer-pilot.zip';
  await copyFile(offline(pilot), target(pilot));
  await copyFile(offline('Hardwire-observer.html'), target('Hardwire-observer.html'));
  await extract(target(pilot), join(work, 'pilot'));
  const guided = 'Hardwire-offline-demo.zip';
  const original = await extract(offline(guided), join(work, 'rehearsal'));
  const chrome = await rehearse(join(work, 'rehearsal/Hardwire'), target('Hardwire-replay.html'));
  for (const name of ['PRESENTER.txt', 'Hardwire-brief.pdf', 'Hardwire-replay.html']) {
    original['Hardwire/' + name] = await readFile(target(name));
  }
  original['Hardwire/START-HERE.txt'] = Buffer.concat([
    Buffer.from('Private review\n\nRead PRESENTER.txt for the three minute demo. Open Hardwire-replay.html\nfor every step without Node. Hardwire-brief.pdf contains the decision.\n\n'),
    original['Hardwire/START-HERE.txt'],
  ]);
  await writeFile(target(guided), zip(original));
  await extract(target(guided), join(work, 'guided'));
  for (const name of ['pilot', 'guided']) {
    node(['scripts/check-pilot-browser.mjs', join(work, name, 'Hardwire')]);
  }
  return chrome;
}

try {
  console.log('Preparing private review of ' + revision);
  git('archive', '--format=zip', '--prefix=Hardwire/', '-o', target('Hardwire-source.zip'), revision);
  await extract(target('Hardwire-source.zip'), work);
  for (const name of ['START-HERE.txt', 'PRESENTER.txt', 'Hardwire-brief.pdf', 'VALIDATION.md']) {
    await copyFile(resource(name), target(name));
  }
  install(source);
  run('check');
  run('test:browser');
  const filename = await integration();
  const chrome = await demos();
  const corpus = spawnSync(process.execPath, ['src/cli.mjs', 'corpus', 'examples/corpus'],
    { cwd: source, encoding: 'utf8', timeout: 30000 });
  assert.equal(corpus.status, 1);
  assert.match(corpus.stdout, /4\/6 pass at threshold 80/);
  const report = `Hardwire private review
Commit ${revision}
Verified ${new Date().toISOString()}
Node ${process.version} on ${process.platform} ${process.arch} with Chrome ${chrome}

Passed on the extracted source
  npm ci --ignore-scripts
  npm run check (includes freshly installed package and extracted desktop bundle)
  npm run test:browser

Passed on the handoff files
  Installed ${filename} from Hardwire-integration.zip and ran test:package.
  Clean starter install, form sample, passing tests, intentional consent failure and recovery.
  Both extracted demo kits in Chrome at 1280 and 390 CSS pixels.
  Guided rehearsal and standalone offline replay at both widths.

Synthetic inference baseline
  The corpus command intentionally exits 1. Known failures remain visible.
${corpus.stdout}
These are automated checks on one machine. No outside trials, native host
interoperability, site accuracy, real payments or adoption are established.
The measurement example checks a design and collects no events.
`;
  await writeFile(target('VERIFICATION.txt'), report);
  await seal(staging);
  await verify(staging);
  await rename(staging, destination);
  console.log(report + '\nVerified private review in ' + destination);
} finally {
  await rm(work, { recursive: true, force: true });
  await rm(staging, { recursive: true, force: true });
}
