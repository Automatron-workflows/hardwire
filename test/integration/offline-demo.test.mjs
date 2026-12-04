import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { unzipSync } from 'fflate';
import { assets } from '../../examples/demo/assets.mjs';

test('the offline demo builds reproducibly and runs outside the checkout', async t => {
  const root = new URL('../../', import.meta.url);
  const stage = await mkdtemp(join(tmpdir(), 'hardwire preview '));
  t.after(() => rm(stage, { recursive: true, force: true }));
  const build = async TZ => {
    execFileSync(process.execPath, [fileURLToPath(new URL('scripts/build-demo.mjs', root))],
      { cwd: stage, env: { ...process.env, TZ }, timeout: 30000 });
    return readFile(new URL('output/Hardwire-offline-demo.zip', root));
  };
  const archive = await build('UTC');
  assert.ok(archive.equals(await build('America/Los_Angeles')), 'ZIP bytes changed with the timezone');
  const files = unzipSync(archive);
  const expected = ['START-HERE.txt', 'start.mjs', 'Watch.mp4', 'Invoice-example.txt', 'LICENSE',
    'examples/demo/assets.mjs', 'examples/demo/server.mjs', 'examples/demo/panel.json',
    'examples/demo/page.html', ...assets];
  assert.deepEqual(Object.keys(files).sort(), expected.map(name => 'Hardwire/' + name).sort());
  for (const name of expected) {
    const path = join(stage, 'Hardwire', name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, files['Hardwire/' + name]);
  }
  for (const [name, source] of [['Watch.mp4', '.github/assets/developer-pilot.mp4'],
    ['Invoice-example.txt', 'examples/corpus/invoice/page.html']]) {
    assert.ok((await readFile(new URL(source, root))).equals(files['Hardwire/' + name]));
  }
  const { server, origin } = await import(pathToFileURL(join(stage, 'Hardwire/start.mjs')).href);
  try {
    assert.equal(server.address().address, '127.0.0.1');
    for (const path of ['playground/', ...assets]) {
      const response = await fetch(origin + '/' + path);
      assert.equal(response.status, 200, path);
      const source = path === 'playground/' ? 'playground/index.html' : path;
      assert.ok((await readFile(new URL(source, root))).equals(new Uint8Array(await response.arrayBuffer())), path);
    }
    assert.equal((await fetch(origin + '/Watch.mp4')).status, 404);
    assert.equal((await fetch(origin + '/playground/', { method: 'POST' })).status, 405);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
