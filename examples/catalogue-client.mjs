// Query the application's fixed catalogue tool over stdio.
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

async function main(args) {
  const serverArgs = [fileURLToPath(new URL('./catalogue-server.mjs', import.meta.url))];
  if (args[0] === '--data' || args[0] === '--sqlite') {
    if (!args[1]) throw new Error('Usage: node catalogue-client.mjs [--data json-file | --sqlite database] [query]');
    if (args[0] === '--sqlite') serverArgs.push('--sqlite');
    serverArgs.push(args[1]);
    args = args.slice(2);
  }
  if (args.length > 1) throw new Error('Put a search containing spaces inside quotes.');
  const client = new Client({ name: 'catalogue-client', version: '1.0.0' });
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: serverArgs, stderr: 'pipe' }));
    const response = await client.callTool({ name: 'search_catalogue', arguments: { query: args[0] ?? 'lamp' } });
    if (response.isError || !Array.isArray(response.structuredContent?.items)) {
      throw new Error('Catalogue search failed. Check the public source, declared fields and 64 KiB limit.');
    }
    console.log(JSON.stringify(response.structuredContent));
  } finally {
    await client.close();
  }
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
