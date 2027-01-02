import { inferFromHtml, toPanelDraft, validateParams } from '../src/browser.mjs';

const el = id => document.getElementById(id);
const radio = `<input type="radio" name="topic" value="Design" required>
<input type="radio" name="topic" value="Music">`;
const multiple = `<select name="topic" multiple required>
  <option>Design</option>
  <option>Music</option>
</select>`;
const steps = ['Add a second topic', 'Allow multiple topics', 'Replay'];
let step = 0;

function render() {
  const source = `<form action="/topics" method="post">
${step === 2 ? multiple : radio}
</form>`;
  const report = inferFromHtml(source, { origin: 'https://example.com' });
  const [port] = toPanelDraft(report).ports;
  const params = { topic: step === 0 ? 'Design' : ['Design', 'Music'] };
  let accepted = true;
  try {
    validateParams(port, params);
  } catch (error) {
    if (error.code !== 'hardwire_params_invalid') throw error;
    accepted = false;
  }
  const list = port.parameters.properties.topic.type === 'array';
  const topics = Array.isArray(params.topic) ? params.topic : [params.topic];
  el('first').textContent = topics[0];
  el('extra').textContent = topics[1] ?? '';
  el('extra').hidden = topics.length === 1;
  el('control').textContent = list ? 'Multiple choice' : 'Single choice';
  el('control').dataset.multiple = String(list);
  el('subject').textContent = topics.length === 1 ? 'One topic.' : 'Two topics.';
  el('verdict').textContent = accepted ? 'Accepted' : 'Rejected';
  el('scene-result').dataset.state = accepted ? 'good' : 'error';
  el('explanation').textContent = list
    ? 'The sample newsletter now accepts both topics in a list.'
    : step === 0 ? 'This sample newsletter accepts one topic at a time.' : 'The newsletter form expects one topic and received a list.';
  el('advance').textContent = steps[step];
  el('markup').textContent = source;
  el('request').textContent = JSON.stringify(params);
  el('schema').textContent = JSON.stringify(port.parameters, null, 2);
  el('advance').hidden = el('evidence').hidden = false;
}

function showStep() {
  try { render(); }
  catch {
    el('advance').hidden = el('evidence').hidden = true;
    el('verdict').textContent = 'Check unavailable';
    el('scene-result').dataset.state = 'error';
    el('explanation').textContent = 'Reload the page or return to Review a form.';
  }
}
const views = document.querySelectorAll('#evidence [aria-controls]');
function showView(current) {
  for (const button of views) {
    const id = button.getAttribute('aria-controls');
    button.setAttribute('aria-pressed', String(id === current));
    el(id).hidden = id !== current;
    el(id).scrollTop = 0;
  }
}
for (const button of views) button.onclick = () => showView(button.getAttribute('aria-controls'));

el('advance').onclick = () => {
  step = (step + 1) % steps.length;
  if (step === 0) {
    el('evidence').open = false;
    showView('request');
  }
  showStep();
};
showStep();
