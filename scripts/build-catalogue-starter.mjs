// Package the application together with the exact Hardwire library it imports.
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';
import { catalogue } from '../examples/catalogue.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const metadata = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const temp = await mkdtemp(join(tmpdir(), 'hardwire-catalogue-'));
const npm = (args, cwd) => execFileSync(process.execPath, [process.env.npm_execpath, ...args],
  { cwd, encoding: 'utf8', timeout: 90000 });
const json = value => JSON.stringify(value, null, 2) + '\n';
try {
  const [{ filename }] = JSON.parse(npm(['pack', '--json', '--ignore-scripts', '--pack-destination', temp], root));
  const manifest = {
    name: 'hardwire-catalogue-starter', version: '1.0.0', private: true, type: 'module', engines: metadata.engines,
    scripts: {
      demo: 'node catalogue-client.mjs --data catalogue.json',
      'demo:sqlite': 'node catalogue-sqlite-demo.mjs',
      start: 'node catalogue-server.mjs catalogue.json',
      'mcp:config': 'node node_modules/hardwire/scripts/client-config.mjs --catalogue .',
    },
    dependencies: { hardwire: 'file:' + filename, '@modelcontextprotocol/server': metadata.dependencies['@modelcontextprotocol/server'] },
    devDependencies: { '@modelcontextprotocol/client': metadata.devDependencies['@modelcontextprotocol/client'] },
  };
  await writeFile(join(temp, 'package.json'), json(manifest));
  npm(['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], temp);

  const files = {
    [filename]: await readFile(join(temp, filename)),
    'package.json': Buffer.from(json(manifest)),
    'package-lock.json': await readFile(join(temp, 'package-lock.json')),
    'catalogue.json': Buffer.from(json(catalogue)),
    'LICENSE': await readFile(join(root, 'LICENSE')),
    'README.md': await readFile(join(root, 'scripts/catalogue-starter.md')),
  };
  for (const name of ['catalogue.config.json', 'catalogue.mjs', 'consumer.mjs', 'catalogue-server.mjs',
    'catalogue-client.mjs', 'catalogue-sqlite.mjs', 'catalogue-sqlite-demo.mjs', 'catalogue-demo.sql']) {
    files[name] = await readFile(join(root, 'examples', name));
  }
  const archive = Object.fromEntries(Object.entries(files).map(([name, bytes]) => ['Hardwire-catalogue/' + name, bytes]));
  const out = join(root, 'output');
  await mkdir(out, { recursive: true });
  const stage = await mkdtemp(join(out, '.catalogue-'));
  try {
    const name = 'Hardwire-catalogue-starter.zip';
    await writeFile(join(stage, name), zipSync(archive, { mtime: new Date(2000, 0, 1), level: 6 }));
    await rename(join(stage, name), join(out, name));
    console.log('Built output/' + name);
  } finally { await rm(stage, { recursive: true, force: true }); }
} finally {
  await rm(temp, { recursive: true, force: true });
}
