// Shared by the local server, static site and offline preview.
import { readFile } from 'node:fs/promises';

// Serve the original synthetic capture as inert text, never as a live form.
// The browser uses its existing module policy and needs no network permission.
export const shopCapture = 'examples/corpus/shop/page.html';
export const shopModule = 'playground/shop-sample.mjs';
export async function buildShopModule() {
  const html = await readFile(new URL('../../' + shopCapture, import.meta.url), 'utf8');
  return `export default ${JSON.stringify(html)};\n`;
}

export const assets = Object.freeze([
  ...['index.html', 'styles.css', 'app.mjs', 'art.mjs', 'model.mjs', 'worker.mjs', 'samples.mjs', 'comparison.mjs', 'experiment.html', 'experiment.css', 'experiment.mjs', 'experiment-model.mjs', 'form.html', 'form.css', 'form.mjs', 'policy.html', 'policy.css', 'policy.mjs', 'choices.html', 'choices.css', 'choices.mjs', 'invoice.html', 'invoice.css', 'invoice.mjs'].map(name => `playground/${name}`),
  'examples/ci/preferences.json', 'examples/ci/action.test.mjs',
  'playground/experiment-art.mjs',
  'playground/example.css',
  'playground/measurement.html', 'playground/measurement.css', 'playground/measurement.mjs',
  'playground/measurement-report.mjs',
  'examples/measurement/coverage.json',
  ...['browser', 'panel-schema', 'canonical', 'infer-html', 'mcp', 'score'].map(name => `src/${name}.mjs`),
  'src/measurement.mjs', 'src/measurement-brief.mjs', 'src/measurement-contracts.mjs',
]);
