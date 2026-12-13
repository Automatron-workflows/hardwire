// Run a real stdio client against the application starter.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const server = process.argv[2] ?? fileURLToPath(new URL('../examples/catalogue-server.mjs', import.meta.url));
const client = new Client({ name: 'catalogue-demo', version: '1.0.0' });
try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [server], stderr: 'pipe' }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name), ['search_catalogue']);
  const [tool] = tools;
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.deepEqual(tool.outputSchema.properties.items.items.required, ['id', 'name']);
  const search = args => client.callTool({ name: tool.name, arguments: args });
  const found = await search({ query: 'lamp' });
  if (process.argv[3] === '--expect-invalid-result') {
    assert.equal(found.isError, true);
    assert.deepEqual(found.content, [{ type: 'text', text: 'hardwire_result_invalid' }]);
    assert.equal(found.structuredContent, undefined);
  } else {
    assert.deepEqual(found.structuredContent, { items: [{ id: 'lamp-1', name: 'Desk lamp' }] });
    console.log(tool.name, JSON.stringify(found.structuredContent));
    assert.deepEqual((await search({ query: 'no matches' })).structuredContent, { items: [] });
  }
  const rejected = await search({ query: 'private-test-value', 'private-test-key': 'private-test-value' });
  assert.equal(rejected.isError, true);
  assert.doesNotMatch(JSON.stringify(rejected), /private-test-/);
  await client.ping();
  console.log('An unknown field was rejected. The catalogue still responds.');
} finally {
  await client.close();
}
