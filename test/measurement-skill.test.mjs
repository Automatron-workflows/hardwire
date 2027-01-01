import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { designMeasurement, validateMeasurement } from 'hardwire/measurement';

const root = new URL('../', import.meta.url);
const script = fileURLToPath(new URL('scripts/measurement/review.mjs', root));
const sample = name => fileURLToPath(new URL('examples/measurement/' + name + '.json', root));
const json = async file => JSON.parse(await readFile(file));
async function workspace(t) {
  const dir = await mkdtemp(join(tmpdir(), 'hardwire review '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

function run(cwd, executable, status, ...args) {
  const result = spawnSync(process.execPath, [executable, ...args], { cwd, encoding: 'utf8', timeout: 10000 });
  assert.equal(result.status, status, result.stderr);
  if (status === 2) {
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /secret_marker/);
    return;
  }
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
}

test('the extracted skill runs the reference decisions outside Hardwire without installed packages', async t => {
  const dir = await workspace(t);
  const build = async TZ => {
    execFileSync(process.execPath, [fileURLToPath(new URL('scripts/build-skill.mjs', root))],
      { cwd: dir, env: { ...process.env, TZ }, timeout: 30000 });
    return readFile(new URL('output/hardwire-measurement.zip', root));
  };
  const zip = await build('UTC');
  assert.ok(zip.equals(await build('America/Los_Angeles')));
  const skill = join(dir, 'hardwire-measurement');
  for (const [path, bytes] of Object.entries(unzipSync(zip))) {
    assert.ok(path.startsWith('hardwire-measurement/') && !path.includes('..') && !path.includes('\\'));
    const target = join(dir, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
  const harness = join(skill, 'scripts/measurement/review.mjs');
  const examples = join(skill, 'examples/measurement');
  const cases = await json(join(examples, 'corpus.json'));
  for (const name of new Set(cases.map(row => row.brief))) {
    const file = join(examples, name + '.json');
    const status = ['coverage', 'review'].includes(name) ? 1 : 0;
    const result = run(dir, harness, status, file, '--out', name);
    const out = join(dir, name);
    assert.deepEqual((await readdir(out)).sort(), ['brief.json', 'plan.json', 'review.html']);
    const brief = await json(join(out, 'brief.json'));
    const plan = await json(join(out, 'plan.json'));
    assert.deepEqual(brief, await json(sample(name)));
    assert.deepEqual(plan, designMeasurement(brief));
    assert.deepEqual(validateMeasurement(plan, brief), { valid: true, ready: status === 0, issues: [] });
    assert.equal(result.ready, plan.ready);
    assert.deepEqual(result.nextReview, plan.nextReview);
    for (const row of cases.filter(row => row.brief === name)) {
      const { rulings, events } = result.goals.find(g => g.id === row.goal);
      assert.deepEqual([rulings.start, rulings.outcome, rulings.resolution], row.expected);
      assert.equal(events.length, row.expected.filter(d => d === 'design').length);
    }
    const original = await readFile(join(out, 'review.html'));
    // A rerun must never mix files from different decisions.
    run(dir, harness, 2, sample('product'), '--out', name);
    assert.ok(original.equals(await readFile(join(out, 'review.html'))));
  }
  const mismatch = run(dir, harness, 1, sample('coverage'), '--plan', 'checkout/plan.json', '--out', 'mixed');
  assert.equal(mismatch.valid, false);
  assert.ok(mismatch.issues.some(entry => entry.code === 'plan.coverage'));
  assert.ok(!existsSync(join(dir, 'mixed')));
});

test('reviewing a lean plan preserves the supplied document and derives missing advice from the brief', async t => {
  const dir = await workspace(t);
  const brief = await json(sample('coverage'));
  brief.decision.question = '</h1><script>alert(1)</script><img src="local"> & <hello>';
  const plan = designMeasurement(brief);
  const { nextReview } = plan;
  delete plan.nextReview;
  delete plan.goals[0].signals.outcome.rationale;
  await writeFile(join(dir, 'input.json'), JSON.stringify(brief));
  await writeFile(join(dir, 'candidate.json'), JSON.stringify(plan));
  const result = run(dir, script, 1, 'input.json', '--plan', 'candidate.json', '--out', 'checked');
  assert.equal(result.valid, true);
  assert.equal(result.ready, false);
  assert.deepEqual(result.nextReview, nextReview);
  assert.deepEqual(await json(join(dir, 'checked/plan.json')), plan);
  const html = await readFile(join(dir, 'checked/review.html'), 'utf8');
  assert.doesNotMatch(html, /<script|<img|<iframe|<form/i);
  assert.ok(html.includes('&lt;script&gt;') && html.includes(nextReview.action));
  plan.goals[0].signals.outcome.contract = { secret_marker: true };
  await writeFile(join(dir, 'candidate.json'), JSON.stringify(plan));
  const invalid = run(dir, script, 1, 'input.json', '--plan', 'candidate.json', '--out', 'invalid');
  assert.equal(invalid.valid, false);
  assert.ok(invalid.issues.some(issue => issue.code === 'plan.forbidden_output'));
  assert.doesNotMatch(JSON.stringify(invalid), /secret_marker/);
  assert.ok(!existsSync(join(dir, 'invalid')));
});

test('review rejects invalid input privately and remains read only without an output request', async t => {
  const dir = await workspace(t);
  const file = 'secret_marker.json';
  for (const data of ['{"secret_marker":', Buffer.from([255]), ' '.repeat(512 * 1024 + 1)]) {
    await writeFile(join(dir, file), data);
    run(dir, script, 2, file, '--out', 'bad');
    run(dir, script, 2, sample('checkout'), '--plan', file, '--out', 'bad');
  }
  await writeFile(join(dir, file), '{"secret_marker":true}');
  const invalid = run(dir, script, 1, file, '--out', 'bad');
  assert.equal(invalid.valid, false);
  assert.doesNotMatch(JSON.stringify(invalid), /secret_marker/);
  for (const args of [['--plan'], ['--out', 'a', '--out', 'b'], ['--unknown'], ['--plan', file, '--plan', file]]) {
    run(dir, script, 2, sample('product'), ...args);
  }
  assert.ok(run(dir, script, 0, sample('checkout')).ready);
  assert.deepEqual(await readdir(dir), [file]);
});
