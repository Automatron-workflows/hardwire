// Exercise the tarball a consumer would receive, not imports from the source tree.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const metadata = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run this check with npm run test:package');
// Release checks may supply the exact downloaded artifact instead of repacking.
const suppliedPackage = process.argv[2] ? resolve(process.argv[2]) : null;
if (process.argv.length > 3) throw new Error('Usage: npm run test:package -- [package.tgz]');
const temp = await mkdtemp(join(tmpdir(), 'hardwire-package-'));
// A fresh consumer also needs fresh registry metadata. npm ci's cache only
// guarantees tarballs, so test the actual online installation path in isolation.
const env = { ...process.env, npm_config_cache: join(temp, 'cache') };
const runNpm = (args, cwd) => execFileSync(process.execPath, [npm, ...args], { cwd, env, encoding: 'utf8', timeout: 60000 });
try {
  const artifact = suppliedPackage ?? join(temp, JSON.parse(runNpm(
    ['pack', '--json', '--ignore-scripts', '--pack-destination', temp], root))[0].filename);
  const consumer = join(temp, 'consumer');
  await mkdir(consumer);
  await writeFile(join(consumer, 'package.json'), JSON.stringify({ name: 'hardwire-package-check', private: true, type: 'module' }));
  runNpm(['install', artifact, '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false'], consumer);
  const imported = execFileSync(process.execPath, ['--input-type=module', '-e',
    `import {normalizePanel,compilePanel} from ${JSON.stringify(metadata.name)}; console.log(compilePanel(normalizePanel({panel:'hardwire.panel/1',origin:'https://example.com',ports:[{id:'read-status',kind:'read',summary:'Read status.'}]}))[0].name);`],
  { cwd: consumer, encoding: 'utf8', timeout: 10000 });
  assert.equal(imported.trim(), 'read_status');
  const portable = execFileSync(process.execPath, ['--input-type=module', '-e',
    `import {panelDigestAsync} from '${metadata.name}/browser'; console.log(await panelDigestAsync({panel:'hardwire.panel/1',origin:'https://example.com',ports:[{id:'read-status',kind:'read',summary:'Read status.'}]}));`],
  { cwd: consumer, encoding: 'utf8', timeout: 10000 });
  assert.match(portable.trim(), /^sha256:[a-f0-9]{64}$/);
  const installed = join(consumer, 'node_modules', ...metadata.name.split('/'));
  const installedMetadata = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8'));
  assert.equal(installedMetadata.version, metadata.version);
  assert.match(await readFile(join(installed, 'playground/index.html'), 'utf8'), /Hardwire \| Try it/);
  const demo = execFileSync(process.execPath, ['--input-type=module', '-e',
    `import {createDemoServer} from './node_modules/${metadata.name}/examples/demo/server.mjs'; const server = await createDemoServer(); server.close(); console.log('assets loaded');`],
  { cwd: consumer, encoding: 'utf8', timeout: 10000 });
  assert.equal(demo.trim(), 'assets loaded');
  assert.equal(installedMetadata.license, 'MIT');
  assert.match(await readFile(join(installed, 'LICENSE'), 'utf8'), /Permission is hereby granted, free of charge/);
  const version = runNpm(['exec', '--offline', '--', 'hardwire', '--version'], consumer);
  assert.equal(version.trim(), metadata.version);
  const brief = join(installed, 'examples', 'measurement', 'checkout.json');
  const plan = runNpm(['exec', '--offline', '--', 'hardwire', 'measure', 'design', brief, '--json'], consumer);
  assert.equal(JSON.parse(plan).goals[0].signals.outcome.contract.mapping.example[1].event, 'purchase');
  await writeFile(join(consumer, 'plan.json'), plan);
  const checked = runNpm(['exec', '--offline', '--', 'hardwire', 'measure', 'validate', 'plan.json', '--brief', brief, '--json'], consumer);
  assert.deepEqual(JSON.parse(checked), { valid: true, ready: true, issues: [] });
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { readFileSync } from 'node:fs';
    import assert from 'node:assert/strict';
    import { designMeasurement, validateMeasurement } from 'hardwire/measurement';
    const brief = JSON.parse(readFileSync(process.argv[1]));
    const plan = JSON.parse(readFileSync('plan.json'));
    assert.deepEqual(designMeasurement(brief), plan);
    plan.goals[0].signals.outcome.contract.deduplicateBy = 'goal_id';
    assert.equal(validateMeasurement(plan, brief).valid, false);
  `, brief], { cwd: consumer, timeout: 10000 });
  // Copy the application starter into the consuming project so its imports must use the installed API.
  for (const file of ['catalogue.config.json', 'consumer.mjs', 'catalogue.mjs', 'catalogue-server.mjs']) {
    await cp(join(installed, 'examples', file), join(consumer, file));
  }
  execFileSync(process.execPath, [join(consumer, 'consumer.mjs')], { cwd: consumer, stdio: 'pipe', timeout: 10000 });
  const checkCatalogue = (...args) => execFileSync(process.execPath,
    [join(root, 'scripts/check-catalogue.mjs'), join(consumer, 'catalogue-server.mjs'), ...args],
    { cwd: consumer, stdio: 'pipe', timeout: 30000 });
  checkCatalogue();
  // A service adding a private column must not put that column on the agent's wire.
  await writeFile(join(consumer, 'catalogue.mjs'),
    "export const searchCatalogue = () => [{ id: 'lamp-1', name: 'Desk lamp', privateNote: 'fixture only' }];");
  checkCatalogue('--expect-invalid-result');
  // Exercise the starter as application code importing the installed package.
  const starter = join(consumer, 'contracts');
  await cp(join(root, 'examples/ci'), starter, { recursive: true });
  const runStarter = () => execFileSync(process.execPath, ['--test', 'contracts/action.test.mjs'],
    { cwd: consumer, encoding: 'utf8', stdio: 'pipe', timeout: 10000 });
  runStarter();
  const prefs = join(starter, 'preferences.json');
  const changed = JSON.parse(await readFile(prefs, 'utf8'));
  changed.ports[0].confirmation = 'none';
  await writeFile(prefs, JSON.stringify(changed));
  // Still a valid reversible write, but the application requires confirmation.
  runNpm(['exec', '--offline', '--', 'hardwire', 'validate', prefs], consumer);
  assert.throws(runStarter, error => error.status === 1 && error.stdout.includes('Email changes require user confirmation'));
  const experiment = JSON.parse(execFileSync(process.execPath, [join(installed, 'examples/experiment.mjs'), '--json'], { cwd: consumer, encoding: 'utf8', timeout: 10000 }));
  assert.equal(experiment.localOnly, true);
  assert.deepEqual(experiment.results.map(result => result.scenario), ['signin', 'payment', 'settings']);
  assert.ok(experiment.results.every(result => result.duplicateRejected && result.blocked.every(item => item.stateUnchanged)));
  const executable = JSON.parse(runNpm(['exec', '--offline', '--', 'hardwire-experiment', 'payment', '--json'], consumer));
  assert.equal(executable.results[0].scenario, 'payment');
  assert.equal(executable.results[0].after.invoicePaid, true);
  const form = JSON.parse(runNpm(['exec', '--offline', '--', 'hardwire-form', '--json'], consumer));
  assert.equal(form.executed, false);
  assert.equal(form.tool.inputSchema.properties.marketingEmails.type, 'boolean');
  assert.match(form.rejected.reason, /expected a boolean/);
  assert.equal(runNpm(['exec', '--offline', '--', 'hardwire-mcp', '--version'], consumer).trim(), metadata.version);
  execFileSync(process.execPath, [join(root, 'scripts/check-mcp.mjs'), join(installed, 'src/mcp-server.mjs')],
    { cwd: consumer, stdio: 'pipe', timeout: 40000 });
  console.log(`Package smoke check passed: ${metadata.name}@${metadata.version}, installed ESM, CLI, catalogue data and rejection over MCP, three action experiment and inspection server.`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
