// Build the guided walkthrough and the independent task from the same app.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';
import { assets, shopCapture } from '../examples/demo/assets.mjs';

const root = new URL('../', import.meta.url);
const shared = {};
for (const name of ['LICENSE', 'examples/demo/assets.mjs', 'examples/demo/server.mjs',
  'examples/demo/panel.json', 'examples/demo/page.html', shopCapture, ...assets]) {
  shared['Hardwire/' + name] = await readFile(new URL(name, root));
}

async function build(name, files) {
  const entries = { ...shared };
  for (const [path, source] of Object.entries(files)) {
    entries['Hardwire/' + path] = await readFile(new URL(source, root));
  }
  // ZIP encodes local calendar time. Use the same date in every timezone.
  const archive = zipSync(entries, { mtime: new Date(2000, 0, 1), level: 6 });
  await writeFile(new URL('output/' + name, root), archive);
  console.log('Built output/' + name);
}

await mkdir(new URL('output/', root), { recursive: true });
await build('Hardwire-offline-demo.zip', {
  'START-HERE.txt': 'scripts/offline-demo/START-HERE.txt',
  'start.mjs': 'scripts/offline-demo/start.mjs',
  'Watch.mp4': '.github/assets/developer-pilot.mp4',
  'Invoice-example.txt': 'examples/corpus/invoice/page.html',
});
await build('Hardwire-developer-pilot.zip', {
  'START-HERE.txt': 'scripts/offline-demo/PILOT.txt',
  'start.mjs': 'scripts/offline-demo/pilot.mjs',
  'NOTES.txt': 'scripts/offline-demo/NOTES.txt',
});

// The observer sheet stays outside both participant archives.
await writeFile(new URL('output/Hardwire-observer.html', root),
  await readFile(new URL('scripts/offline-demo/observer.html', root)));
console.log('Built output/Hardwire-observer.html');
