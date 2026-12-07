import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { zipSync } from 'fflate';
import { packBundle, unpackBundle, validateManifest } from '../scripts/bundle-archive.mjs';
import { bundleManifest } from '../scripts/bundle-metadata.mjs';

async function stage(t) {
  const dir = await mkdtemp(join(tmpdir(), 'hardwire archive '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('MCPB schema rejects malformed metadata before packaging', async t => {
  const source = await stage(t);
  const manifest = bundleManifest('0.9.0');
  validateManifest(manifest);
  for (const change of [{ manifest_version: undefined }, { manifest_version: '0.4' },
    { author: {} }, { homepage: 'invalid' }, { server: {} }, { extra: true }]) {
    await writeFile(join(source, 'manifest.json'), JSON.stringify({ ...manifest, ...change }));
    await assert.rejects(packBundle(source), /Invalid MCPB/);
  }
});

test('bundle round trip preserves bytes and excludes development artifacts', async t => {
  const source = await stage(t), target = await stage(t);
  const manifest = JSON.stringify(bundleManifest('0.9.0'));
  await writeFile(join(source, 'manifest.json'), manifest);
  await writeFile(join(source, 'server.mjs.map'), 'ignored');
  const bytes = await packBundle(source);
  assert.deepEqual(await packBundle(source), bytes);
  await unpackBundle(bytes, target);
  assert.deepEqual(await readdir(target), ['manifest.json']);
  assert.equal(await readFile(join(target, 'manifest.json'), 'utf8'), manifest);
});

test('reject unsafe or ambiguous paths before writing any files', async t => {
  const dir = await stage(t);
  const data = new Uint8Array([1]);
  for (const path of ['../escape', '/absolute', 'C:/file', 'src\\file', 'src/./file', 'aux.txt', 'FILE']) {
    const bytes = zipSync({ file: data, [path]: data });
    await assert.rejects(unpackBundle(bytes, dir), /Unsafe or duplicate/);
    assert.deepEqual(await readdir(dir), []);
  }
});
