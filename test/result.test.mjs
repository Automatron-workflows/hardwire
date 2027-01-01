import assert from 'node:assert/strict';
import test from 'node:test';
import { findPort, normalizePanel, validateResult } from 'hardwire';
import { validateResult as validateBrowserResult } from 'hardwire/browser';
import { cataloguePanel } from '../examples/consumer.mjs';

const portFor = expects => normalizePanel({
  panel: 'hardwire.panel/1', origin: 'https://example.com',
  ports: [{ id: 'read', kind: 'read', summary: 'Read one value.', expects }],
}).ports[0];

test('a catalogue result must match the reviewed projection on both entry points', () => {
  const { port } = findPort(cataloguePanel, 'search_catalogue');
  for (const check of [validateResult, validateBrowserResult]) {
    const records = [{ id: '1', name: 'Desk lamp' }];
    const snapshot = check(port, records);
    records[0].name = 'Replaced';
    assert.deepEqual(snapshot, [{ id: '1', name: 'Desk lamp' }]);
    for (const record of [{ id: '1' }, { id: '1', name: 7 }]) {
      assert.throws(() => check(port, [record]), { code: 'hardwire_result_invalid', path: 'result[0].name' });
    }
    assert.throws(() => check(port, [{ ...records[0], 'internal-note': 'private-value' }]), error => {
      assert.equal(error.code, 'hardwire_result_invalid');
      assert.equal(error.path, 'result[0]');
      assert.doesNotMatch(error.message, /internal-note|private-value/);
      return true;
    });
  }
});

test('an optional write-only field cannot be returned or echoed', () => {
  const port = portFor({ type: 'object', properties: {
    token: { type: 'string', writeOnly: true, enum: ['private-token'] },
  } });
  assert.deepEqual(validateResult(port, {}), {});
  assert.throws(() => validateResult(port, { token: 'private-token' }), error => {
    assert.equal(error.code, 'hardwire_result_invalid');
    assert.equal(error.path, 'result.token');
    assert.doesNotMatch(error.message, /private-token/);
    return true;
  });
});

test('result validation accepts scalar roots and distinguishes an absent schema from null', () => {
  for (const [type, value] of [['null', null], ['boolean', false], ['integer', 0], ['number', 1.25], ['string', '']]) {
    assert.equal(validateResult(portFor({ type, enum: [value] }), value), value);
  }
  assert.throws(() => validateResult(portFor({ type: 'string', enum: ['active'] }), 'pending'),
    { code: 'hardwire_result_invalid', path: 'result' });
  assert.throws(() => validateResult(portFor(undefined), null), { code: 'hardwire_result_undeclared', path: 'port.expects' });
  assert.throws(() => validateResult(undefined, []), { code: 'hardwire_panel_invalid' });
});

test('open result fields and untyped arrays still require independent bounded JSON data', () => {
  const port = portFor({ type: 'array' });
  const cycle = {}; cycle.self = cycle;
  let accessed = false;
  for (const bad of [undefined, Infinity, new Date(), cycle, Array(3), 'é'.repeat(32768),
    { get value() { accessed = true; return 'hidden'; } }]) {
    assert.throws(() => validateResult(port, [bad]), { code: 'hardwire_result_invalid', path: 'result' });
  }
  assert.equal(accessed, false);
  const original = { nested: [1] };
  const items = validateResult(port, [original]);
  const open = validateResult(portFor({ type: 'object', additionalProperties: true }), original);
  original.nested.push(2);
  assert.deepEqual(items, [{ nested: [1] }]);
  assert.deepEqual(open, { nested: [1] });
});
