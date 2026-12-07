import { inferFromHtml, toPanelDraft } from '../src/browser.mjs';

const el = id => document.getElementById(id);
const amount = '24.00';
let matched = false;

function inspect(id) {
  for (const button of document.querySelectorAll('#evidence [aria-controls]')) {
    const target = button.getAttribute('aria-controls');
    button.setAttribute('aria-pressed', String(target === id));
    el(target).hidden = target !== id;
    el(target).scrollTop = 0;
  }
}

function render() {
  const label = `Pay €${matched ? amount : '25.00'}`;
  const source = `<form action="/bills/pay" method="post">
  <input type="hidden" name="invoiceId" value="sample">
  <input name="amount" type="number" required
    min="${amount}" max="${amount}" value="${amount}">
  <select name="currency" required>
    <option value="EUR">EUR</option>
  </select>
  <button type="submit">${label}</button>
</form>`;
  const report = inferFromHtml(source, { origin: 'https://billing.example.com' });
  const draft = toPanelDraft(report);
  const [port] = draft.ports;
  const payment = port.kind === 'payment';
  el('amount').textContent = `€${amount}`;
  el('label').textContent = label;
  el('scene-result').dataset.state = payment ? 'good' : 'error';
  el('verdict').textContent = payment ? 'Payment intent detected' : 'Prices disagree';
  el('explanation').textContent = payment
    ? 'The price, currency and payment route agree.'
    : 'Hardwire flags a write and leaves the payment unconfirmed.';
  el('approval').textContent = port.confirmation === 'owner' ? 'Owner confirmation required' : 'Review the approval requirement';
  el('markup').textContent = source;
  el('schema').textContent = JSON.stringify(draft, null, 2);
  el('advance').textContent = matched ? 'Replay' : 'Match the button price';
  el('advance').hidden = el('evidence').hidden = false;
}

for (const button of document.querySelectorAll('#evidence [aria-controls]')) {
  button.onclick = () => inspect(button.getAttribute('aria-controls'));
}
el('advance').onclick = () => {
  matched = !matched;
  if (!matched) {
    el('evidence').open = false;
    inspect('markup');
  }
  render();
};
render();
