// Application-owned consumer example. No arbitrary URL execution or credentials.
import { createHash } from 'node:crypto';
import { open } from 'node:fs/promises';
import { searchCatalogue } from './catalogue.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildTrace, canonicalJson, compilePanel, findPort, normalizePanel,
  panelDigest, validateParams, validateResult, verifyTrace,
} from 'hardwire';

const catalogueByteLimit = 64 * 1024;

// Public records must enumerate every field they can return, including nested fields.
function publicSchema(schema) {
  if (schema.type === 'object') return !schema.additionalProperties && Object.values(schema.properties).every(publicSchema);
  if (schema.type === 'array') return Boolean(schema.items) && publicSchema(schema.items);
  return !schema.writeOnly;
}

export function createCataloguePanel(config) {
  const keys = ['origin', 'revision', 'summary', 'searchField', 'recordSchema'];
  if (!config || typeof config !== 'object' || Array.isArray(config) || Object.keys(config).some(key => !keys.includes(key))) {
    throw new Error('Unrecognized catalogue configuration.');
  }
  const { origin, revision, summary, searchField, recordSchema } = config;
  if (typeof searchField !== 'string' || !searchField) throw new Error('Configure a searchField.');
  const panel = normalizePanel({
    panel: 'hardwire.panel/1', origin, revision,
    ports: [{
      id: 'search-catalogue', kind: 'read', summary,
      parameters: { properties: { query: { type: 'string', description: `Case insensitive substring of ${searchField}.` } }, required: ['query'] },
      expects: { type: 'array', items: recordSchema },
    }],
  });
  const record = panel.ports[0].expects.items;
  if (record?.type !== 'object' || !publicSchema(record)) {
    throw new Error('Declare a closed public record schema with typed array items and readable fields.');
  }
  if (!record.required.includes(searchField) || record.properties[searchField].type !== 'string') {
    throw new Error('searchField must name a required string in recordSchema.');
  }
  return panel;
}

// Load the project contract once and read current records on every call.
const config = await readJsonFile(new URL('./catalogue.config.json', import.meta.url)).catch(() => {
  throw new Error('Supply catalogue.config.json as a UTF8 JSON file of at most 64 KiB.');
});
export const cataloguePanel = createCataloguePanel(config);
const searchField = config.searchField;
const reviewedDigest = panelDigest(cataloguePanel);

// Replace this application function with an existing, authorized read service.
// The model chooses arguments, never source code, URLs, headers or credentials.
const handlers = new Map([['search-catalogue', searchCatalogue]]);

// The application selects this path at startup. Bound the read even if the file grows.
async function readJsonFile(path) {
  const limit = catalogueByteLimit;
  const file = await open(path, 'r');
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > limit) throw new Error('catalogue_unavailable');
    const chunks = [];
    for await (const chunk of file.createReadStream({ start: 0, end: limit, autoClose: false })) {
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    if (bytes.length > limit) throw new Error('catalogue_unavailable');
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } finally {
    await file.close();
  }
}

async function readCatalogueRows(port, catalogueFile, sqliteFile) {
  if (sqliteFile !== undefined) {
    if (catalogueFile !== undefined) throw new Error('choose_one_catalogue_source');
    const { readPublicView } = await import('./catalogue-sqlite.mjs');
    return validateResult(port, readPublicView(sqliteFile, catalogueByteLimit));
  }
  if (catalogueFile !== undefined) return validateResult(port, await readJsonFile(catalogueFile));
}

export async function callReadTool(name, args, { panel: input = cataloguePanel, catalogueFile, sqliteFile } = {}) {
  const panel = normalizePanel(input);
  if (panelDigest(panel) !== reviewedDigest) throw new Error('panel_revision_not_reviewed');
  const resolved = findPort(panel, name);
  if (!resolved) throw new Error('tool_not_allowed');
  const { port } = resolved;
  if (port.kind !== 'read' || port.confirmation !== 'none' || port.preconditions.length) {
    throw new Error('policy_not_supported');
  }
  const handler = handlers.get(port.id);
  if (!handler) throw new Error('handler_not_registered');
  const params = validateParams(port, args);
  const rows = await readCatalogueRows(port, catalogueFile, sqliteFile);
  const result = validateResult(port, await handler(params, rows, searchField));
  const resultDigest = `sha256:${createHash('sha256').update(canonicalJson(result)).digest('hex')}`;
  const trace = buildTrace({ panel, port, params, actor: 'demo-consumer',
    outcome: { status: 'succeeded', resultDigest } });
  if (!verifyTrace(trace, { panel })) throw new Error('trace_verification_failed');
  return { result, trace };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const response = await callReadTool('search_catalogue', { query: 'lamp' });
  console.log(JSON.stringify({
    tools: compilePanel(cataloguePanel).map(tool => tool.name),
    ...response,
  }, null, 2));
}
