import { toolName } from '../src/browser.mjs';
import { checkArguments } from './model.mjs';
import { samples } from './samples.mjs';

const el = id => document.getElementById(id);
const profile = new URLSearchParams(location.search).get('sample') === 'profile';
const sample = profile ? samples.profile : samples.preferences;
if (profile) {
  el('other-sample').href = './form.html';
  el('other-sample').textContent = 'Review an email preference →';
}
let worker, timer, draft, port;

function message(id, text = '', state = '') {
  el(id).textContent = text;
  el(id).dataset.state = state;
}

function clearChecks() {
  el('try-policy').hidden = true;
  el('check').hidden = false;
  for (const id of ['positive-result', 'negative-result', 'outcome']) message(id);
}

function clearAction() {
  port = null;
  message('candidate', 'Candidate action');
  message('intro', 'Check the suggested inputs locally. Nothing is submitted.');
  el('result').hidden = true;
  el('field-list').open = false;
  el('output').close();
  for (const id of ['name', 'output-name', 'policy', 'fields', 'omissions', 'limits', 'panel', 'tool', 'copied']) message(id);
  el('positive').value = el('negative').value = '';
  clearChecks();
}

function stop() {
  worker?.terminate();
  worker = null;
  clearTimeout(timer);
}

function invalidate() {
  stop();
  clearAction();
  draft = null;
  el('ports').replaceChildren();
  el('choice').hidden = true;
  el('review').hidden = false;
  message('status', 'Review the edited form to see its actions.');
}

function selectAction(id, moveFocus) {
  clearAction();
  port = draft.panel.ports.find(item => item.id === id);
  if (!port) return;
  const { properties, required } = port.parameters;
  const fields = Object.entries(properties);
  const isSample = el('source').value === sample.source && el('origin').value === sample.origin;
  el('try-policy').textContent = isSample ? 'Try a team rule →' : 'Try a team rule on a separate sample →';
  if (isSample) {
    message('candidate', profile ? sample.label : 'Email preference');
    message('intro', profile
      ? 'Check the suggested field name. Nothing is submitted.'
      : 'Compare a checkbox value with the same word in quotes. Nothing is submitted.');
  }
  el('name').hidden = isSample;
  el('field-list').hidden = isSample && !profile;
  message('field-count', fields.length ? `${fields.length} inferred field${fields.length === 1 ? '' : 's'} · ${required.length} required` : 'No supported fields found');
  message('name', port.id);
  const confirmation = { none: 'No confirmation declared', user: 'User confirmation required', owner: 'Owner confirmation required' };
  message('policy', `Inferred ${port.kind} · ${confirmation[port.confirmation]}`);
  const valid = {};
  for (const [key, field] of fields) {
    const li = document.createElement('li');
    li.textContent = `${key} · ${field.type} · ${required.includes(key) ? 'required' : 'optional'}`;
    el('fields').append(li);
    valid[key] = ({ boolean: false, number: 1, integer: 1, string: 'example', array: ['example'] })[field.type];
  }
  if (!fields.length) el('field-list').hidden = true;
  // Use the parser's evidence for this candidate. Never repeat the submitted URL.
  const candidate = draft.candidates.find(item => item.id === id);
  const omitted = candidate.unsupported ?? [];
  const warnings = [...(candidate.reviewNotes ?? [])];
  if (!fields.length) warnings.push('No supported fields found. Check the form before using the draft.');
  if (omitted.length) {
    const names = omitted.slice(0, 3).map(name => name.length > 48 ? name.slice(0, 47) + '…' : name);
    const more = omitted.length > names.length ? ` and ${omitted.length - names.length} more` : '';
    warnings.push(`The draft skips ${names.join(', ')}${more}. Review these field names before using it.`);
  }
  if (!port.endpoint) warnings.push('No destination. Verify the origin and form action.');
  if (warnings.length) {
    const list = document.createElement('ul');
    for (const warning of warnings) {
      const item = document.createElement('li');
      item.textContent = warning;
      list.append(item);
    }
    el('omissions').append(list);
  }
  if (!isSample) message('limits', 'Verify the effect and approval with the app owner.');
  else if (!profile) message('limits', 'HTML alone cannot prove this change can be undone.');
  // Suggest schema examples only. Never reuse a value from the pasted form.
  const first = isSample && profile ? 'fullName' : fields[0]?.[0];
  const invalid = first ? { ...valid, [first]: typeof valid[first] === 'string' ? false : String(valid[first]) } : { extra: true };
  // Keep both fields legible on narrow screens without splitting a value.
  const example = input => isSample && profile ? JSON.stringify(input).replace(',', ',\n ') : JSON.stringify(input);
  el('positive').value = example(valid);
  el('negative').value = example(invalid);
  message('panel', JSON.stringify(draft.panel, null, 2));
  message('tool', JSON.stringify(draft.tools.find(tool => tool.name === toolName(port.id)), null, 2));
  for (const id of ['positive', 'negative']) el(id).rows = fields.length > 1 ? 2 : 1;
  el('result').hidden = false;
  if (moveFocus) el(isSample ? 'candidate' : 'name').focus();
}

function review(moveFocus = true) {
  invalidate();
  const source = el('source').value, origin = el('origin').value;
  if (new TextEncoder().encode(source).length > 512 * 1024) {
    return message('status', 'Shorten the HTML to 512 KiB or less.', 'error');
  }
  el('review').hidden = true;
  message('status', 'Reading the form locally…');
  function fail(text) {
    stop();
    el('review').hidden = false;
    el('editor').open = true;
    message('status', text, 'error');
    if (moveFocus) el('review').focus();
  }
  const unavailable = () => fail('Review stopped. Try again or open Developer resources for the terminal sample.');
  try {
    const task = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker = task;
    timer = setTimeout(unavailable, 10000);
    task.onerror = task.onmessageerror = () => { if (worker === task) unavailable(); };
    task.onmessage = ({ data }) => {
      if (worker !== task) return;
      stop();
      if (data.error) return fail(data.error.code === 'hardwire_origin_invalid'
        ? 'Enter a site origin such as https://example.com without a path or credentials.'
        : 'Could not draft this form. Simplify the markup or reset the sample.');
      if (!data.result.panel) return fail('No action found. Paste a static form with named inputs.');
      if (moveFocus) el('editor').open = false;
      draft = data.result;
      const ports = draft.panel.ports;
      message('status');
      if (ports.length === 1) return selectAction(ports[0].id, moveFocus);
      el('ports').replaceChildren(new Option('Select an action', ''), ...ports.map(p => new Option(p.id, p.id)));
      el('choice').hidden = false;
      if (moveFocus) el('ports').focus();
    };
    task.postMessage({ operation: 'inspect', input: { mode: 'html', source, origin } });
  } catch { unavailable(); }
}

function check(id) {
  const expected = id === 'positive';
  try {
    checkArguments({ panel: draft.panel, portId: port.id, params: el(id).value });
    message(id + '-result', expected ? 'Accepted' : 'Accepted. Try a different type or an unknown field.', expected ? 'good' : 'error');
    return expected;
  } catch (error) {
    if (error.code !== 'hardwire_params_invalid') {
      message(id + '-result', 'Enter valid JSON within 256 KiB.', 'error');
      return false;
    }
    message(id + '-result', `Rejected · ${error.path?.replace(/^\./, '') || 'input'} · ${error.detail}`, expected ? 'error' : 'good');
    return !expected;
  }
}

el('check').onclick = () => {
  const positive = check('positive'), negative = check('negative');
  if (!positive || !negative) return message('outcome', 'Check the samples above and try again.', 'error');
  el('check').hidden = true;
  if (el('omissions').textContent) {
    message('outcome', 'These checks cover the draft only. Review the warnings above.', 'error');
    el('outcome').focus({ preventScroll: true });
    el('inspect').scrollIntoView({ block: 'nearest' });
    return;
  }
  el('try-policy').hidden = false;
  message('outcome', 'One accepted, one rejected. Nothing was submitted.', 'good');
  el('outcome').focus({ preventScroll: true });
  el('try-policy').scrollIntoView({ block: 'nearest' });
};
for (const id of ['positive', 'negative']) el(id).oninput = clearChecks;
for (const id of ['origin', 'source']) el(id).oninput = invalidate;
el('ports').onchange = () => selectAction(el('ports').value, false);
el('review').onclick = () => review();
const outputs = document.querySelectorAll('#output [aria-controls]');
let viewRevision = 0;
function showOutput(id) {
  viewRevision++;
  message('copied');
  for (const button of outputs) {
    const target = button.getAttribute('aria-controls');
    button.setAttribute('aria-pressed', String(target === id));
    el(target).hidden = target !== id;
    el(target).scrollTop = 0;
  }
  el('copy').textContent = id === 'tool' ? 'Copy tool' : 'Copy contract';
}
for (const button of outputs) {
  button.onclick = () => showOutput(button.getAttribute('aria-controls'));
}
el('inspect').onclick = () => {
  if (!port) return;
  message('output-name', port.id);
  showOutput('tool');
  el('output').showModal();
  el('output').scrollTop = 0;
};
el('close').onclick = () => el('output').close();
el('copy').onclick = async () => {
  const revision = viewRevision;
  const selected = el('tool').hidden ? 'panel' : 'tool';
  let result;
  try {
    await navigator.clipboard.writeText(el(selected).textContent);
    result = 'Copied to clipboard.';
  } catch {
    result = 'Select the text and copy it manually.';
  }
  if (el('output').open && revision === viewRevision) message('copied', result);
};

function restore() {
  el('source').value = sample.source;
  el('origin').value = sample.origin;
  review(false);
}
el('restore').onclick = restore;
window.addEventListener('pagehide', () => {
  invalidate();
  el('source').value = el('origin').value = '';
});
window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
restore();
