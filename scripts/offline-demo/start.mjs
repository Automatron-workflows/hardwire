// Entry point at the root of the extracted preview.
import { startDemo } from './examples/demo/server.mjs';

export const { origin, server } = await startDemo({ port: 0 });
console.log('Watch the film', origin + '/playground/');
console.log('Try the actions', origin + '/playground/experiment.html');
console.log('Review a form', origin + '/playground/form.html');
console.log('Try a team rule', origin + '/playground/policy.html');
console.log('Measure checkout completion', origin + '/playground/measurement.html');
console.log('Press Ctrl+C to stop the demo.');
