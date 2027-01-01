import { compilePanel } from '../src/browser.mjs';
import { comparisonPanel, scenarios } from './comparison.mjs';
import { createExperiment, invalidArguments } from './experiment-model.mjs';
import { svg, icons } from './art.mjs';
import { scene } from './experiment-art.mjs';

const $ = selector => document.querySelector(selector);
const configs = {
  signin: { title: 'Demo account', detail: 'Google session', action: 'Review sign in', field: 'signedIn', before: 'Signed out', after: 'Signed in',
    fields: '<label for="account">Account</label><input id="account" name="account" value="demo" autocomplete="off" spellcheck="false">',
    params: () => ({ provider: 'google', account: $('#account').value }),
    approval: 'Your consent is required.', approve: 'Allow demo sign in', invalid: 'Only the sample account “demo” can sign in.' },
  payment: { title: '€24.00', detail: 'Demo studio · Invoice demo001', action: 'Review invoice', field: 'invoicePaid', before: 'Unpaid', after: 'Paid locally',
    fields: '<label for="amount">Amount in EUR</label><input id="amount" name="amount" type="number" value="24.00" step="0.01" inputmode="decimal">',
    params: () => ({ invoiceId: 'demo001', amount: $('#amount').value === '' ? null : Number($('#amount').value) * 100, currency: 'EUR' }),
    approval: 'Owner approval required. No money moves.', approve: 'Approve €24.00 locally', invalid: 'Blocked. This invoice is exactly €24.00.' },
  settings: { title: 'Marketing emails', detail: 'Demo account', action: 'Turn emails off', field: 'marketingEmails', before: 'On', after: 'Off',
    fields: '<label class="checkbox" for="marketing">Enable marketing emails<input id="marketing" name="marketing" type="checkbox"></label>',
    params: () => ({ marketingEmails: $('#marketing').checked }), invalid: 'Blocked. Use false without quotes.' },
};
let selected, experiment, lastRequest, correctInput;
let awaiting = false, complete = false, busy = false, generation = 0, lastError = null;
const dialog = $('#developer');
$('#close').innerHTML = svg('<path d="m6 6 12 12M18 6 6 18"/>');
$('#reset').insertAdjacentHTML('afterbegin', icons.replay);
$('#inspect').insertAdjacentHTML('afterbegin', svg('<path d="m7 7-5 5 5 5m10-10 5 5-5 5m-3-13-4 16"/>'));

function primaryLabel() {
  if (complete) return selected === 'settings' ? 'Review a form →' : 'Next example →';
  if (awaiting) return configs[selected].approve;
  if (correctInput) return 'Edit inputs';
  if (selected === 'settings' && $('#marketing').checked) return 'Keep emails on';
  return configs[selected].action;
}

function showFeedback(message, error = false, force = false) {
  const feedback = $('#feedback');
  // Typing calls this for every keystroke. Replacing an identical text node
  // would still mutate the live region, so write only when the message changes.
  // Action outcomes pass force: repeating the same error must announce again.
  if (force || feedback.textContent !== message) feedback.textContent = message;
  feedback.dataset.error = String(error);
}
function inspect() {
  const json = value => JSON.stringify(value, null, 2);
  const config = configs[selected];
  $('#developer-title').textContent = { signin: 'Sign in', payment: 'Invoice', settings: 'Email settings' }[selected];
  $('#scope').textContent = selected === 'payment'
    ? `${config.detail} · €24.00 · Owner approval required. No money moves.`
    : selected === 'signin' ? 'Demo account · Sign in requires your consent.' : 'Marketing emails · Reversible local change.';
  $('#edit-note').textContent = complete ? 'Reset the example to edit these inputs.'
    : awaiting ? 'Editing cancels the pending request.' : correctInput ? configs[selected].invalid : '';
  $('#state').textContent = currentState();
  $('#execution').hidden = complete;
  $('#execution').textContent = complete ? '' : awaiting ? 'Awaiting approval.' : 'No action executed.';
  $('#request').textContent = json(lastRequest);
  $('#readback').textContent = json(experiment.snapshot());
  $('#record').textContent = experiment.log().length ? json(experiment.log()[0]) : 'No action executed.';
  $('#error').hidden = !lastError;
  $('#error').textContent = lastError || '';
  $('#panel').textContent = json(comparisonPanel());
  $('#tool').textContent = json(compilePanel(comparisonPanel()).find(tool => tool.name === scenarios[selected].portId.replaceAll('-', '_')));
}
function currentState() {
  const state = experiment.snapshot(), config = configs[selected];
  return selected === 'settings' ? (state.marketingEmails ? 'On' : 'Off') : (state[config.field] ? config.after : config.before);
}
function update() {
  $('#stage').dataset.phase = lastError ? 'error' : complete ? 'complete' : awaiting ? 'review' : 'idle';
  $('#stage').dataset.enabled = String(experiment.snapshot().marketingEmails);
  $('#run').textContent = primaryLabel();
  $('#run').disabled = busy;
  $('#replay-scenes').hidden = !(selected === 'settings' && complete);
  $('#cancel').hidden = !awaiting;
  $('#cancel').disabled = busy;
  $('#invalid').hidden = awaiting || complete;
  $('#invalid').disabled = busy || complete;
  $('#use-inputs').disabled = busy || complete;
  $('#use-inputs').hidden = complete;
  const input = $('#fields input');
  input.disabled = busy || complete;
  input.setAttribute('aria-invalid', String(correctInput));
  input.setAttribute('aria-describedby', 'edit-note');
  inspect();
}
function choose(id) {
  if (!Object.hasOwn(scenarios, id)) id = 'signin';
  generation++; selected = id; experiment = createExperiment(id);
  awaiting = false; complete = false; busy = false; lastError = null; correctInput = false;
  $('#fields').innerHTML = configs[id].fields;
  $('#scene').innerHTML = scene(id);
  $('#stage').dataset.scenario = id;
  $('#object-title').textContent = configs[id].title;
  $('#object-detail').textContent = configs[id].detail;
  // #stage also carries data-scenario for styling. Scope tab state to the nav,
  // or aria-pressed lands on a section that does not support it.
  for (const button of document.querySelectorAll('.scenarios button[data-scenario]')) button.setAttribute('aria-pressed', String(button.dataset.scenario === id));
  lastRequest = configs[id].params();
  showFeedback(currentState()); update();
}
async function run(params, invalid = false) {
  if (busy || complete) return;
  const current = generation, active = experiment;
  lastRequest = structuredClone(params); lastError = null; correctInput = false; busy = true; update();
  try {
    const result = awaiting && !invalid ? await active.confirm(params) : await active.submit(params);
    if (current !== generation) return;
    awaiting = result.status === 'approval'; complete = result.status === 'complete';
    showFeedback(awaiting ? configs[selected].approval : currentState(), false, true);
  } catch (error) {
    if (current !== generation) return;
    awaiting = false; lastError = error.message;
    const rejected = error.code === 'hardwire_params_invalid';
    // A built in invalid example leaves the editable request intact. A rejected
    // edit needs a way back to its field before the user can try again.
    correctInput = rejected && !invalid;
    let message = rejected ? configs[selected].invalid : 'Blocked. Check the request in Inputs & code.';
    if (rejected && selected === 'payment' && Number.isSafeInteger(params.amount) && Math.abs(params.amount) < 100000000) {
      message = `€${(params.amount / 100).toFixed(2)} blocked. Expected exactly €24.00.`;
    }
    showFeedback(message, true, true);
  } finally {
    if (current === generation) { busy = false; update(); }
  }
}
// The primary control changes meaning after review. A repeated activation
// from the same gesture must never approve or advance to another example.
$('#run').addEventListener('click', event => {
  if (event.detail > 1) event.preventDefault();
});
$('#run').addEventListener('keydown', event => {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
});
function cancelReview() {
  if (!awaiting || busy) return;
  experiment.cancel();
  awaiting = false;
  showFeedback(`Cancelled. ${currentState()}.`);
  update();
  $('#run').focus();
}
$('#cancel').addEventListener('click', cancelReview);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open && !event.repeat) cancelReview();
});
$('#action-form').addEventListener('submit', event => {
  event.preventDefault();
  if (correctInput) {
    openInspector();
    $('#fields input').focus();
    return;
  }
  if (complete) {
    if (selected === 'settings') return location.assign('./form.html');
    const ids = Object.keys(scenarios), next = ids[(ids.indexOf(selected) + 1) % ids.length];
    choose(next); history.replaceState(null, '', `#${next}`);
  } else run(configs[selected].params());
});
$('#fields').addEventListener('input', () => {
  experiment.cancel(); awaiting = false; lastError = null; correctInput = false;
  lastRequest = configs[selected].params(); showFeedback(currentState()); update();
});
// Chrome can send focus to browser controls at the end of a short dialog.
// Recompute the boundaries when switching views or expanding a disclosure.
dialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
  const controls = [...dialog.querySelectorAll('button, input, select, summary, a[href], [tabindex="0"]')]
    .filter(control => !control.disabled && control.getClientRects().length);
  const first = controls[0], last = controls.at(-1);
  if (event.target === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});
const views = dialog.querySelectorAll('[aria-controls]');
function showView(id) {
  for (const button of views) {
    const target = button.getAttribute('aria-controls');
    button.setAttribute('aria-pressed', String(target === id));
    document.getElementById(target).hidden = target !== id;
  }
  dialog.scrollTop = 0;
}
for (const button of views) button.onclick = () => showView(button.getAttribute('aria-controls'));
function showCode() {
  for (const output of dialog.querySelectorAll('#code pre[id]')) {
    output.hidden = output.id !== $('#format').value;
    output.scrollTop = 0;
  }
}
$('#format').onchange = showCode;
function openInspector() {
  for (const details of dialog.querySelectorAll('details')) details.open = false;
  $('#format').value = 'request';
  showCode();
  showView(complete ? 'result' : 'inputs');
  dialog.showModal();
  dialog.scrollTop = 0;
}
$('#inspect').addEventListener('click', openInspector);
$('#close').addEventListener('click', () => dialog.close());
$('#use-inputs').addEventListener('click', () => { dialog.close(); $('#run').focus(); });
$('#invalid').addEventListener('click', () => run(invalidArguments[selected], true));
$('#replay-scenes').addEventListener('click', () => {
  choose('signin'); history.replaceState(null, '', '#signin');
  $('#run').focus();
});
$('#reset').addEventListener('click', () => choose(selected));
for (const button of document.querySelectorAll('.scenarios button[data-scenario]')) button.addEventListener('click', () => {
  if (selected === button.dataset.scenario) return;
  choose(button.dataset.scenario); history.replaceState(null, '', `#${selected}`);
});
window.addEventListener('hashchange', () => { dialog.close(); choose(location.hash.slice(1)); });
choose(location.hash.slice(1));
