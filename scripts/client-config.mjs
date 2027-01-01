import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Generate exact paths without touching a user's client configuration.
const args = process.argv.slice(2);
let name = 'hardwire';
let serverArgs = [fileURLToPath(new URL('../src/mcp-server.mjs', import.meta.url))];
if (args.length) {
  const [mode, project, source, database] = args;
  const sqlite = args.length === 4 && source === '--sqlite' && Boolean(database);
  if (mode !== '--catalogue' || !project || (args.length !== 2 && !sqlite)) {
    console.error('Usage: node client-config.mjs [--catalogue project-directory [--sqlite database]]');
    process.exit(2);
  }
  name = 'catalogue';
  serverArgs = [resolve(project, 'catalogue-server.mjs')];
  if (sqlite) serverArgs.push('--sqlite', resolve(project, database));
  else serverArgs.push(resolve(project, 'catalogue.json'));
}
console.log(JSON.stringify({ mcpServers: { [name]: { command: process.execPath, args: serverArgs } } }, null, 2));
