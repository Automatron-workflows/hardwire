// Frozen expectations are data for implementers. Never regenerate them in CI.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as node from '../src/index.mjs';
import * as browser from '../src/browser.mjs';

const vectors = JSON.parse(readFileSync(new URL('../examples/conformance/panel-v1.json', import.meta.url), 'utf8'));
for (const api of [node, browser]) {
  const runtime = api === node ? 'Node' : 'portable';
  for (const { id, input, expected } of vectors.canonical) {
    test(`${runtime} canonical JSON · ${id}`, () => {
      assert.equal(api.canonicalJson(input), expected);
    });
  }
  for (const { id, input, canonical, digest, toolNames, calls } of vectors.panels) {
    test(`${runtime} panel · ${id}`, async () => {
      const panel = api.normalizePanel(input);
      assert.deepEqual(panel, JSON.parse(canonical));
      assert.equal(api.canonicalJson(panel), canonical);
      assert.equal(await (api.panelDigest ?? api.panelDigestAsync)(input), digest);
      assert.deepEqual(api.compilePanel(input).map(tool => tool.name), toolNames);
      for (const call of calls) {
        const port = panel.ports.find(item => item.id === call.port);
        assert.ok(port, call.port);
        const check = () => api.validateParams(port, call.params);
        if (call.error) assert.throws(check, { code: call.error });
        else {
          assert.equal(call.accepted, true);
          assert.deepEqual(check(), call.params);
        }
      }
    });
  }
  for (const { id, input, error } of vectors.invalid) {
    test(`${runtime} rejection · ${id}`, () => {
      assert.throws(() => api.normalizePanel(input), { code: error });
    });
  }
}
