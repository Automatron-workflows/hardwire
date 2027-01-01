import { designMeasurement, validateMeasurement } from '../src/measurement.mjs';
import { measurementReport } from './measurement-report.mjs';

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
function decision({ title, signal, reason }, advice) {
  const row = document.createElement('details');
  const summary = document.createElement('summary');
  const label = document.createElement('span');
  const ruling = document.createElement('span');
  const detail = document.createElement('span');
  ruling.dataset.ruling = signal.disposition;
  ruling.textContent = rulings[signal.disposition];
  label.append(title, ruling);
  detail.textContent = reason;
  summary.append(label, detail);

  // Only surface implementation details the validated plan actually supplies.
  const spec = signal.contract ?? signal;
  const facts = document.createElement('dl');
  for (const [name, value, code] of [
    ['Rule', signal.rule, true],
    ['Why', signal.rationale],
    ['Event', spec.event, true],
    ['When', spec.trigger],
    ['Count once per', spec.deduplicateBy, true],
    ['Exclude', spec.exclude],
    ['Next step', signal.next === advice ? null : signal.next],
  ]) {
    if (!value) continue;
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    term.textContent = name;
    const content = code ? definition.appendChild(document.createElement('code')) : definition;
    content.textContent = value;
    facts.append(term, definition);
  }
  row.append(summary, facts);
  row.ontoggle = () => {
    if (row.open) row.scrollIntoView({ block: 'start' });
  };
  return row;
}

function coverageRow({ title, signal }, paths) {
  const row = document.createElement('tr');
  const header = document.createElement('th');
  const source = document.createElement('code');
  for (const part of signal.source.split('.')) {
    if (source.hasChildNodes()) source.append('.', document.createElement('wbr'));
    source.append(part);
  }
  header.scope = 'row';
  header.append(title, source);
  row.append(header);
  for (const path of paths) {
    const cell = row.insertCell();
    const covered = signal.evidence.paths.includes(path);
    cell.dataset.covered = String(covered);
    cell.textContent = covered ? 'Listed' : 'Missing';
  }
  return row;
}

function render({ brief, plan }) {
  const [{ signals, comparable }] = plan.goals;
  const ledger = signals.outcome.source === 'orders.paid';
  const name = ledger ? 'Order ledger' : 'Browser receipt';
  const { start, outcome, resolution } = signals;
  const { paths, windowHours: hours } = plan.decision;
  const covered = paths.filter(path => outcome.evidence.paths.includes(path));
  const ready = plan.ready && comparable;
  const rows = [
    { title: 'Eligible requests', signal: start,
      reason: 'Count each checkout request once, before the store assigns a route.' },
    { title: 'Paid orders', signal: outcome,
      reason: ready
        ? 'Match each paid order to its original request. Ignore duplicate confirmations.'
        : 'An agent can complete a purchase without loading the receipt page.' },
    { title: 'Final status', signal: resolution,
      reason: ready
        ? 'Add one event for the final status. Include cancellations and requests still open after ' + hours + ' hours.'
        : 'Wait for payment evidence on both routes before adding an event.' },
  ];

  el('question').textContent = ready ? 'Both accounted for.' : 'Can we count both?';
  el('question').dataset.ready = String(ready);
  routes.dataset.source = ledger ? 'ledger' : 'receipt';
  routes.setAttribute('aria-label', ready
    ? 'The order ledger covers both shopper and agent purchases.'
    : 'The browser receipt covers shopper purchases and misses agent purchases.');
  el('source-name').textContent = el('source').textContent = name;
  el('count').textContent = covered.length + ' of ' + paths.length + ' routes';
  const proposed = rows.filter(({ signal }) => signal.contract);
  el('events').textContent = proposed.length
    ? proposed.length + ' · ' + proposed.map(row => row.title).join(', ')
    : 'None';
  el('verdict').dataset.ready = String(ready);
  el('verdict').textContent = ready ? 'Ready for review' : 'Blocked';
  el('description').textContent = ready
    ? 'The ledger records paid orders for both routes. Only the final status needs a new event.'
    : 'An agent can pay without opening the receipt page. Counting receipts leaves those orders out.';
  el('action').textContent = ledger ? 'Back to receipt' : 'Try the order ledger';
  el('change').classList.toggle('primary', !ready);
  el('inspect-plan').classList.toggle('primary', ready);

  el('context').textContent = name + ' · ' + hours + ' hour window';
  el('brief').textContent = JSON.stringify(brief, null, 2);
  el('plan').textContent = JSON.stringify(plan, null, 2);
  el('review-file').download = routes.dataset.source + '-review.html';
  el('review-file').href = 'data:text/html;charset=utf-8,' + encodeURIComponent(measurementReport(plan));
  el('signals').replaceChildren(...rows.map(row => decision(row, plan.nextReview?.action)));
  el('measure').textContent = 'For each original route, what share of eligible checkout requests lead to a paid order within ' + hours + ' hours?';
  document.querySelector('#coverage tbody').replaceChildren(...rows.map(row => coverageRow(row, paths)));
  el('advice').textContent = plan.nextReview?.action ??
    'Ask the store team to verify that each paid order links to its original checkout request.';
  routes.hidden = document.querySelector('.summary').hidden = false;
  el('change').hidden = el('inspect-plan').hidden = false;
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
  download.hidden = view !== 'brief' && view !== 'plan';
  el('review-file').hidden = !download.hidden;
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
  for (const row of inspector.querySelectorAll('details')) row.open = false;
  inspect('decisions');
  inspector.showModal();
  // A hidden dialog retains its last scroll position until it has a layout.
  el('decisions').scrollTop = 0;
};
el('close').onclick = () => inspector.close();
try {
  const response = await fetch(new URL('../examples/measurement/coverage.json', import.meta.url));
  if (!response.ok) throw new Error('Missing brief');
  const receipt = evaluate(await response.json());
  const ledger = evaluate(withLedger(receipt.brief));
  // The illustration and copy describe one specific gap and one proposed event.
  const { decision, goals, nextReview } = receipt.plan;
  const { start, outcome, resolution } = ledger.plan.goals[0].signals;
  if (decision.paths.join() !== 'human,delegated' || goals.length !== 1 ||
      goals[0].signals.outcome.source !== 'store.browser_receipt' ||
      nextReview?.rule !== 'source.path_gap' || nextReview.missing.join() !== 'delegated' ||
      !ledger.plan.ready || start.disposition !== 'reuse' || outcome.disposition !== 'reuse' ||
      resolution.disposition !== 'design') throw new Error('Unexpected coverage');
  render(receipt);
  el('change').onclick = () => render(routes.dataset.source === 'ledger' ? receipt : ledger);
} catch {
  el('description').textContent = 'Could not verify the checkout example. Reload it to try again.';
  el('retry').hidden = false;
  el('retry').onclick = () => location.reload();
}
