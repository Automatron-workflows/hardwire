// A real official-SDK client launches the server and checks its stdio lifecycle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { buildTrace } from '../src/index.mjs';
import { cataloguePanel } from '../examples/consumer.mjs';

const client = new Client({ name: 'hardwire-smoke', version: '0.5.0' });
const transport = new StdioClientTransport({ command: process.execPath,
  args: [process.argv[2] ?? fileURLToPath(new URL('../src/mcp-server.mjs', import.meta.url))], stderr: 'pipe' });
const timer = setTimeout(() => { console.error('MCP check timed out'); process.exit(1); }, 30000);
try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 5);
  assert.ok(tools.every(t => t.annotations.readOnlyHint && !t.annotations.openWorldHint));
  const panel_json = JSON.stringify(cataloguePanel);
  const call = async (name, args) => {
    const response = await client.callTool({ name, arguments: args });
    assert.notEqual(response.isError, true, JSON.stringify(response));
    return JSON.parse(response.content.find(c => c.type === 'text').text);
  };
  assert.equal((await call('hardwire_inspect_panel', { panel_json })).audit.readable, 1);
  assert.equal((await call('hardwire_compile_panel', { panel_json })).tools[0].name, 'search_catalogue');
  const html = readFileSync(new URL('../examples/corpus/blog/page.html', import.meta.url), 'utf8');
  assert.ok((await call('hardwire_infer_html', { origin: 'https://blog.example.com', html })).draft.ports.length);
  const shop = await call('hardwire_infer_html', { origin: 'https://shop.example.com',
    html: readFileSync(new URL('../examples/corpus/shop/page.html', import.meta.url), 'utf8') });
  assert.deepEqual(shop.draft.ports.map(port => port.id).sort(), ['newsletter', 'place-order', 'search']);
  const order = shop.draft.ports.find(port => port.id === 'place-order');
  assert.equal(order.kind, 'payment');
  assert.equal(order.confirmation, 'owner');
  assert.deepEqual(Object.keys(order.parameters.properties), ['qty']);
  assert.ok(!JSON.stringify(shop).includes('demo-1'));
  const cart = '<form id="checkout" action="/orders" method="post"><input type="hidden" name="sku"><input name="qty" type="number" required></form>';
  const buy = '<button form="checkout">Buy</button>';
  const quote = '<button form="checkout" name="mode" value="private-quote">Get a quote</button>';
  const review = html => call('hardwire_infer_html', { origin: 'https://shop.example.com', html });
  assert.equal((await review(cart + buy)).draft.ports[0].kind, 'payment');
  const wrapped = await review(cart + '<input form="checkout" type="hidden" name="csrf_token" value="private-request">' +
    buy.replace('Buy', '<span class="label">Buy</span>'));
  assert.deepEqual(wrapped.draft.ports, [{ ...order, endpoint: '/orders' }]);
  assert.doesNotMatch(JSON.stringify(wrapped), /csrf_token|private-request/);
  const competing = await review(cart + buy + quote);
  assert.deepEqual(competing.draft.ports.map(port => [port.kind, port.confirmation]), [['write', 'owner']]);
  assert.ok(!JSON.stringify(competing).includes('private-quote'));
  const invoice = await call('hardwire_infer_html', { origin: 'https://invoice.example.com',
    html: readFileSync(new URL('../examples/corpus/invoice/page.html', import.meta.url), 'utf8') });
  assert.equal(invoice.draft.ports[0].kind, 'payment');
  assert.equal(invoice.draft.ports[0].confirmation, 'owner');
  assert.match(invoice.inference.candidates[0].reviewNotes.join(' '), /owner approval/);
  assert.equal(Object.hasOwn(invoice.draft.ports[0], 'reviewNotes'), false);
  assert.deepEqual(Object.keys(invoice.draft.ports[0].parameters.properties).sort(), ['amount', 'currency']);
  const settings = await call('hardwire_infer_html', { origin: 'https://example.com',
    html: '<form action="/preferences" method="post"><input type="checkbox" name="marketingEmails"><button>Save</button></form>' });
  const settingsJson = JSON.stringify(settings.draft);
  assert.equal(settings.draft.ports[0].confirmation, 'user');
  assert.equal((await call('hardwire_validate_params', { panel_json: settingsJson, port_id: 'preferences', params_json: '{"marketingEmails":false}' })).valid, true);
  assert.equal((await client.callTool({ name: 'hardwire_validate_params', arguments: {
    panel_json: settingsJson, port_id: 'preferences', params_json: '{"marketingEmails":"false"}' } })).isError, true);
  assert.equal((await call('hardwire_compile_panel', { panel_json: settingsJson })).tools[0].inputSchema.properties.marketingEmails.type, 'boolean');
  assert.equal((await call('hardwire_validate_params', { panel_json, port_id: 'search-catalogue', params_json: '{"query":"lamp"}' })).valid, true);
  const trace = buildTrace({ panel: cataloguePanel, port: 'search-catalogue', params: { query: 'lamp' } });
  assert.equal((await call('hardwire_verify_trace', { panel_json, trace_json: JSON.stringify(trace) })).valid, true);
  trace.params.query = 'tampered';
  assert.equal((await call('hardwire_verify_trace', { panel_json, trace_json: JSON.stringify(trace) })).valid, false);
  for (const args of [{ panel_json: '{}' }, { panel_json, extra: true }, { panel_json: 42 }, { panel_json: 'x'.repeat(262145) }]) {
    assert.equal((await client.callTool({ name: 'hardwire_inspect_panel', arguments: args })).isError, true);
  }
  // A compiled application tool is never added to this server's executable set.
  try {
    const rejected = await client.callTool({ name: 'search_catalogue', arguments: { query: 'lamp' } });
    assert.equal(rejected.isError, true);
  } catch (error) { assert.notEqual(error.code, 'ERR_ASSERTION'); }
  await client.ping();
  assert.equal((await client.listTools()).tools.length, 5);
  console.log('MCP smoke check passed: official SDK client; five tools; inference, validation, trace and rejection checks; clean shutdown.');
} finally {
  await client.close();
  clearTimeout(timer);
}
