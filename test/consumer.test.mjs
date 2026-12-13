import assert from 'node:assert/strict';
import test from 'node:test';
import { callReadTool, cataloguePanel, createCataloguePanel } from '../examples/consumer.mjs';
import { panelDigest, verifyTrace } from '../src/index.mjs';

test('a compiled tool invokes the known read handler and records its observed result', async () => {
  const { result, trace } = await callReadTool('search_catalogue', { query: 'lamp' });
  assert.deepEqual(result, [{ id: 'lamp-1', name: 'Desk lamp' }]);
  assert.equal(trace.outcome.status, 'succeeded');
  assert.match(trace.outcome.resultDigest, /^sha256:[a-f0-9]{64}$/);
  assert.equal(verifyTrace(trace, { panel: cataloguePanel }), true);
  result[0].name = 'Changed by caller';
  assert.equal((await callReadTool('search_catalogue', { query: 'lamp' })).result[0].name, 'Desk lamp');
});

test('the consumer refuses unknown tools, invalid arguments and changed panel policy', async () => {
  await assert.rejects(callReadTool('delete_catalogue', {}), /tool_not_allowed/);
  await assert.rejects(callReadTool('search_catalogue', { query: 42 }), { code: 'hardwire_params_invalid' });
  await assert.rejects(callReadTool('search_catalogue', { query: 'lamp', url: 'https://other.example' }), { code: 'hardwire_params_invalid' });
  for (const change of [
    p => { p.revision = 'unreviewed'; },
    p => { p.ports[0].confirmation = 'owner'; },
    p => { p.ports[0].endpoint = 'https://other.example/read'; },
  ]) {
    const panel = structuredClone(cataloguePanel);
    change(panel);
    await assert.rejects(callReadTool('search_catalogue', { query: 'lamp' }, { panel }), /panel_revision_not_reviewed/);
  }
});

test('the project must declare a public record and a required searchable string', () => {
  const config = {
    origin: 'https://books.example.com', summary: 'Search public books.', searchField: 'title',
    recordSchema: { type: 'object', properties: { title: { type: 'string' }, sku: { type: 'string' } }, required: ['title', 'sku'] },
  };
  const reviewed = createCataloguePanel(config);
  assert.notEqual(panelDigest(reviewed), panelDigest(createCataloguePanel({ ...config, searchField: 'sku' })));
  assert.throws(() => createCataloguePanel({ ...config, kind: 'write' }), /configuration/);
  for (const searchField of ['missing', 'constructor', '']) {
    assert.throws(() => createCataloguePanel({ ...config, searchField }), /searchField/);
  }
  const withRecord = changes => createCataloguePanel({ ...config, recordSchema: { ...config.recordSchema, ...changes } });
  assert.throws(() => withRecord({ required: ['sku'] }), /searchField/);
  assert.throws(() => withRecord({ additionalProperties: true }), /closed public record/);
  assert.throws(() => withRecord({ properties: { ...config.recordSchema.properties, title: { type: 'number' } } }), /searchField/);
  for (const extra of [{ type: 'string', writeOnly: true }, { type: 'array' },
    { type: 'array', items: { type: 'object', additionalProperties: true } }]) {
    assert.throws(() => withRecord({ properties: { ...config.recordSchema.properties, extra } }), /closed public record/);
  }
});
