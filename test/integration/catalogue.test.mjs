import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

test('one catalogue connection reads the configured file, refuses bad data and recovers after replacement', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hardwire public records '));
  const file = join(dir, 'public rows.json');
  const server = fileURLToPath(new URL('../../examples/catalogue-server.mjs', import.meta.url));
  const client = new Client({ name: 'catalogue-integration', version: '1' });
  const search = args => client.callTool({ name: 'search_catalogue', arguments: args });
  async function refused(code) {
    const response = await search({ query: 'atlas' });
    assert.equal(response.isError, true);
    assert.equal(response.structuredContent, undefined);
    assert.deepEqual(response.content, [{ type: 'text', text: code }]);
  }
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [server, file], stderr: 'pipe' }));
    await refused('catalogue_unavailable');
    const record = { id: 'book-7', name: 'World Atlas' };
    const json = JSON.stringify([record]);
    await writeFile(file, json.padEnd(65536));
    assert.deepEqual((await search({ query: 'aTLaS' })).structuredContent, { items: [record] });
    assert.deepEqual((await search({ query: 'lamp' })).structuredContent, { items: [] });
    const override = await search({ query: 'atlas', path: 'private-test-value' });
    assert.equal(override.isError, true);
    assert.doesNotMatch(JSON.stringify(override), /private-test-value/);
    for (const bad of [json.padEnd(65537), '[broken private-test-value', Buffer.from([0xff])]) {
      await writeFile(file, bad);
      await refused('catalogue_unavailable');
    }
    // Even a nonmatching private row invalidates the public source.
    await writeFile(file, JSON.stringify([record, { id: '2', name: 'Other', internal: 'private-test-value' }]));
    await refused('hardwire_result_invalid');
    await writeFile(file + '.new', JSON.stringify([{ ...record, name: 'Pocket Atlas' }]));
    await rename(file + '.new', file);
    assert.deepEqual((await search({ query: 'atlas' })).structuredContent, { items: [{ id: 'book-7', name: 'Pocket Atlas' }] });
    await writeFile(file, '[]');
    assert.deepEqual((await search({ query: '' })).structuredContent, { items: [] });
  } finally {
    await client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('discovery and live reads use the public fields reviewed by a different project', async () => {
  // Stage under this package so the copied application resolves the installed SDK.
  const output = fileURLToPath(new URL('../../output/', import.meta.url));
  await mkdir(output, { recursive: true });
  const dir = await mkdtemp(join(output, 'book project '));
  const client = new Client({ name: 'book-project', version: '1' });
  const file = join(dir, 'catalogue.json');
  const configFile = join(dir, 'catalogue.config.json');
  const config = {
    origin: 'https://books.example.com', summary: 'Find books by title.', searchField: 'title',
    recordSchema: { type: 'object', properties: {
      sku: { type: 'string' }, title: { type: 'string' },
      inventory: { type: 'object', properties: { available: { type: 'boolean' } }, required: ['available'] },
    }, required: ['sku', 'title', 'inventory'] },
  };
  const row = { sku: 'book-7', title: 'World Atlas', inventory: { available: false } };
  const search = query => client.callTool({ name: 'search_catalogue', arguments: { query } });
  try {
    for (const name of ['catalogue-server.mjs', 'consumer.mjs', 'catalogue.mjs']) {
      await copyFile(new URL('../../examples/' + name, import.meta.url), join(dir, name));
    }
    await writeFile(configFile, JSON.stringify(config));
    await writeFile(file, JSON.stringify([row]));
    const generator = fileURLToPath(new URL('../../scripts/client-config.mjs', import.meta.url));
    const entry = JSON.parse(execFileSync(process.execPath, [generator, '--catalogue', '.'], { cwd: dir })).mcpServers.catalogue;
    await client.connect(new StdioClientTransport({ ...entry, cwd: tmpdir(), stderr: 'pipe' }));
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(tool => tool.name), ['search_catalogue']);
    const [tool] = tools;
    assert.match(tool.description, /Find books by title/);
    assert.match(tool.inputSchema.properties.query.description, /title/);
    const advertised = tool.outputSchema.properties.items.items;
    assert.deepEqual(advertised.required, ['inventory', 'sku', 'title']);
    assert.equal(advertised.properties.inventory.properties.available.type, 'boolean');
    assert.deepEqual((await search('aTLas')).structuredContent, { items: [row] });
    assert.deepEqual((await search('book-7')).structuredContent, { items: [] });
    await writeFile(configFile, JSON.stringify({ ...config, searchField: 'sku' }));
    assert.deepEqual((await search('atlas')).structuredContent, { items: [row] });
    for (const inventory of [{ available: 'false' }, { available: false, internal: 'private-test-value' }]) {
      await writeFile(file, JSON.stringify([{ ...row, inventory }]));
      const response = await search('atlas');
      assert.equal(response.isError, true);
      assert.equal(response.structuredContent, undefined);
      assert.deepEqual(response.content, [{ type: 'text', text: 'hardwire_result_invalid' }]);
    }
  } finally {
    await client.close();
    await rm(dir, { recursive: true, force: true });
  }
});
