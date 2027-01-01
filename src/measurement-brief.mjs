// Documents contain descriptions of sources. Never accept event rows or callbacks.
import { canonicalJson } from './canonical.mjs';
import { HardwireError, normalizePanel } from './panel-schema.mjs';

export const BRIEF_VERSION = 'hardwire.measurement-brief/1';
export const PLAN_VERSION = 'hardwire.measurement-plan/2';
export const ROLES = Object.freeze(['start', 'outcome', 'resolution']);
export const PATHS = Object.freeze(['human', 'assisted', 'delegated']);
const destinations = ['ga4', 'posthog'];
const purchaseStates = ['accepted', 'paid', 'fulfilled'];
const templates = ['sign_in', 'invoice_payment', 'preference_change', 'checkout', 'refund'];
const facts = ['eligible_start', 'journey_resolved', 'session_established', 'invoice_paid',
  'preference_changed', 'order_confirmed', 'refund_confirmed', 'unchanged', 'intent',
  'click', 'approval', 'request', 'page_view', 'unknown'];
const identifier = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const reference = /^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/;
const prose = /^[^\u0000-\u001f\u007f]{1,400}$/u;

function check(ok, path) {
  if (!ok) throw new HardwireError('hardwire_measurement_invalid', path, 'invalid measurement brief');
}

function closed(obj, keys, path) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(k => keys.includes(k)), path);
}

function matches(value, pattern) {
  return typeof value === 'string' && pattern.test(value) && value.trim().length > 0;
}

function list(value, accepts, path) {
  check(Array.isArray(value) && value.length <= 48 && new Set(value).size === value.length &&
    value.every(accepts), path);
}

function paths(value, path) {
  list(value, name => PATHS.includes(name), path);
  return PATHS.filter(name => value.includes(name));
}

function checkSource(source, path) {
  closed(source, ['ref', 'kind', 'fact', 'fields', 'delivery', 'purchaseState', 'paths', 'keySpace'], path);
  check(matches(source.ref, reference), path + '.ref');
  if (source.keySpace !== undefined) check(matches(source.keySpace, reference), path + '.keySpace');
  if (source.paths !== undefined) source.paths = paths(source.paths, path + '.paths');
  check(['application', 'existing', 'html', 'panel', 'trace', 'conflict'].includes(source.kind), path + '.kind');
  if (source.fact !== undefined) check(facts.includes(source.fact), path + '.fact');
  if (source.delivery !== undefined) check(['browser', 'server'].includes(source.delivery), path + '.delivery');
  if (source.purchaseState !== undefined) check(purchaseStates.includes(source.purchaseState), path + '.purchaseState');
  if (source.fields !== undefined) list(source.fields, key => typeof key === 'string' && key.length <= 64, path + '.fields');
}

export function normalizeBrief(input) {
  // Snapshot before validation. Only constant paths and indexes may reach errors.
  let brief;
  try { brief = JSON.parse(canonicalJson(input)); }
  catch { check(false, 'brief'); }
  closed(brief, ['brief', 'decision', 'policy', 'panel', 'goals'], 'brief');
  check(brief.brief === BRIEF_VERSION, 'brief.version');
  if (brief.panel !== undefined) {
    try { brief.panel = normalizePanel(brief.panel); }
    catch { check(false, 'panel'); }
  }
  if (brief.decision !== undefined) {
    const d = brief.decision;
    const keys = ['question', 'owner', 'action', 'population'];
    closed(d, [...keys, 'windowHours', 'paths'], 'decision');
    if (d.paths !== undefined) {
      d.paths = paths(d.paths, 'decision.paths');
      check(d.paths.length >= 2, 'decision.paths');
    }
    for (const key of keys) if (d[key] !== undefined) check(matches(d[key], prose), 'decision.' + key);
    if (d.windowHours !== undefined) check(Number.isSafeInteger(d.windowHours) && d.windowHours > 0 &&
      d.windowHours <= 8784, 'decision.windowHours');
  }
  if (brief.policy !== undefined) {
    const p = brief.policy;
    closed(p, ['revision', 'permission', 'destinations', 'allowFields', 'purchaseState'], 'policy');
    if (p.purchaseState !== undefined) check(purchaseStates.includes(p.purchaseState), 'policy.purchaseState');
    if (p.revision !== undefined) check(matches(p.revision, reference), 'policy.revision');
    if (p.permission !== undefined) check(['granted', 'denied', 'unknown'].includes(p.permission), 'policy.permission');
    if (p.destinations !== undefined) list(p.destinations, dest => destinations.includes(dest), 'policy.destinations');
    if (p.allowFields !== undefined) list(p.allowFields, key => matches(key, identifier) && key.length <= 48, 'policy.allowFields');
  }

  check(Array.isArray(brief.goals) && brief.goals.length > 0 && brief.goals.length <= 12, 'goals');
  const ids = new Set();
  for (const [index, goal] of brief.goals.entries()) {
    const path = 'goals.' + index;
    closed(goal, ['id', 'template', 'why', 'port', 'destination', ...ROLES], path);
    check(matches(goal.id, identifier) && goal.id.length <= 32 && !ids.has(goal.id), path + '.id');
    ids.add(goal.id);
    check(templates.includes(goal.template), path + '.template');
    if (goal.why !== undefined && goal.why !== null) check(matches(goal.why, prose), path + '.why');
    if (goal.port !== undefined) check(brief.panel?.ports.some(port => port.id === goal.port), path + '.port');
    if (goal.destination !== undefined) check(destinations.includes(goal.destination), path + '.destination');
    for (const role of ROLES) if (goal[role] !== undefined) {
      checkSource(goal[role], path + '.' + role);
      if (goal[role].purchaseState !== undefined) check(role === 'outcome' && goal.template === 'checkout', path + '.' + role);
      if (goal[role].delivery !== undefined) check(role === 'outcome', path + '.' + role);
    }
  }
  return brief;
}
