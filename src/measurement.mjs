// The host agent supplies judgment and reviewed evidence. This evaluator only
// checks those declarations. No observation, identity or permission is inferred.
import { canonicalJson } from './canonical.mjs';
import { HardwireError } from './panel-schema.mjs';
import { normalizeBrief, PATHS, PLAN_VERSION, ROLES } from './measurement-brief.mjs';
import { specification, contract, metricDefinition, scenarios } from './measurement-contracts.mjs';

export { BRIEF_VERSION, PLAN_VERSION } from './measurement-brief.mjs';
export const RULESET = 'hardwire.measurement-rules/2';
const planLimits = { maxOutputLength: 384 * 1024, maxNodes: 30000 };

const rules = {
  'value.unused': ['skip', 'No decision depends on this goal.', 'Remove the proposed collection.'],
  'value.missing': ['ask', 'The decision lacks an owner, action or business rationale.', 'Supply the missing decision input.'],
  'metric.scope': ['ask', 'Comparable eligibility and follow up require a shared definition.', 'Define the population and observation window.'],
  'privacy.denied': ['block', 'This purpose is prohibited by client policy.', 'Omit this processing.'],
  'privacy.permission': ['ask', 'Application approval does not grant analytics permission.', 'Which reviewed policy revision permits this purpose?'],
  'privacy.field': ['block', 'The proposed properties exceed the minimum contract or client policy.', 'Project only required, permitted fields.'],
  'privacy.destination': ['block', 'The destination is outside the approved purpose.', 'Use a permitted neutral design or omit the export.'],
  'source.conflict': ['block', 'The declared evidence contradicts the goal.', 'Reconcile the definitions with the source owner.'],
  'source.missing': ['ask', 'The required fact lacks an authoritative binding.', 'Identify the application transition or an existing equivalent source.'],
  'source.proxy': ['ask', 'A proxy cannot establish the required fact.', 'Request the authoritative application record.'],
  'source.incomplete': ['ask', 'The binding lacks required semantic fields.', 'Confirm the missing fields in the source.'],
  'source.coverage': ['ask', 'The source has no reviewed route coverage.', 'Which original paths can this source observe, including journeys with no browser?'],
  'source.path_gap': ['block', 'Missing routes would bias the comparison.', 'Find a source that covers the missing paths or revise the decision with the owner.'],
  'source.join': ['ask', 'A shared field name does not establish a shared identifier.', 'Which request identifier links this source to the other records through retries and recovery?'],
  'source.join_conflict': ['block', 'These sources use different goal identifiers.', 'Reconcile the identifiers with the application owner before joining.'],
  'goal.incomplete': ['ask', 'This signal alone cannot support the comparison.', 'Resolve the outstanding evidence before designing new collection.'],
  'goal.unnecessary': ['skip', 'No new instrumentation is justified for this skipped outcome.', 'Preserve any existing eligible records.'],
  'commerce.state': ['ask', 'Purchase timing is undefined.', 'Which order state counts as a purchase in both the client policy and the application?'],
  'source.reuse': ['reuse', 'An existing reviewed source covers this fact.', 'Use the existing records without a parallel event.'],
  'state.unchanged': ['skip', 'The persisted preference did not change.', 'Exclude the save from change counts.'],
  'destination.domain': ['block', 'The selected mapping has incompatible business semantics.', 'Use the neutral contract or select a supported destination.'],
  'destination.delivery': ['ask', 'Delivery from the confirmed source is unverified.', 'Confirm the delivery path or remove the optional mapping.'],
  'signal.start': ['design', 'Comparable rates require eligibility before assignment.', 'Reuse an eligible request register when available.'],
  'signal.outcome': ['design', 'This transition supplies the verified numerator.', 'Prefer an existing confirmed business record if available.'],
  'signal.resolution': ['design', 'Resolution separates recovery, refusal and unresolved work.', 'Reuse an existing journey summary when available.'],
};

function ruling(rule, source, fact, details = {}) {
  const [disposition, rationale, next] = rules[rule];
  const severity = disposition === 'block' ? 'critical' : disposition === 'ask' ? 'review' : 'info';
  const evidence = source ? { kind: source.kind, fact: source.fact ?? null,
    paths: source.paths ?? null, keySpace: source.keySpace ?? null } : null;
  return { disposition, rule, severity, rationale, next, fact, source: source?.ref ?? null, evidence, ...details };
}

function assess(brief, goal, role, spec) {
  const { policy = {}, decision = {} } = brief;
  const source = goal[role];
  const verdict = (rule, details) => ruling(rule, source, spec.fact, details);
  if (goal.why === null) return verdict('value.unused');
  if (policy.permission === 'denied') return verdict('privacy.denied');
  if (source?.kind === 'conflict') return verdict('source.conflict');
  if (role === 'outcome' && goal.template === 'preference_change' && source?.fact === 'unchanged' &&
      ['application', 'existing'].includes(source.kind)) return verdict('state.unchanged');

  const { destination, required } = spec;
  const commerce = ['checkout', 'refund'].includes(goal.template);
  const existing = source?.kind === 'existing';
  if (destination && (destination === 'ga4') !== commerce) return verdict('destination.domain');
  // Treat fields as an explicit projection, never as unrestricted source columns.
  const allowed = policy.allowFields;
  const protectedFields = required.includes('items') ? [...required, 'item_id', 'quantity', 'unit_net_minor', 'discount_minor'] : required;
  if (source?.fields?.some(key => !required.includes(key)) ||
      (allowed && protectedFields.some(key => !allowed.includes(key)))) return verdict('privacy.field');

  for (const key of ['question', 'owner', 'action']) {
    if (!decision[key]) return verdict('value.missing', { missing: [key] });
  }
  if (!goal.why) return verdict('value.missing', { missing: ['why'] });
  for (const key of ['population', 'windowHours']) {
    if (!decision[key]) return verdict('metric.scope', { missing: [key] });
  }
  if (!policy.revision || policy.permission !== 'granted') return verdict('privacy.permission');
  if (destination && !policy.destinations?.includes(destination)) return verdict('privacy.destination');

  const ask = { next: 'Which reviewed source can establish ' + spec.fact + '? ' + spec.trigger };
  if (!source) return verdict('source.missing', ask);
  if (!['application', 'existing'].includes(source.kind) || !source.fact ||
      ['intent', 'click', 'request', 'page_view', 'approval', 'unknown'].includes(source.fact)) {
    return verdict('source.proxy', ask);
  }
  if (source.fact !== spec.fact) return verdict('source.conflict');
  if (spec.fact === 'order_confirmed') {
    if (!source.purchaseState || !policy.purchaseState) return verdict('commerce.state');
    if (source.purchaseState !== policy.purchaseState) return verdict('source.conflict');
  }
  if (role === 'outcome' && brief.goals.some(other => other !== goal && other.why !== null &&
      other.template === goal.template && other.outcome?.ref === source.ref)) return verdict('source.conflict');
  const missing = required.filter(key => !source.fields?.includes(key));
  if (missing.length) return verdict('source.incomplete', { missing });
  if (!source.paths) return verdict('source.coverage', { missing: ['paths'] });
  const gaps = (decision.paths ?? PATHS).filter(path => !source.paths.includes(path));
  if (gaps.length) {
    const details = { missing: gaps };
    if (spec.fact === 'order_confirmed') {
      details.next = 'Check whether the order ledger confirms the same purchase state on every route.';
    }
    return verdict('source.path_gap', details);
  }
  if (!source.keySpace) return verdict('source.join', { missing: ['keySpace'] });
  if (existing) return verdict('source.reuse', { fields: required, deduplicateBy: spec.key, trigger: spec.trigger });
  if (destination) {
    const delivery = destination === 'ga4' ? 'browser' : 'server';
    if (source.delivery !== delivery) return verdict('destination.delivery', { missing: [delivery] });
  }
  return verdict('signal.' + role);
}

function context(brief) {
  return {
    plan: PLAN_VERSION, ruleset: RULESET, decision: brief.decision ?? {},
    policyRevision: brief.policy?.revision ?? null, purchaseState: brief.policy?.purchaseState ?? null,
    ...(brief.panel ? { discovery: { origin: brief.panel.origin, revision: brief.panel.revision ?? null } } : {}),
  };
}

function goalContext(goal) {
  return { id: goal.id, template: goal.template, why: goal.why ?? null,
    ...(goal.destination ? { destination: goal.destination } : {}), ...(goal.port ? { port: goal.port } : {}) };
}

// A field list can be sufficient for one record while the comparison as a
// whole is impossible. Resolve dependencies before constructing any payload.
function assessGoal(brief, goal) {
  const signals = {};
  const paths = brief.decision?.paths ?? PATHS;
  for (const role of ROLES) signals[role] = assess(brief, goal, role, specification(goal, role, paths));
  const usable = ROLES.filter(role => ['design', 'reuse'].includes(signals[role].disposition));
  const keys = new Set(usable.map(role => goal[role].keySpace));
  if (keys.size > 1) {
    for (const role of usable) signals[role] = ruling('source.join_conflict', goal[role], signals[role].fact);
  } else if (usable.length !== ROLES.length) {
    const rule = signals.outcome.disposition === 'skip' ? 'goal.unnecessary' : 'goal.incomplete';
    for (const role of usable) {
      if (signals[role].disposition === 'design') signals[role] = ruling(rule, goal[role], signals[role].fact);
    }
  }
  return { signals, comparable: keys.size === 1 && usable.length === ROLES.length, paths };
}

// Ask one question at a time. Resolve prohibitions before pursuing gaps.
function nextReview(goals) {
  for (const disposition of ['block', 'ask']) {
    for (const goal of goals) {
      for (const role of ['outcome', 'start', 'resolution']) {
        const signal = goal.signals[role];
        if (signal.disposition === disposition && signal.rule !== 'goal.incomplete') {
          return { goal: goal.id, role, rule: signal.rule, action: signal.next, missing: signal.missing ?? [] };
        }
      }
    }
  }
  return null;
}

export function designMeasurement(input) {
  const brief = normalizeBrief(input);
  const goals = brief.goals.map(goal => {
    const { signals, comparable, paths } = assessGoal(brief, goal);
    for (const role of ROLES) {
      if (signals[role].disposition === 'design') {
        signals[role].contract = contract(goal, role, specification(goal, role, paths));
      }
    }
    return { ...goalContext(goal), signals, comparable,
      ...(comparable ? { metric: metricDefinition(goal, paths), qa: scenarios(goal, paths) } : {}) };
  });
  const review = nextReview(goals);
  // Isolate callers from reusable schema and rule objects, and bound expansion.
  try { return JSON.parse(canonicalJson({ ...context(brief), ready: !review, nextReview: review, goals }, planLimits)); }
  catch { throw new HardwireError('hardwire_measurement_too_large'); }
}

// Reassess every role against the original brief, never trusting the plan's
// readiness or an agent's own ruling. Report safe paths, not submitted values.
// Accept lean authored plans without derived advice or synthetic examples.
export function validateMeasurement(input, briefInput) {
  const brief = normalizeBrief(briefInput);
  let plan;
  try { plan = JSON.parse(canonicalJson(input, planLimits)); }
  catch { return { valid: false, ready: false, issues: [{ code: 'plan.invalid', path: 'plan' }] }; }
  // Avoid a cascade of misleading field errors for a different format.
  if (plan?.plan !== PLAN_VERSION || plan.ruleset !== RULESET) {
    const path = plan?.plan !== PLAN_VERSION ? 'plan' : 'ruleset';
    return { valid: false, ready: false, issues: [{ code: 'plan.unsupported_version', path }] };
  }

  const issues = [];
  const issue = (code, path) => issues.push({ code, path });
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  function checkFields(value, expected, path, extra = [], optional = []) {
    if (!object(value)) return issue('plan.shape', path);
    if (Object.keys(value).some(k => !Object.hasOwn(expected, k) && !extra.includes(k))) issue('plan.unknown', path);
    for (const [key, correct] of Object.entries(expected)) {
      if (!Object.hasOwn(value, key) && optional.includes(key)) continue;
      if (!Object.hasOwn(value, key) || canonicalJson(value[key], planLimits) !== canonicalJson(correct, planLimits)) {
        issue('plan.mismatch', path + '.' + key);
      }
    }
  }

  checkFields(plan, context(brief), 'plan', ['ready', 'goals', 'nextReview']);
  if (!Array.isArray(plan?.goals) || plan.goals.length !== brief.goals.length) {
    return { valid: false, ready: false, issues: [...issues, { code: 'plan.coverage', path: 'goals' }] };
  }
  const reviews = [];
  for (const goal of brief.goals) {
    const i = plan.goals.findIndex(g => g?.id === goal.id);
    if (i < 0) { issue('plan.coverage', 'goals'); continue; }
    const path = 'goals.' + i;
    const candidate = plan.goals[i];
    const { signals: expected, comparable, paths } = assessGoal(brief, goal);
    checkFields(candidate.signals, {}, path + '.signals', ROLES);
    for (const role of ROLES) {
      const actual = candidate.signals?.[role];
      const ruling = expected[role];
      const signalPath = path + '.signals.' + role;
      const design = ruling.disposition === 'design';
      checkFields(actual, ruling, signalPath, design ? ['contract'] : [], ['severity', 'rationale', 'next']);
      if (design) {
        checkFields(actual?.contract, contract(goal, role, specification(goal, role, paths)), signalPath + '.contract', [], ['example']);
      } else if (actual && Object.hasOwn(actual, 'contract')) {
        issue('plan.forbidden_output', signalPath);
      }
    }
    reviews.push({ id: goal.id, signals: expected });
    checkFields(candidate, { ...goalContext(goal), comparable,
      ...(comparable ? { metric: metricDefinition(goal, paths), qa: scenarios(goal, paths) } : {}) }, path, ['signals'], ['qa']);
  }
  const review = nextReview(reviews);
  const ready = !review;
  if (plan.ready !== ready) issue('plan.readiness', 'ready');
  if (Object.hasOwn(plan, 'nextReview') && canonicalJson(plan.nextReview, planLimits) !== canonicalJson(review)) {
    issue('plan.mismatch', 'nextReview');
  }
  return { valid: !issues.length, ready: ready && !issues.length, issues };
}
