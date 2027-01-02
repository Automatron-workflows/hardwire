import { normalizePanel } from '../src/browser.mjs';

const el = id => document.getElementById(id);
const change = el('change');
let original, withoutConsent;

function evaluate(sample, removed) {
  const candidate = structuredClone(sample);
  const preference = candidate.ports.find(item => item.id === 'set-email');
  if (removed) preference.confirmation = 'none';
  const panel = normalizePanel(candidate);
  const port = panel.ports.find(item => item.id === 'set-email');
  const passes = panel.origin === 'https://app.example.com' &&
    port.kind === 'write' && port.confirmation === 'user';

  return { passes, confirmation: port.confirmation };
}

function render(stage) {
  const removed = stage === 'blocked';
  const complete = stage === 'restored';
  const { passes, confirmation } = removed ? withoutConsent : original;
  el('simulation').dataset.stage = stage;
  el('confirmation').textContent = confirmation === 'user' ? 'User consent' : 'No consent';
  el('format').textContent = 'Valid';
  el('rule').textContent = passes ? 'Passed' : 'Blocked';
  el('rule').dataset.state = passes ? 'good' : 'error';
  el('verdict').textContent = passes ? complete ? 'Consent restored' : 'Checks pass' : 'Change blocked';
  el('reason').textContent = passes
    ? complete ? 'Use the starter files to check this rule in your project.'
      : 'This team requires consent even when an email change can be undone.'
    : 'The format allows this change. The team requires consent.';
  change.textContent = removed ? 'Restore confirmation' : 'Remove confirmation';
  change.hidden = complete;
  el('again').hidden = !complete;
  el('starter').open = el('commands').open = false;
  if (complete) el('get-starter').focus();
}

change.onclick = () => render(el('simulation').dataset.stage === 'ready' ? 'blocked' : 'restored');
el('again').onclick = () => {
  render('ready');
  change.focus();
};

try {
  const response = await fetch(new URL('../examples/ci/preferences.json', import.meta.url));
  if (!response.ok) throw new Error();
  const sample = await response.json();
  original = evaluate(sample, false);
  withoutConsent = evaluate(sample, true);
  if (!original.passes || withoutConsent.passes) throw new Error();
  render('ready');
} catch {
  el('reason').textContent = 'Could not read the sample contract. Reload the page or check the starter files below.';
}
