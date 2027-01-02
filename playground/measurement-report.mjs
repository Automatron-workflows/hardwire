// Render only a validated reference design. No submitted markup or executable content.
import { PATHS, ROLES } from '../src/measurement-brief.mjs';

const text = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const templates = {
  sign_in: 'Sign in', invoice_payment: 'Invoice payment', preference_change: 'Preference change',
  checkout: 'Checkout', refund: 'Refund',
};
const facts = {
  eligible_start: 'Eligible requests', journey_resolved: 'Final status',
  session_established: 'New sessions', invoice_paid: 'Paid invoices',
  preference_changed: 'Saved changes', refund_confirmed: 'Confirmed refunds',
};
function signalName(signal, purchaseState) {
  if (signal.fact === 'order_confirmed' && purchaseState) {
    return purchaseState[0].toUpperCase() + purchaseState.slice(1) + ' orders';
  }
  return facts[signal.fact] ?? 'Confirmed orders';
}
const routes = { human: 'Human', assisted: 'Assisted', delegated: 'Delegated' };
export const rulings = { reuse: 'Reuse', design: 'Proposed', block: 'Blocked', ask: 'Pending', skip: 'Skip' };
const plural = (n, term) => n + ' ' + term + (n === 1 ? '' : 's');
const fields = entries => '<dl>' + entries.filter(([, value]) => value != null)
  .map(([name, value]) => `<div><dt>${name}</dt><dd>${text(value)}</dd></div>`).join('') + '</dl>';

// Listing a route in the brief doesn't mean its event already exists.
export function routeState(signal, path) {
  const paths = signal.evidence?.paths;
  if (!paths) return 'Unknown';
  if (!paths.includes(path)) return 'Missing';
  if (signal.contract) return 'Proposed';
  if (signal.disposition === 'ask') return 'Pending';
  return 'Listed';
}

function coverage({ signals }, paths) {
  const states = new Set();
  function cell(signal, path) {
    const state = routeState(signal, path);
    states.add(state);
    return `<td class="${state}"><span aria-hidden="true"></span><b class="sr">${state}</b></td>`;
  }
  return `<table>
    <caption class="sr">Routes listed by each source in the brief</caption>
    <thead><tr><th scope="col">Route</th><th scope="col">Start</th><th scope="col">Outcome</th><th scope="col">Status</th></tr></thead>
    <tbody>${paths.map(path => `<tr><th scope="row">${routes[path]}</th>${ROLES.map(role => cell(signals[role], path)).join('')}</tr>`).join('')}</tbody>
  </table>
  <ul class="key">${[...states].map(state => `<li class="${state}"><span aria-hidden="true"></span>${state}</li>`).join('')}</ul>`;
}

function signalRow(id, role, signal, purchaseState) {
  const { disposition, contract, source, rationale, next, rule, missing, evidence } = signal;
  const spec = contract ?? signal;
  const details = fields([
    ['Why', rationale], ['Missing', missing?.join(', ')], ['Required fact', signal.fact],
    ['Event', contract?.event], ['When', spec.trigger], ['Count once per', spec.deduplicateBy],
    ['Request key', evidence?.keySpace], ['Fields', (contract?.schema.required ?? signal.fields)?.join(', ')],
    ['Exclude', contract?.exclude], ['Mapping', contract?.mapping?.destination], ['Rule', rule], ['Next step', next],
  ]);
  return `<details data-role="${role}">
    <summary id="review-${id}-${role}"><span>${signalName(signal, purchaseState)}<code>${text(source ?? 'No source supplied')}</code></span>
      <strong class="${disposition}">${rulings[disposition]}</strong></summary>
    ${details}
  </details>`;
}

function metric({ metric, qa }) {
  if (!metric) return '';
  const cases = qa.map(({ given, ...results }) => `<li>${text(given)}<code>${text(Object.entries(results)
    .map(([key, value]) => key.replaceAll('_', ' ') + ' = ' + value).join(' · '))}</code></li>`).join('');
  return `<details class="metric"><summary>How to count and test</summary>
    ${fields([['Count', metric.numerator], ['Divide by', metric.denominator], ['Window', metric.window],
      ['Group by', metric.groupBy], ['Check', metric.reconciliation]])}
    <h3>Synthetic checks</h3><ol>${cases}</ol>
  </details>`;
}

function goalSection(goal, index, { decision, goals, purchaseState }) {
  const repeated = goals.some(other => other !== goal && other.template === goal.template);
  return `<section id="goal-${goal.id}" aria-labelledby="name-${goal.id}">
    <div><h2 id="name-${goal.id}"><small>${String(index + 1).padStart(2, '0')}</small>${templates[goal.template]}${repeated ? ' · ' + goal.id : ''}</h2>
      <p class="why">${text(goal.why ?? goal.signals.outcome.rationale)}</p>
      ${coverage(goal, decision.paths ?? PATHS)}
    </div>
    <div class="signals">${ROLES.map(role => signalRow(goal.id, role, goal.signals[role], purchaseState)).join('')}${metric(goal)}</div>
  </section>`;
}

function conclusion(plan) {
  const { goals, nextReview } = plan;
  if (nextReview) {
    const { goal, role, action, missing } = nextReview;
    const target = goals.find(g => g.id === goal);
    const signal = target.signals[role];
    const label = signal.disposition === 'block' ? 'Comparison blocked' : 'Evidence needed';
    const gap = signal.rule === 'source.path_gap'
      ? 'This source cannot confirm ' + signalName(signal, plan.purchaseState).toLowerCase() +
        ' on the ' + missing.join(' and ') + (missing.length === 1 ? ' route.' : ' routes.')
      : signal.rationale + (missing.length ? ' Missing ' + missing.join(', ') + '.' : '');
    return `<aside class="${signal.disposition}"><h2>${label}</h2><p>${text(gap)}</p>
      <p>${text(action)}</p><a href="#review-${goal}-${role}">Review ${templates[target.template].toLowerCase()} evidence ↓</a></aside>`;
  }
  const signals = goals.flatMap(goal => ROLES.map(role => ({ goal, role, signal: goal.signals[role] })));
  const events = signals.filter(({ signal }) => signal.contract);
  const proposal = events.length === 1
    ? 'One new event for ' + signalName(events[0].signal, plan.purchaseState).toLowerCase() + '.'
    : events.length ? plural(events.length, 'new event') + ' proposed.' : 'No new events needed.';
  const reuse = new Set(signals.filter(({ signal }) => signal.disposition === 'reuse').map(({ signal }) => signal.source)).size;
  const status = goals.some(g => g.comparable) ? 'Ready for review' : 'No comparison proposed';
  return `<aside class="reuse"><h2>${status}</h2>
    <p>${proposal}
       ${reuse ? 'Reuse ' + plural(reuse, 'existing source') + '.' : ''}</p>
    <p>${goals.some(g => g.comparable) ? 'Verify the request key across all routes, including retries and recovery.' :
      'Review the skipped outcomes before proposing any collection.'}</p>
    ${events.length === 1 ? `<a href="#review-${events[0].goal.id}-${events[0].role}">Review proposed event ↓</a>` : ''}</aside>`;
}

export function measurementReport(plan) {
  const { decision, policyRevision, goals, ruleset } = plan;
  const scope = [decision.owner, decision.windowHours && plural(decision.windowHours, 'hour')].filter(Boolean);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>Hardwire | Measurement review</title>
  <style>${css}</style>
</head>
<body>
  <header><span>hardwire</span>Measurement review</header>
  <main>
    <div class="intro">
      <div>
        <p class="context">${text(scope.join(' · ') || 'Decision pending')}</p>
        <h1>${text(decision.question ?? 'What decision would change?')}</h1>
        <details class="scope"><summary>Decision details</summary>
          ${fields([['Validation', plan.ready ? 'Valid and ready for review' : 'Valid with unresolved decisions'],
            ['Population', decision.population ?? 'Unspecified'], ['Action', decision.action ?? 'Unspecified'],
            ['Policy revision', policyRevision ?? 'Unspecified'], ['Purchase state', plan.purchaseState],
            ...goals.map(goal => [templates[goal.template], goal.id])])}
        </details>
      </div>
      ${conclusion(plan)}
    </div>
    ${goals.map((goal, i) => goalSection(goal, i, plan)).join('')}
  </main>
  <footer><span>Coverage comes from the brief. No events collected or sent.</span><code>${text(ruleset)}</code></footer>
</body>
</html>\n`;
}

// The downloaded document stands alone. It loads no stylesheets or scripts.
const css = `
:root {
  color-scheme: dark;
  --line: #353932;
  --sage: #cbe5b3;
  --warm: #ffba90;
  --muted: #acb2a7;
  background: #101010;
  color: #eeefeb;
  font: 16px/1.5 Arial, Helvetica, sans-serif;
}
* { box-sizing: border-box }
body { margin: auto; width: min(100% - 88px, 1080px); overflow-wrap: anywhere }
h1, h2, h3, p, dd, dl { margin: 0 }
header, footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 28px 0; color: var(--muted); font-size: 14px }
header span { color: #eeefeb; font-size: 25px; letter-spacing: -.05em; font-weight: 600 }
footer { border-top: 1px solid var(--line); font-size: 13px }
code { display: block; font: 12px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace; color: var(--muted); letter-spacing: 0 }
.intro, section { display: grid; grid-template-columns: minmax(0, 1fr) 42%; gap: 9% }
.intro { padding: clamp(32px, 6vh, 80px) 0; align-items: center }
.context, a { color: var(--sage); font-size: 14px }
h1 { margin: 16px 0 12px; font-size: clamp(36px, 4.2vw, 56px); font-weight: 500; line-height: 1.04; letter-spacing: -.06em; text-wrap: balance }
aside { padding-left: 26px; border-left: 1px solid currentColor }
aside h2 { font-size: 22px; display: flex; align-items: center; gap: 12px }
aside h2::before { content: ''; width: 7px; height: 7px; background: currentColor; border-radius: 50%; box-shadow: 0 0 12px currentColor }
aside p { font-size: 16px; color: #d7dad3; margin-top: 10px; text-wrap: pretty; letter-spacing: -.01em }
aside p + p { color: var(--muted) }
a { display: inline-block; padding-block: 14px 10px; text-underline-offset: 4px }
section { scroll-margin-block: 20px; border-top: 1px solid var(--line); padding: 42px 0 48px }
h2 { font-weight: 500; font-size: 30px; letter-spacing: -.045em; line-height: 1.2 }
small { font: 13px ui-monospace, monospace; color: var(--sage); margin-right: 16px; letter-spacing: 0; vertical-align: middle }
.why { margin: 12px 0 28px; color: #bec4b9; max-width: 46ch; text-wrap: pretty }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
table { border-collapse: collapse; width: 100%; max-width: 465px; table-layout: fixed; font-size: 14px }
th { font-weight: 400; padding: 0; text-align: left }
thead th { color: var(--muted); font-size: 13px; padding-bottom: 10px }
th:not(:first-child) { text-align: center }
td { position: relative; text-align: center; height: 52px; padding: 0; isolation: isolate }
td:not(:last-child)::before { content: ''; position: absolute; left: 50%; top: 50%; width: 100%; border-top: 1px dashed #626c59; z-index: -1 }
td.Listed:has(+ .Listed)::before { border-top: 1px solid #97b383; box-shadow: 0 0 8px #c6dbaf50 }
.key { display: flex; flex-wrap: wrap; gap: 8px 18px; padding: 0; margin: 14px 0 0; font-size: 13px; color: var(--muted) }
.key li { display: flex; align-items: center; gap: 6px; margin: 0 }
:is(td, .key) span { display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #21251f; border: 1px solid #555c50; color: var(--muted) }
:is(td, .key) span::before { content: '?'; font-size: 15px }
.key span { zoom: .67 }
.Proposed span { color: #b7d7fa; background: #172433; border: 1px dashed #92bcdf }
.Proposed span::before { content: '+'; font-size: 20px; line-height: 1 }
.Pending span { border: 1px dashed #acb2a7 }
.Pending span::before { content: ''; width: 4px; height: 10px; border-inline: 2px solid currentColor }
.Listed span { color: var(--sage); background: #24311e; border-color: #70885d }
.Listed span::before { content: ''; width: 10px; height: 5px; border: solid currentColor; border-width: 0 0 2px 2px; transform: translateY(-1px) rotate(-45deg) }
.Missing span { color: var(--warm); background: #38281d; border-color: #c78c66; box-shadow: 0 0 22px #ef956029 }
.Missing span::before { content: '×'; font-size: 20px; line-height: 1 }
summary { display: flex; align-items: center; gap: 14px; cursor: pointer; list-style: none; padding: 20px 2px; min-height: 44px; font-size: 18px; letter-spacing: -.025em }
summary::-webkit-details-marker { display: none }
summary::after { content: ''; flex: none; width: 7px; height: 7px; border: solid var(--muted); border-width: 0 1.5px 1.5px 0; rotate: 45deg; margin: -4px 4px 0 1px }
[open] > summary::after { rotate: 225deg; margin-block: 4px 0 }
summary:hover, a:hover { color: white }
summary:target { scroll-margin-block: 20px; background: #21261e; box-shadow: 0 0 0 8px #21261e; border-radius: 6px }
summary span { min-width: 0 }
summary:focus-visible, a:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; border-radius: 4px }
summary code { margin-top: 3px }
strong { flex: none; margin-left: auto; font-size: 14px; font-weight: 400; letter-spacing: 0 }
.reuse { color: var(--sage) }
.design { color: #b7d7fa }
.block, aside.ask { color: var(--warm) }
.skip, strong.ask { color: var(--muted) }
.signals details + details { border-top: 1px solid var(--line) }
.scope summary, .metric summary { font-size: 14px; color: var(--sage); width: fit-content; padding: 10px 0; letter-spacing: 0 }
.metric summary { margin-top: 10px }
dl, ol { background: #191c18; border-radius: 12px; padding: 16px 18px; margin-bottom: 16px; font-size: 14px }
dl div { display: grid; grid-template-columns: 108px minmax(0, 1fr); gap: 8px }
dl div + div, li + li { margin-top: 12px }
dt { color: var(--muted) }
h3 { font-size: 16px; font-weight: 500; margin: 24px 0 12px }
ol { padding-left: 36px }
li::marker { color: var(--sage) }
li code { margin-top: 4px }
@media (max-width: 920px) {
  body { width: min(100% - 44px, 540px) }
  .intro, section { grid-template-columns: 100%; gap: 26px; padding: 28px 0 }
  header { padding-block: 20px }
  .context { font-size: 13px }
  h1 { font-size: clamp(31px, 9.1vw, 46px); margin-block: 12px 6px }
  aside { padding-left: 17px }
  aside h2 { font-size: 20px }
  aside p, .why { font-size: 15px }
  h2 { font-size: 26px }
  .why { margin: 10px 0 18px }
  table { max-width: none }
  td { height: 44px }
  summary { padding-block: 16px; font-size: 16px; gap: 10px }
  footer { flex-direction: column; align-items: start; gap: 8px }
}
@media (max-width: 480px) {
  dl div { grid-template-columns: 100%; gap: 3px }
  table, thead th { font-size: 12px }
}
`;
