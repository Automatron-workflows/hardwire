import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { unzipSync } from 'fflate';
import { assets, buildShopModule, shopCapture, shopModule } from '../../examples/demo/assets.mjs';

test('the offline demo builds reproducibly and runs outside the checkout', async t => {
  const root = new URL('../../', import.meta.url);
  const stage = await mkdtemp(join(tmpdir(), 'hardwire preview '));
  t.after(() => rm(stage, { recursive: true, force: true }));
  const build = async TZ => {
    execFileSync(process.execPath, [fileURLToPath(new URL('scripts/build-demo.mjs', root))],
      { cwd: stage, env: { ...process.env, TZ }, timeout: 30000 });
    return Promise.all(['offline-demo', 'developer-pilot'].map(name =>
      readFile(new URL('output/Hardwire-' + name + '.zip', root))));
  };
  const archives = await build('UTC');
  const otherZone = await build('America/Los_Angeles');
  for (const [i, archive] of archives.entries()) {
    assert.ok(archive.equals(otherZone[i]), 'ZIP bytes changed with the timezone');
    await verifyArchive(root, join(stage, String(i)), archive, i === 1);
  }
});

async function verifyArchive(root, stage, archive, pilot) {
  const files = unzipSync(archive);
  const extras = pilot ? ['NOTES.txt'] : ['Watch.mp4', 'Invoice-example.txt'];
  const expected = ['START-HERE.txt', 'start.mjs', ...extras, 'LICENSE',
    'examples/demo/assets.mjs', 'examples/demo/server.mjs', 'examples/demo/panel.json',
    'examples/demo/page.html', shopCapture, ...assets];
  assert.deepEqual(Object.keys(files).sort(), expected.map(name => 'Hardwire/' + name).sort());
  for (const name of expected) {
    const path = join(stage, 'Hardwire', name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, files['Hardwire/' + name]);
  }
  const originals = pilot ? [['START-HERE.txt', 'scripts/offline-demo/PILOT.txt'], ['NOTES.txt', 'scripts/offline-demo/NOTES.txt']]
    : [['Watch.mp4', '.github/assets/developer-pilot.mp4'],
    ['Invoice-example.txt', 'examples/corpus/invoice/page.html']];
  for (const [name, source] of originals) {
    assert.ok((await readFile(new URL(source, root))).equals(files['Hardwire/' + name]));
  }
  const { server, origin, task } = await import(pathToFileURL(join(stage, 'Hardwire/start.mjs')).href);
  try {
    assert.equal(server.address().address, '127.0.0.1');
    if (pilot) {
      assert.equal(task, origin + '/playground/form.html');
      assert.equal((await fetch(task)).status, 200);
      assert.equal((await fetch(origin + '/NOTES.txt')).status, 404);
    }
    for (const path of ['playground/', ...assets]) {
      const response = await fetch(origin + '/' + path);
      assert.equal(response.status, 200, path);
      const source = path === 'playground/' ? 'playground/index.html' : path;
      assert.ok((await readFile(new URL(source, root))).equals(new Uint8Array(await response.arrayBuffer())), path);
    }
    assert.equal(await (await fetch(origin + '/' + shopModule)).text(), await buildShopModule());
    assert.equal((await fetch(origin + '/' + shopCapture)).status, 404);
    assert.equal((await fetch(origin + '/Watch.mp4')).status, 404);
    assert.equal((await fetch(origin + '/playground/', { method: 'POST' })).status, 405);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
