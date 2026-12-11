import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Generate exact paths without touching a user's client configuration.
const args = process.argv.slice(2);
let name = 'hardwire';
let serverArgs = [fileURLToPath(new URL('../src/mcp-server.mjs', import.meta.url))];
if (args.length) {
  if (args.length !== 2 || args[0] !== '--catalogue') {
    console.error('Usage: node client-config.mjs [--catalogue project-directory]');
    process.exit(2);
  }
  name = 'catalogue';
  serverArgs = ['catalogue-server.mjs', 'catalogue.json'].map(file => resolve(args[1], file));
}
console.log(JSON.stringify({ mcpServers: { [name]: { command: process.execPath, args: serverArgs } } }, null, 2));
