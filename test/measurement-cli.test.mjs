import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { designMeasurement, validateMeasurement } from 'hardwire/measurement';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = (...args) => spawnSync(process.execPath, ['src/cli.mjs', 'measure', ...args],
  { cwd: root, encoding: 'utf8', timeout: 10000 });
const example = name => join(root, 'examples', 'measurement', name + '.json');

test('measurement CLI emits reproducible JSON and validates plans separately from readiness', t => {
  const dir = mkdtempSync(join(tmpdir(), 'hardwire-measure-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'plan.json');
  for (const name of ['checkout', 'product', 'review', 'coverage']) {
    const brief = example(name);
    const input = JSON.parse(readFileSync(brief));
    const result = run('design', brief, '--json');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
    const plan = JSON.parse(result.stdout);
    assert.deepEqual(plan, designMeasurement(input));
    writeFileSync(file, result.stdout);
    const check = run('validate', file, '--brief', brief, '--json');
    assert.equal(check.status, ['review', 'coverage'].includes(name) ? 1 : 0);
    assert.deepEqual(JSON.parse(check.stdout), validateMeasurement(plan, input));
    plan.goals[0].signals.outcome.contract = { secret_marker: 'secret_marker' };
    writeFileSync(file, JSON.stringify(plan));
    const invalid = run('validate', file, '--brief', brief, '--json');
    assert.equal(invalid.status, 1);
    assert.equal(JSON.parse(invalid.stdout).valid, false);
    assert.doesNotMatch(invalid.stdout + invalid.stderr, /secret_marker/);
  }
  assert.match(run('design', example('review')).stdout, /source.proxy/);
  const { stdout } = run('design', example('coverage'));
  assert.match(stdout, /source\.path_gap/);
  assert.match(stdout, /Missing delegated/);
  assert.doesNotMatch(stdout, /Design checkout_/);
});

test('measurement CLI rejects malformed and oversized inputs without reflecting submitted content', t => {
  const dir = mkdtempSync(join(tmpdir(), 'hardwire-measure-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'secret_marker.json');
  for (const [data, status] of [
    ['{"secret_marker":', 2], ['{"secret_marker":true}', 1],
    [Buffer.from([0xff]), 2], ['x'.repeat(512 * 1024 + 1), 2],
  ]) {
    writeFileSync(file, data);
    const result = run('design', file, '--json');
    assert.equal(result.status, status);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /secret_marker/);
  }
  const sample = example('checkout');
  for (const args of [
    ['design', sample, '--brief', sample], ['validate', sample], ['design', sample, '--allow-private'],
    ['validate', sample, '--brief', sample, '--brief', sample], ['design', sample, 'extra'], ['invalid', sample],
  ]) assert.equal(run(...args).status, 2);
});
