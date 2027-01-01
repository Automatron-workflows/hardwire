// Hash only the handoff files. Generated manifests describe a flat directory.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const files = [
  'Hardwire-brief.pdf', 'Hardwire-developer-pilot.zip', 'Hardwire-integration.zip',
  'Hardwire-observer.html', 'Hardwire-offline-demo.zip', 'Hardwire-replay.html',
  'Hardwire-source.zip', 'PRESENTER.txt', 'START-HERE.txt', 'VALIDATION.md', 'VERIFICATION.txt',
];

async function sums(directory) {
  const lines = [];
  for (const name of files) {
    const bytes = await readFile(join(directory, name));
    if (!bytes.length) throw new Error('Empty file: ' + name);
    lines.push(createHash('sha256').update(bytes).digest('hex') + '  ' + name + '\n');
  }
  return lines.join('');
}

export async function seal(directory) {
  await writeFile(join(directory, 'SHA256SUMS'), await sums(directory), { flag: 'wx' });
}

export async function verify(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const expected = new Set([...files, 'SHA256SUMS']);
  if (entries.length !== expected.size || entries.some(entry => !entry.isFile() || !expected.has(entry.name))) {
    throw new Error('Missing or unexpected handoff file. Check the original review folder.');
  }
  const supplied = (await readFile(join(directory, 'SHA256SUMS'), 'utf8')).split('\n');
  const actual = (await sums(directory)).split('\n');
  if (actual.length !== supplied.length) throw new Error('Invalid checksum manifest');
  for (const [i, line] of actual.entries()) {
    if (line !== supplied[i]) throw new Error('Checksum mismatch: ' + (files[i] ?? 'SHA256SUMS'));
  }
}
