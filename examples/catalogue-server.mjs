// The application's MCP entry point for its public catalogue.
import { McpServer, fromJsonSchema } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { findPort, HardwireError } from 'hardwire';
import { callReadTool, cataloguePanel } from './consumer.mjs';

const args = process.argv.slice(2);
const sqlite = args[0] === '--sqlite';
if (sqlite ? args.length !== 2 || !args[1] : args.length > 1) {
  throw new Error('Usage: node catalogue-server.mjs [public-catalogue.json | --sqlite database]');
}
const source = sqlite ? { sqliteFile: args[1] } : { catalogueFile: args[0] };
const { tool, port } = findPort(cataloguePanel, 'search_catalogue');
const outputSchema = {
  type: 'object', properties: { items: port.expects }, required: ['items'], additionalProperties: false,
};

const handle = serveStdio(() => {
  const server = new McpServer({ name: 'public-catalogue', version: '1.0.0' }, { maxToolInputElements: 10000 });
  server.registerTool(tool.name, {
    description: tool.description,
    annotations: { ...tool.annotations, openWorldHint: false },
    inputSchema: fromJsonSchema(tool.inputSchema),
    outputSchema: fromJsonSchema(outputSchema),
  }, async args => {
    try {
      const { result } = await callReadTool(tool.name, args, source);
      const data = { items: result };
      return { structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }] };
    } catch (error) {
      const code = error instanceof HardwireError ? error.code : 'catalogue_unavailable';
      return { isError: true, content: [{ type: 'text', text: code }] };
    }
  });
  return server;
});
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void handle.close(); });
