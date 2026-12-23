import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { files, seal, verify } from '../scripts/poc/checksums.mjs';

test('a private handoff rejects a stale package, extra notes and a truncated manifest', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'hardwire review '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const name of files) await writeFile(join(dir, name), name);
  await seal(dir);
  await verify(dir);
  const pkg = 'Hardwire-integration.zip';
  await writeFile(join(dir, pkg), 'another build');
  await assert.rejects(verify(dir), /Checksum mismatch: Hardwire-integration.zip/);
  await assert.rejects(seal(dir), { code: 'EEXIST' });
  await writeFile(join(dir, pkg), pkg);
  await writeFile(join(dir, 'trials.json'), '{}');
  await assert.rejects(verify(dir), /unexpected/);
  await rm(join(dir, 'trials.json'));
  await writeFile(join(dir, 'SHA256SUMS'), '');
  await assert.rejects(verify(dir), /manifest/);
});
