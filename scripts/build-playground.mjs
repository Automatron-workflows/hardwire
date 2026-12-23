// Build a self-contained static site from an explicit list of portable sources.
import { assets, buildShopModule, shopModule } from '../examples/demo/assets.mjs';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'output/playground');
await rm(output, { recursive: true, force: true });
await mkdir(resolve(output, 'src'), { recursive: true });
await mkdir(resolve(output, 'playground'), { recursive: true });
await mkdir(resolve(output, 'examples/ci'), { recursive: true });
await mkdir(resolve(output, 'examples/measurement'), { recursive: true });
for (const path of assets) await copyFile(resolve(root, path), resolve(output, path));
await writeFile(resolve(output, shopModule), await buildShopModule());
const html = await readFile(resolve(root, 'playground/index.html'), 'utf8');
await writeFile(resolve(output, 'index.html'), html.replace('./styles.css', './playground/styles.css').replace('./app.mjs', './playground/app.mjs'));
for (const page of ['experiment', 'form', 'policy', 'choices', 'invoice', 'measurement']) {
  const source = await readFile(resolve(root, `playground/${page}.html`), 'utf8');
  await writeFile(resolve(output, `${page}.html`), source
    .replaceAll('../examples/ci/', './examples/ci/')
    .replace(`./${page}.css`, `./playground/${page}.css`)
    .replace(`./${page}.mjs`, `./playground/${page}.mjs`));
}
await mkdir(resolve(output, 'assets'), { recursive: true });
await copyFile(resolve(root, 'docs/assets/demo.png'), resolve(output, 'assets/demo.png'));
await copyFile(resolve(root, 'LICENSE'), resolve(output, 'LICENSE'));
await writeFile(resolve(output, '.nojekyll'), '');
console.log('Static playground built in output/playground. No dependencies or secrets included.');
