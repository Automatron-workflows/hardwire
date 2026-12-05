import { startDemo } from './examples/demo/server.mjs';

export const { origin, server } = await startDemo({ port: 0 });
export const task = origin + '/playground/form.html';
console.log('Open the sample', task);
console.log('Press Ctrl+C to stop. The app does not send feedback.');
