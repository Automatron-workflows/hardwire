import { designMeasurement, validateMeasurement } from '../src/measurement.mjs';

const el = id => document.getElementById(id);
const inspector = el('inspector');
const routes = el('routes');

// This second synthetic source already records paid orders on both paths.
// The optional browser export is unnecessary when reusing the ledger.
function withLedger(original) {
  const brief = structuredClone(original);
  const [checkout] = brief.goals;
  delete checkout.destination;
  checkout.outcome = {
    ref: 'orders.paid', kind: 'existing', fact: 'order_confirmed', purchaseState: 'paid',
    fields: ['goal_id', 'occurred_at', 'order_id'],
    paths: ['human', 'delegated'], keySpace: 'checkout.request',
  };
  return brief;
}

function evaluate(brief) {
  const plan = designMeasurement(brief);
  const review = validateMeasurement(plan, brief);
  if (!review.valid) throw new Error('Invalid measurement plan');
  return { brief, plan };
}

const rulings = { reuse: 'Reuse', block: 'Block', ask: 'Ask', design: 'Design', skip: 'Skip' };
function decision(title, signal, reason) {
  const row = document.createElement('div');
  const label = document.createElement('dt');
  const ruling = document.createElement('span');
  const detail = document.createElement('dd');
  ruling.dataset.ruling = signal.disposition;
  ruling.textContent = rulings[signal.disposition];
  label.append(title, ruling);
  detail.textContent = reason;
  row.append(label, detail);
  return row;
}

function render({ brief, plan }) {
  const [{ signals, comparable }] = plan.goals;
  const ledger = signals.outcome.source === 'orders.paid';
  const name = ledger ? 'Order ledger' : 'Browser receipt';
  const { start, outcome, resolution } = signals;
  const paths = plan.decision.paths;
  const hours = plan.decision.windowHours;
  const covered = paths.filter(path => outcome.evidence.paths.includes(path));
  const ready = plan.ready && comparable;

  routes.dataset.source = ledger ? 'ledger' : 'receipt';
  routes.setAttribute('aria-label', ready
    ? 'The order ledger covers both shopper and agent purchases.'
    : 'The browser receipt covers shopper purchases and misses agent purchases.');
  el('source-name').textContent = el('source').textContent = name;
  el('count').textContent = covered.length + ' of ' + paths.length + ' routes';
  el('verdict').dataset.ready = String(ready);
  el('verdict').textContent = ready ? 'Ready' : 'Blocked';
  el('description').textContent = ready
    ? 'The ledger covers both routes. Compare how often checkout leads to a paid order within ' + hours + ' hours.'
    : 'An agent can pay without opening the receipt page. Counting browser receipts misses those orders.';
  el('action').textContent = ledger ? 'Try the browser receipt' : 'Try the order ledger';

  el('context').textContent = name + ' · ' + hours + ' hour window';
  el('brief').textContent = JSON.stringify(brief, null, 2);
  el('plan').textContent = JSON.stringify(plan, null, 2);
  document.querySelector('#decisions dl').replaceChildren(
    decision('Eligible requests', start, 'The store records each request before choosing a route.'),
    decision('Paid orders', outcome, ready
      ? 'Match each payment to the original request. Count a paid order only once.'
      : 'Counting browser receipts would leave out orders placed by agents.'),
    decision('Final status', resolution, ready
      ? 'Add one event for the final status. Include cancellations and requests still open after ' + hours + ' hours.'
      : 'Wait until both routes have payment evidence before adding a new event.'),
  );
  el('advice').textContent = plan.nextReview?.action ??
    'The design is ready for review. Verify the source records and request identifiers with the store team before use.';
  routes.hidden = el('change').hidden = document.querySelector('.summary').hidden = false;
}

function inspect(view) {
  inspector.scrollTop = 0;
  for (const button of inspector.querySelectorAll('[aria-controls]')) {
    const target = button.getAttribute('aria-controls');
    button.setAttribute('aria-pressed', String(target === view));
    el(target).hidden = target !== view;
    el(target).scrollTop = 0;
  }
  const download = el('download');
  download.hidden = view === 'decisions';
  if (!download.hidden) {
    download.download = routes.dataset.source + '-' + view + '.json';
    download.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(el(view).textContent + '\n');
    download.textContent = 'Download ' + view + ' ↓';
  }
}

for (const button of inspector.querySelectorAll('[aria-controls]')) {
  button.onclick = () => inspect(button.getAttribute('aria-controls'));
}
el('inspect-plan').onclick = () => {
  inspect('decisions');
  inspector.showModal();
};
el('close').onclick = () => inspector.close();
try {
  const response = await fetch(new URL('../examples/measurement/coverage.json', import.meta.url));
  if (!response.ok) throw new Error('Missing brief');
  const receipt = evaluate(await response.json());
  const ledger = evaluate(withLedger(receipt.brief));
  if (receipt.plan.nextReview?.rule !== 'source.path_gap' || !ledger.plan.ready) throw new Error('Unexpected coverage');
  render(receipt);
  el('change').onclick = () => render(routes.dataset.source === 'ledger' ? receipt : ledger);
} catch {
  el('description').textContent = 'Could not verify the checkout example. Reload the page to try again.';
}
