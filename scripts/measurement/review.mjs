// One local handoff for an agent and the owner reviewing its reasoning.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { readBoundedJson, UsageError } from '../../src/read-json.mjs';
import { HardwireError } from '../../src/panel-schema.mjs';
import { designMeasurement, validateMeasurement } from '../../src/measurement.mjs';
import { measurementReport } from '../../playground/measurement-report.mjs';

const usage = 'Usage: node scripts/measurement/review.mjs brief.json [--plan plan.json] [--out new-folder]';

function argumentsForReview() {
  let args;
  try {
    args = parseArgs({ allowPositionals: true, options: {
      plan: { type: 'string', multiple: true }, out: { type: 'string', multiple: true },
    } });
  } catch { throw new UsageError(usage); }
  const { positionals, values: { plan = [], out = [] } } = args;
  if (positionals.length !== 1 || plan.length > 1 || out.length > 1 ||
      [...positionals, ...plan, ...out].some(value => !value)) throw new UsageError(usage);
  return { file: positionals[0], candidate: plan[0], directory: out[0] };
}

async function save(directory, brief, plan, reference) {
  // A lean supplied plan can omit advice and examples. Render those from the
  // checked brief while preserving the original candidate in the JSON pair.
  const documents = {
    'brief.json': JSON.stringify(brief) + '\n',
    'plan.json': JSON.stringify(plan) + '\n',
    'review.html': measurementReport(reference),
  };
  await mkdir(directory, { mode: 0o700 }).catch(error => {
    throw new UsageError(error.code === 'EEXIST' ? 'Choose a new output folder.' : 'Cannot create the output folder.');
  });
  for (const [name, content] of Object.entries(documents)) {
    await writeFile(join(directory, name), content, { flag: 'wx', mode: 0o600 });
  }
}

async function review() {
  const { file, candidate, directory } = argumentsForReview();
  const brief = await readBoundedJson(file, 'measurement brief');
  const reference = designMeasurement(brief);
  const plan = candidate ? await readBoundedJson(candidate, 'measurement plan') : reference;
  const result = validateMeasurement(plan, brief);
  if (result.valid) {
    if (directory) await save(directory, brief, plan, reference);
    result.nextReview = reference.nextReview;
    result.goals = reference.goals.map(({ id, comparable, signals }) => ({
      id, comparable,
      rulings: Object.fromEntries(Object.entries(signals).map(([role, s]) => [role, s.disposition])),
      events: Object.values(signals).filter(s => s.contract).map(s => s.contract.event),
    }));
  }
  console.log(JSON.stringify(result));
  return result.ready ? 0 : 1;
}

try {
  process.exitCode = await review();
} catch (error) {
  if (error instanceof HardwireError) {
    console.log(JSON.stringify({ valid: false, ready: false, issues: [{ code: error.code, path: error.path }] }));
    process.exitCode = 1;
  } else {
    console.error(error instanceof UsageError ? error.message : 'Could not produce the review. Check the files and output location.');
    process.exitCode = 2;
  }
}
