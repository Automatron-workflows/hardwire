// Build a review preview directly from tracked inputs, independent of Pages.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';
import { assets } from '../examples/demo/assets.mjs';

const root = new URL('../', import.meta.url);
const files = new Map([
  ['START-HERE.txt', 'scripts/offline-demo/START-HERE.txt'],
  ['start.mjs', 'scripts/offline-demo/start.mjs'],
  ['Watch.mp4', '.github/assets/developer-pilot.mp4'],
  ['Invoice-example.txt', 'examples/corpus/invoice/page.html'],
]);
for (const name of ['LICENSE', 'examples/demo/assets.mjs', 'examples/demo/server.mjs',
  'examples/demo/panel.json', 'examples/demo/page.html', ...assets]) {
  files.set(name, name);
}

const entries = {};
for (const [name, source] of files) {
  entries['Hardwire/' + name] = await readFile(new URL(source, root));
}
// ZIP encodes local calendar time. Freeze it so build time and timezone do
// not change the output for identical source bytes.
const archive = zipSync(entries, { mtime: new Date(2000, 0, 1), level: 6 });
await mkdir(new URL('output/', root), { recursive: true });
await writeFile(new URL('output/Hardwire-offline-demo.zip', root), archive);
console.log('Built output/Hardwire-offline-demo.zip. Extract it and run node start.mjs in Hardwire.');
