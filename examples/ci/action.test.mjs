// Copy this test and preferences.json into the same directory in your app.
// Keep the team's expectations separate from the contract being reviewed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compilePanel, normalizePanel, validateParams } from 'hardwire';

const panel = normalizePanel(JSON.parse(readFileSync(new URL('./preferences.json', import.meta.url), 'utf8')));
const port = panel.ports.find(item => item.id === 'set-email');

test('changing email preferences still requires user confirmation', () => {
  assert.equal(panel.origin, 'https://app.example.com');
  assert.ok(port, 'Missing set-email action');
  assert.equal(port.kind, 'write');
  // The format permits an exemption for reversible writes. This team does not.
  assert.equal(port.confirmation, 'user', 'Email changes require user confirmation');
});

test('the agent must supply a boolean and no extra fields', () => {
  assert.deepEqual(validateParams(port, { enabled: false }), { enabled: false });
  for (const input of [{}, { enabled: 'false' }, { enabled: false, extra: true }]) {
    assert.throws(() => validateParams(port, input), { code: 'hardwire_params_invalid' });
  }
  const tool = compilePanel(panel).find(item => item.name === 'set_email');
  assert.deepEqual(tool.inputSchema, port.parameters);
});
