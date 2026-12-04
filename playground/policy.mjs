import { normalizePanel } from '../src/browser.mjs';

const el = id => document.getElementById(id);
const change = el('change');
let sample;

function render(removed) {
  const candidate = structuredClone(sample);
  const preference = candidate.ports.find(item => item.id === 'set-email');
  if (removed) preference.confirmation = 'none';
  const panel = normalizePanel(candidate);
  const port = panel.ports.find(item => item.id === 'set-email');
  const passes = panel.origin === 'https://app.example.com' &&
    port.kind === 'write' && port.confirmation === 'user';

  el('confirmation').textContent = 'confirmation: ' + port.confirmation;
  el('format').textContent = '✓ Valid';
  el('rule').textContent = passes ? '✓ Consent required' : '× Consent missing';
  el('rule').dataset.state = passes ? 'good' : 'error';
  el('reason').textContent = passes
    ? 'Both checks pass. No email setting has changed.'
    : 'The format allows a reversible change without consent. The team test blocks it.';
  change.textContent = removed ? 'Restore confirmation' : 'Remove confirmation';
  change.onclick = () => {
    render(!removed);
    if (removed) {
      el('starter').open = true;
      el('starter').querySelector('summary').focus();
    } else el('starter').open = false;
  };
  change.hidden = false;
}

try {
  const response = await fetch(new URL('../examples/ci/preferences.json', import.meta.url));
  if (!response.ok) throw new Error();
  sample = await response.json();
  render(false);
} catch {
  el('reason').textContent = 'Could not read the sample contract. Reload the page or check the starter files below.';
}
