import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const sqlite = process.getBuiltinModule?.('node:sqlite');
const skip = !sqlite?.StatementSync.prototype.iterate;
const example = fileURLToPath(new URL('../../examples/', import.meta.url));
const generator = fileURLToPath(new URL('../../scripts/client-config.mjs', import.meta.url));

test('one agent connection reads only committed public book records', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hardwire view '));
  const file = join(dir, 'live books.sqlite');
  const client = new Client({ name: 'bookstore', version: '1' });
  let owner;
  const search = query => client.callTool({ name: 'search_catalogue', arguments: { query } });
  async function refused(code) {
    const response = await search('atlas');
    assert.equal(response.isError, true);
    assert.equal(response.structuredContent, undefined);
    assert.deepEqual(response.content, [{ type: 'text', text: code }]);
  }
  try {
    const config = execFileSync(process.execPath, [generator, '--catalogue', example, '--sqlite', file]);
    const { catalogue } = JSON.parse(config).mcpServers;
    await client.connect(new StdioClientTransport({ ...catalogue, cwd: dir, stderr: 'pipe' }));
    assert.deepEqual((await client.listTools()).tools.map(tool => tool.name), ['search_catalogue']);
    await refused('catalogue_unavailable');
    await assert.rejects(access(file), { code: 'ENOENT' });
    owner = new sqlite.DatabaseSync(file);
    owner.exec(await readFile(join(example, 'catalogue-demo.sql'), 'utf8'));
    const atlas = { id: 'book-7', name: 'World Atlas' };
    assert.deepEqual((await search('aTLas')).structuredContent, { items: [atlas] });
    assert.deepEqual((await search('%')).structuredContent, { items: [] });
    owner.exec("BEGIN; UPDATE books SET title = 'Pocket Atlas' WHERE sku = 'book-7'");
    assert.deepEqual((await search('atlas')).structuredContent, { items: [atlas] });
    owner.exec('COMMIT');
    assert.deepEqual((await search('pocket')).structuredContent, { items: [{ ...atlas, name: 'Pocket Atlas' }] });
    owner.exec(`DROP VIEW hardwire_catalogue;
      CREATE VIEW hardwire_catalogue AS SELECT json_object('id', sku, 'name', title, 'note', editorial_note) AS record_json FROM books`);
    await refused('hardwire_result_invalid');
    owner.exec('DROP VIEW hardwire_catalogue; CREATE TABLE hardwire_catalogue(record_json TEXT)');
    await refused('catalogue_unavailable');
  } finally {
    owner?.close();
    await client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the public view has a 64 KiB UTF8 array budget and rejects invalid records before matching', { skip }, async () => {
  const { callReadTool } = await import('../../examples/consumer.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'hardwire utf16 '));
  const file = join(dir, 'inventory.sqlite');
  const db = new sqlite.DatabaseSync(file);
  const search = () => callReadTool('search_catalogue', { query: 'CAFÉ' }, { sqliteFile: file });
  try {
    db.exec(`PRAGMA encoding = 'UTF-16be';
      CREATE TABLE public_records (document);
      CREATE VIEW hardwire_catalogue AS SELECT document AS record_json FROM public_records`);
    const record = { id: 'book', name: 'Café' };
    const json = JSON.stringify(record);
    const insert = db.prepare('INSERT INTO public_records VALUES (?)');
    insert.run(json + ' '.repeat(65534 - Buffer.byteLength(json)));
    assert.deepEqual((await search()).result, [record]);
    insert.run('{}');
    await assert.rejects(search(), /catalogue_unavailable/);
    db.exec('DELETE FROM public_records');
    insert.run(json);
    for (const bad of [null, Buffer.from(json), 'broken', json.padEnd(70000), JSON.stringify({ id: 'different', internal: 'private' })]) {
      insert.run(bad);
      await assert.rejects(search());
      db.exec('DELETE FROM public_records WHERE rowid > 1');
    }
    assert.deepEqual((await search()).result, [record]);
  } finally {
    db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
