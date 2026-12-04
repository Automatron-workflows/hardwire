// Shared by the local server, static site and offline preview.
export const assets = Object.freeze([
  ...['index.html', 'styles.css', 'app.mjs', 'art.mjs', 'model.mjs', 'worker.mjs', 'samples.mjs', 'comparison.mjs', 'experiment.html', 'experiment.css', 'experiment.mjs', 'experiment-model.mjs', 'form.html', 'form.css', 'form.mjs'].map(name => `playground/${name}`),
  ...['browser', 'panel-schema', 'canonical', 'infer-html', 'mcp', 'score'].map(name => `src/${name}.mjs`),
]);
