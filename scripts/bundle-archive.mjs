// Packaging is restricted to Hardwire's staged Node bundle.
import { readFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { zipSync, unzipSync } from 'fflate';

const schema = JSON.parse(await readFile(new URL('./vendor/mcpb/mcpb-manifest-v0.3.schema.json', import.meta.url)));
const validate = addFormats(new Ajv()).compile(schema);

export function validateManifest(manifest) {
  if (!validate(manifest) || manifest.manifest_version !== '0.3') {
    throw new Error('Invalid MCPB 0.3 manifest');
  }
}

export async function packBundle(stage) {
  const entries = Object.create(null);
  async function add(prefix) {
    const dir = join(stage, prefix);
    const names = await readdir(dir, { withFileTypes: true });
    for (const entry of names.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      const path = prefix + entry.name;
      if (path === 'node_modules/.package-lock.json' || /\.(map|d\.ts)$/.test(path)) continue;
      if (entry.isDirectory()) await add(path + '/');
      else if (entry.isFile()) entries[path] = await readFile(join(stage, path));
      else throw new Error('Unexpected link or special file in bundle');
    }
  }
  await add('');
  validateManifest(JSON.parse(entries['manifest.json']));
  return zipSync(entries, { mtime: new Date(2000, 0, 1), level: 6 });
}

export async function unpackBundle(bytes, stage) {
  const seen = new Set();
  let total = 0;
  const files = unzipSync(bytes, {
    filter({ name, originalSize }) {
      const key = name.toLowerCase();
      const parts = name.split('/');
      if (key === '__proto__' || seen.has(key) || parts.some(part => !/^[a-z0-9_@.+-]+$/i.test(part) ||
          /\.$/.test(part) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part))) {
        throw new Error('Unsafe or duplicate bundle path');
      }
      seen.add(key);
      total += originalSize;
      if (seen.size > 5000 || total > 64 * 1024 * 1024) throw new Error('Bundle exceeds extraction limits');
      return true;
    },
  });
  for (const [name, contents] of Object.entries(files)) {
    const file = join(stage, name);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, contents, { flag: 'wx' });
  }
}
