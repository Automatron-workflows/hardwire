import { inferFromHtml, toPanelDraft } from '../src/browser.mjs';

const el = id => document.getElementById(id);
const shop = new URLSearchParams(location.search).get('sample') === 'shop';
if (shop) {
  document.title = 'Hardwire | Review a checkout';
  const link = document.querySelector('.try-link');
  link.href = './form.html?sample=shop';
  link.textContent = 'Inspect shop ↗';
  el('measure').hidden = false;
  el('subject').textContent = 'Same cart.';
  el('question').textContent = 'Different choices.';
  document.querySelector('.intro').textContent = 'Saved form only. No money moves.';
  el('left').textContent = 'Cart options';
  el('right').textContent = 'Draft action';
  el('caution').textContent = 'The buttons belong to the cart through the form attribute. Only quantity enters the draft. Verify the item, total, currency and delivery details with the owner.';
}
const amount = '24.00';
const actions = shop ? ['Change the label to Buy', 'Add a quote option', 'Replay'] : ['Match the button price', 'Replay'];
let step = 0;

function inspect(id) {
  for (const button of document.querySelectorAll('#evidence [aria-controls]')) {
    const target = button.getAttribute('aria-controls');
    button.setAttribute('aria-pressed', String(target === id));
    el(target).hidden = target !== id;
    el(target).scrollTop = 0;
  }
}

function invoiceExample() {
  const label = `Pay €${step === 1 ? amount : '25.00'}`;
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
  const label = step === 0 ? 'Review cart' : 'Buy';
  const quote = step === 2 ? '\n<button form="checkout" name="mode" value="quote">Get a quote</button>' : '';
  const source = `<form id="checkout" action="/api/orders" method="post">
  <input name="sku[]" type="hidden" value="sample">
  <label>Quantity <input name="qty" type="number" required></label>
</form>
<button form="checkout" type="submit">${label}</button>${quote}`;
  return { source, label: quote ? 'Buy or quote' : label, origin: 'https://shop.example.com' };
}

function render() {
  const { source, label, origin } = shop ? shopExample() : invoiceExample();
  const report = inferFromHtml(source, { origin });
  const draft = toPanelDraft(report);
  const [port] = draft.ports;
  const payment = port.kind === 'payment';
  if (shop) {
    const ambiguous = !payment && port.confirmation === 'owner';
    el('amount').textContent = label;
    el('label').textContent = payment ? 'Place order' : 'Write';
    el('scene-result').dataset.state = payment ? 'good' : ambiguous ? 'error' : 'neutral';
    if (ambiguous) {
      el('verdict').textContent = 'One form, two choices';
      el('explanation').textContent = 'Both buttons use the same address. Check which one the user chose.';
    } else if (payment) {
      el('verdict').textContent = 'Purchase intent detected';
      el('explanation').textContent = 'Buy matches the item, quantity and order route. The price is unknown.';
    } else {
      el('verdict').textContent = 'No purchase instruction';
      el('explanation').textContent = 'The button asks to review the cart. The server could still change it.';
    }
  } else {
    el('amount').textContent = `€${amount}`;
    el('label').textContent = label;
    el('scene-result').dataset.state = payment ? 'good' : 'error';
    el('verdict').textContent = payment ? 'Payment intent detected' : 'Prices disagree';
    el('explanation').textContent = payment
      ? 'The price, currency and payment route agree.'
      : 'Hardwire flags a write and leaves the payment unconfirmed.';
  }
  el('approval').textContent = port.confirmation === 'owner' ? 'Owner confirmation required' : 'User confirmation required';
  el('markup').textContent = source;
  el('schema').textContent = JSON.stringify(draft, null, 2);
  el('advance').textContent = actions[step];
  el('advance').hidden = el('evidence').hidden = false;
}

for (const button of document.querySelectorAll('#evidence [aria-controls]')) {
  button.onclick = () => inspect(button.getAttribute('aria-controls'));
}
el('advance').onclick = () => {
  step = (step + 1) % actions.length;
  if (step === 0) {
    el('evidence').open = false;
    inspect('markup');
  }
  render();
};
render();
