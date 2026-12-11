import { inferFromHtml, toPanelDraft } from '../src/browser.mjs';

const el = id => document.getElementById(id);
const shop = new URLSearchParams(location.search).get('sample') === 'shop';
if (shop) {
  document.title = 'Hardwire | Review a checkout';
  el('subject').textContent = 'Same cart.';
  el('question').textContent = 'Review or buy?';
  el('left').textContent = 'Submit button';
  el('right').textContent = 'Inferred action';
  el('caution').textContent = 'Only quantity enters the draft. Verify the item, total, currency and delivery details with the owner.';
}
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

function invoiceExample() {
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
  return { source, label, origin: 'https://billing.example.com' };
}

function shopExample() {
  const label = matched ? 'Buy' : 'Review cart';
  const source = `<form id="checkout" action="/api/orders" method="post">
  <input name="sku[]" type="hidden" value="sample">
  <label>Quantity <input name="qty" type="number" required></label>
  <button type="submit">${label}</button>
</form>`;
  return { source, label, origin: 'https://shop.example.com' };
}

function render() {
  const { source, label, origin } = shop ? shopExample() : invoiceExample();
  const report = inferFromHtml(source, { origin });
  const draft = toPanelDraft(report);
  const [port] = draft.ports;
  const payment = port.kind === 'payment';
  el('amount').textContent = shop ? label : `€${amount}`;
  el('label').textContent = shop ? (payment ? 'Place order' : 'Write') : label;
  el('scene-result').dataset.state = payment ? 'good' : shop ? 'neutral' : 'error';
  el('verdict').textContent = payment ? 'Payment intent detected' : shop ? 'No purchase instruction' : 'Prices disagree';
  if (shop) {
    el('explanation').textContent = payment
      ? 'Buy matches the order route, item and quantity. The price is unknown.'
      : 'The form asks to review the cart. A purchase would need stronger evidence.';
  } else {
    el('explanation').textContent = payment
      ? 'The price, currency and payment route agree.'
      : 'Hardwire flags a write and leaves the payment unconfirmed.';
  }
  el('approval').textContent = port.confirmation === 'owner' ? 'Owner confirmation required' : 'User confirmation required';
  el('markup').textContent = source;
  el('schema').textContent = JSON.stringify(draft, null, 2);
  el('advance').textContent = matched ? 'Replay' : shop ? 'Change the label to Buy' : 'Match the button price';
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
