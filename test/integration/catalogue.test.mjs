import assert from 'node:assert/strict';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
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
