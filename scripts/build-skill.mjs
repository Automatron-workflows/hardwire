// Bundle only the local review, its reference cases and the planner it uses.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';

const root = new URL('../', import.meta.url);
const skill = 'hardwire-measurement';
const source = new URL('.agents/skills/' + skill + '/', root);
const entries = {};
for (const path of [
  'LICENSE',
  'scripts/measurement/review.mjs', 'playground/measurement-report.mjs',
  'src/measurement.mjs', 'src/measurement-contracts.mjs', 'src/measurement-brief.mjs',
  'src/canonical.mjs', 'src/panel-schema.mjs', 'src/read-json.mjs',
  'docs/MEASUREMENT.md', 'docs/MEASUREMENT-PLAYBOOK.md', 'docs/MEASUREMENT-PILOT.md',
  'examples/measurement/checkout.json', 'examples/measurement/coverage.json',
  'examples/measurement/product.json', 'examples/measurement/review.json', 'examples/measurement/corpus.json',
]) entries[skill + '/' + path] = await readFile(new URL(path, root));

const instructions = await readFile(new URL('SKILL.md', source), 'utf8');
entries[skill + '/SKILL.md'] = Buffer.from(instructions.replaceAll('](../../../', '](./'));
entries[skill + '/agents/openai.yaml'] = await readFile(new URL('agents/openai.yaml', source));
await mkdir(new URL('output/', root), { recursive: true });
const file = 'output/' + skill + '.zip';
await writeFile(new URL(file, root), zipSync(entries, { mtime: new Date(2000, 0, 1), level: 6 }));
console.log('Built ' + file);
