import { designMeasurement, validateMeasurement } from '../src/measurement.mjs';
import { measurementReport, routeState, rulings } from './measurement-report.mjs';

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

function decision({ title, signal }) {
  const row = document.createElement('details');
  const summary = document.createElement('summary');
  const ruling = document.createElement('span');
  ruling.dataset.ruling = signal.disposition;
  ruling.textContent = rulings[signal.disposition];
  summary.append(title, ruling);

  // Only surface implementation details the validated plan actually supplies.
  const spec = signal.contract ?? signal;
  const facts = document.createElement('dl');
  for (const [name, value, code] of [
    ['Source', signal.source, true],
    ['Why', signal.rationale],
    ['Event', spec.event, true],
    ['When', spec.trigger],
    ['Count once per', spec.deduplicateBy, true],
    ['Exclude', spec.exclude],
    ['Rule', signal.rule, true],
    ['Next step', signal.next],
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
    if (row.open && !el('decisions').hidden) row.scrollIntoView({ block: 'nearest' });
  };
  return row;
}

function coverageRow({ title, signal }, paths) {
  const row = document.createElement('tr');
  const header = document.createElement('th');
  header.scope = 'row';
  header.textContent = title;
  row.append(header);
  for (const path of paths) {
    const cell = row.insertCell();
    cell.dataset.state = cell.textContent = routeState(signal, path);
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
    { title: 'Eligible requests', signal: start },
    { title: 'Paid orders', signal: outcome },
    { title: 'Final status', signal: resolution },
  ];

  el('question').textContent = ready ? 'Both recorded.' : 'One receipt.';
  routes.dataset.source = ledger ? 'ledger' : 'receipt';
  routes.setAttribute('aria-label', ready
    ? 'The ledger covers shopper and agent payments.'
    : 'Only the shopper sees the receipt. Both orders are paid.');
  el('source-name').textContent = el('source').textContent = name;
  el('count').textContent = covered.length + ' of ' + paths.length + ' routes';
  el('verdict').dataset.ready = String(ready);
  el('verdict').textContent = ready ? 'Ready for review' : 'Blocked';
  el('description').textContent = ready
    ? 'The ledger counts payments even without a receipt.'
    : 'An agent can pay without opening the receipt page.';
  el('action').textContent = ledger ? 'Back to receipt' : 'Try the order ledger';
  el('change').classList.toggle('primary', !ready);
  el('inspect-plan').classList.toggle('primary', ready);

  el('alternate').textContent = ledger ? 'View receipt' : 'View ledger';
  el('brief').textContent = JSON.stringify(brief, null, 2);
  el('plan').textContent = JSON.stringify(plan, null, 2);
  el('review-file').download = routes.dataset.source + '-review.html';
  el('review-file').href = 'data:text/html;charset=utf-8,' + encodeURIComponent(measurementReport(plan));
  const list = el('signals');
  list.replaceChildren(...rows.map((row, i) => {
    const detail = decision(row);
    if (inspector.open && list.children[i]?.open) detail.open = true;
    return detail;
  }));
  el('measure').textContent = 'What share of eligible requests on each route lead to payment within ' + hours + ' hours?';
  document.querySelector('#coverage tbody').replaceChildren(...rows.map(row => coverageRow(row, paths)));
  el('advice').textContent = ready
    ? 'Add one event for final status, including checkouts still open after ' + hours + ' hours.'
    : 'Check the ledger for agent payments before comparing completion rates.';
  routes.hidden = false;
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
    el('save-json').textContent = 'Save ' + view + ' JSON';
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
  if (decision.paths.join() !== 'human,delegated' || goals.length !== 1 || receipt.plan.purchaseState !== 'paid' ||
      goals[0].signals.outcome.source !== 'store.browser_receipt' ||
      nextReview?.rule !== 'source.path_gap' || nextReview.missing.join() !== 'delegated' ||
      !ledger.plan.ready || start.disposition !== 'reuse' || outcome.disposition !== 'reuse' ||
      resolution.disposition !== 'design') throw new Error('Unexpected coverage');
  render(receipt);
  function changeSource() {
    render(routes.dataset.source === 'ledger' ? receipt : ledger);
    if (inspector.open) inspect(inspector.querySelector('[aria-pressed="true"]').getAttribute('aria-controls'));
  }
  el('change').onclick = el('swap').onclick = changeSource;
} catch {
  el('description').textContent = 'Could not verify the checkout example. Reload it to try again.';
  el('retry').hidden = false;
  el('retry').onclick = () => location.reload();
}
