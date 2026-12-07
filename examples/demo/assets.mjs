// Shared by the local server, static site and offline preview.
export const assets = Object.freeze([
  ...['index.html', 'styles.css', 'app.mjs', 'art.mjs', 'model.mjs', 'worker.mjs', 'samples.mjs', 'comparison.mjs', 'experiment.html', 'experiment.css', 'experiment.mjs', 'experiment-model.mjs', 'form.html', 'form.css', 'form.mjs', 'policy.html', 'policy.css', 'policy.mjs', 'choices.html', 'choices.css', 'choices.mjs', 'invoice.html', 'invoice.css', 'invoice.mjs'].map(name => `playground/${name}`),
  'examples/ci/preferences.json', 'examples/ci/action.test.mjs',
  ...['browser', 'panel-schema', 'canonical', 'infer-html', 'mcp', 'score'].map(name => `src/${name}.mjs`),
]);
