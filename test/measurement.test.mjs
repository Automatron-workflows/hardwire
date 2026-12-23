import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { designMeasurement, validateMeasurement } from 'hardwire/measurement';
import { buildTrace, verifyTrace } from 'hardwire/trace';
import { comparisonPanel, createComparison } from '../playground/comparison.mjs';

const read = name => JSON.parse(readFileSync(new URL('../examples/measurement/' + name + '.json', import.meta.url)));
const roles = ['start', 'outcome', 'resolution'];
const ajv = addFormats(new Ajv());
const valid = { valid: true, ready: true, issues: [] };
function one(name = 'checkout', index = 0) {
  const b = read(name);
  b.goals = [b.goals[index]];
  return b;
}
const goal = b => designMeasurement(b).goals[0];
const outcome = b => goal(b).signals.outcome;

test('separate measurement corpus requires every named ruling and zero forbidden contracts', () => {
  const corpus = read('corpus');
  const reviewed = new Set();
  for (const row of corpus) {
    const b = read(row.brief);
    const plan = designMeasurement(b);
    const g = plan.goals.find(g => g.id === row.goal);
    assert.ok(g);
    reviewed.add(row.brief + '/' + row.goal);
    assert.deepEqual(roles.map(r => g.signals[r].disposition), row.expected, row.goal);
    assert.equal(g.comparable, row.expected.every(d => ['design', 'reuse'].includes(d)));
    assert.equal(!!g.metric, g.comparable);
    for (const [index, role] of roles.entries()) {
      const s = g.signals[role];
      assert.ok(s.rule && s.severity && s.rationale && s.next);
      assert.equal(Object.hasOwn(s, 'contract'), row.expected[index] === 'design');
      if (!s.contract) continue;
      const check = ajv.compile(s.contract.schema);
      assert.ok(check(s.contract.example), JSON.stringify(check.errors));
      assert.ok(!check({ ...s.contract.example, unreviewed: true }));
      assert.ok(!check({ ...s.contract.example, goal_id: '' }));
    }
    const contract = g.signals.outcome.contract;
    assert.equal(contract?.deduplicateBy, row.key);
    const mapped = contract?.mapping?.example;
    assert.equal(Array.isArray(mapped) ? mapped[1].event : mapped?.event, row.event);
    const ready = !['review', 'coverage'].includes(row.brief);
    assert.deepEqual(validateMeasurement(plan, b), { valid: true, ready, issues: [] });
  }
  assert.equal(reviewed.size, corpus.length);
  for (const name of ['checkout', 'product', 'review', 'coverage']) {
    for (const g of read(name).goals) assert.ok(reviewed.has(name + '/' + g.id));
  }
});

test('the same synthetic fixture can log an unchanged save and verify an unexecuted trace', async () => {
  const app = createComparison('settings');
  const params = { marketingEmails: true };
  const before = app.snapshot();
  const panel = comparisonPanel();
  const trace = buildTrace({ panel, port: 'set-preferences', params, outcome: { status: 'succeeded' } });
  assert.equal(verifyTrace(trace, { panel }), true);
  assert.equal(app.log().length, 0);
  const b = one('product', 2);
  b.panel = panel;
  b.goals[0].port = trace.port.id;
  b.goals[0].outcome.kind = 'trace';
  assert.equal(outcome(b).disposition, 'ask');
  assert.equal(goal(b).comparable, false);
  assert.deepEqual(await app.run({ params }), before);
  assert.equal(app.log().length, 1);
  b.goals[0].outcome = { kind: 'application', ref: 'settings.persisted', fact: 'unchanged' };
  const plan = designMeasurement(b);
  assert.equal(plan.ready, true);
  assert.equal(plan.goals[0].signals.outcome.disposition, 'skip');
  assert.equal(plan.goals[0].signals.start.disposition, 'reuse');
  assert.ok(!plan.goals[0].metric);
});

test('one next review prioritizes a prohibition, then asks about credible outcome evidence', () => {
  const b = read('review');
  const plan = designMeasurement(b);
  assert.equal(plan.nextReview.goal, 'unsafe');
  assert.equal(plan.nextReview.rule, 'privacy.field');
  plan.nextReview.action = 'ignore';
  assert.equal(validateMeasurement(plan, b).valid, false);
  b.goals.splice(2, 1);
  const next = designMeasurement(b).nextReview;
  assert.equal(next.goal, 'shop');
  assert.equal(next.role, 'outcome');
  assert.equal(next.rule, 'source.proxy');
});

test('a button, approval, panel, trace or request cannot confirm a purchase, even with correct fields', () => {
  const b = one();
  const source = b.goals[0].outcome;
  for (const kind of ['html', 'panel', 'trace']) {
    source.kind = kind;
    assert.equal(outcome(b).rule, 'source.proxy');
    assert.equal(outcome(b).contract, undefined);
  }
  source.kind = 'application';
  for (const fact of ['click', 'approval', 'request', 'intent', 'page_view', 'unknown']) {
    source.fact = fact;
    assert.equal(outcome(b).disposition, 'ask');
  }
  delete b.goals[0].outcome;
  assert.equal(outcome(b).rule, 'source.missing');
});

test('stage the smallest decision question, preserve a useful no collection result', () => {
  const b = one();
  delete b.decision.owner;
  delete b.decision.windowHours;
  assert.deepEqual(outcome(b).missing, ['owner']);
  b.decision.owner = 'Operations';
  assert.deepEqual(outcome(b).missing, ['windowHours']);
  b.goals[0].why = null;
  const plan = designMeasurement(b);
  assert.ok(Object.values(plan.goals[0].signals).every(s => s.disposition === 'skip' && !s.contract));
  assert.deepEqual(validateMeasurement(plan, b), valid);
});

test('a reviewed existing source replaces extra collection and suppresses destination output', () => {
  const b = one('product', 2);
  b.goals[0].outcome.kind = 'existing';
  b.goals[0].outcome.fields = ['occurred_at', 'goal_id'];
  const s = outcome(b);
  assert.equal(s.disposition, 'reuse');
  assert.equal(s.source, 'preferences.commit');
  assert.equal(s.contract, undefined);
  assert.deepEqual(s.fields, ['goal_id', 'occurred_at']);
  b.goals[0].outcome.fields.pop();
  assert.deepEqual(outcome(b).missing, ['goal_id']);
  assert.ok(!goal(b).comparable);
});

test('permission is independent from action confirmation and cannot be widened by a client profile', () => {
  const b = one();
  for (const permission of ['unknown', 'denied']) {
    b.policy.permission = permission;
    const g = goal(b);
    assert.equal(g.signals.outcome.disposition, permission === 'denied' ? 'block' : 'ask');
    assert.ok(Object.values(g.signals).every(s => !s.contract));
    assert.ok(!g.comparable);
  }
  delete b.policy;
  assert.equal(outcome(b).rule, 'privacy.permission');
  b.policy = { permission: 'granted', revision: 'shop.2', purchaseState: 'paid' };
  assert.equal(outcome(b).rule, 'privacy.destination');
  b.policy.destinations = ['ga4'];
  b.policy.allowFields = [...b.goals[0].outcome.fields, 'item_id', 'quantity', 'unit_net_minor'];
  assert.equal(outcome(b).rule, 'privacy.field');
  b.policy.allowFields.push('discount_minor');
  assert.equal(outcome(b).rule, 'goal.incomplete');
  assert.equal(outcome(b).contract, undefined);
  b.policy.allowFields = [...new Set([...b.policy.allowFields, ...b.goals[0].start.fields, ...b.goals[0].resolution.fields])];
  assert.equal(outcome(b).disposition, 'design');
  b.policy.allowFields.push('password');
  b.goals[0].outcome.fields.push('password');
  const plan = designMeasurement(b);
  assert.equal(plan.goals[0].signals.outcome.severity, 'critical');
  assert.ok(!JSON.stringify(plan).includes('password'));
});

test('contradictions, competing publishers and unreviewed purchase timing prevent output', () => {
  const b = one();
  const source = b.goals[0].outcome;
  delete source.purchaseState;
  assert.equal(outcome(b).rule, 'commerce.state');
  source.purchaseState = 'accepted';
  assert.equal(outcome(b).rule, 'source.conflict');
  source.purchaseState = 'paid';
  source.fact = 'invoice_paid';
  assert.equal(outcome(b).disposition, 'block');
  source.fact = 'order_confirmed';
  b.goals.push({ ...b.goals[0], id: 'same_sale' });
  assert.ok(designMeasurement(b).goals.every(g => g.signals.outcome.rule === 'source.conflict'));
  b.goals.pop();
  source.kind = 'conflict';
  assert.equal(outcome(b).disposition, 'block');
});

test('the neutral goal definition survives route changes and delays and withholds comparison without a join', () => {
  const b = one('product', 0);
  const g = goal(b);
  assert.deepEqual(g.metric.paths, ['human', 'assisted', 'delegated', 'unknown']);
  assert.equal(g.metric.zeroDenominator, null);
  assert.deepEqual(g.qa.filter(q => q.handoff).map(q => [q.initial_path, q.recovered, q.verified]), [['delegated', true, 1]]);
  assert.ok(g.qa.some(q => q.handoff === false && q.verified === 1));
  assert.ok(g.qa.some(q => q.denominator === 3 && q.unresolved === 1 && q.verified === 0));
  b.goals[0].start.fields = ['goal_id', 'started_at'];
  assert.deepEqual(goal(b).signals.start.missing, ['initial_path']);
  assert.equal(goal(b).metric, undefined);
  assert.equal(outcome(b).contract, undefined);
});

test('GA4 payloads use net item prices once and link partial reversals to the original purchase', () => {
  const [sale, refund] = designMeasurement(read('checkout')).goals.map(g => g.signals.outcome.contract);
  for (const c of [sale, refund]) {
    const [reset, push] = c.mapping.example;
    assert.deepEqual(reset, { ecommerce: null });
    assert.equal(push.ecommerce.transaction_id, c.example.order_id);
    assert.equal(push.ecommerce.currency, 'EUR');
    assert.equal(push.ecommerce.items[0].price, 12);
    assert.equal(push.ecommerce.items[0].discount, 1);
    assert.equal(push.ecommerce.value, c.example.items[0].quantity * 12);
    assert.equal(push.ecommerce.goal_id, undefined);
    const check = ajv.compile(c.schema);
    assert.equal(check({ ...c.example, items: [] }), false);
    assert.equal(check({ ...c.example, currency: 'eur' }), false);
    c.example.items[0].quantity = -1;
    assert.equal(check(c.example), false);
  }
  assert.equal(sale.mapping.example[1].ecommerce.value, 24);
  assert.equal(refund.mapping.example[1].ecommerce.value, 12);
  assert.equal(refund.example.order_id, sale.example.order_id);
  assert.notEqual(sale.deduplicateBy, refund.deduplicateBy);
});

test('destination eligibility includes delivery and subject binding', () => {
  const b = one('product', 2);
  const s = outcome(b);
  assert.deepEqual(s.contract.mapping.example.properties, { distinct_id: 'subject_1' });
  assert.equal(s.contract.mapping.example.timestamp, s.contract.example.occurred_at);
  b.goals[0].outcome.delivery = 'browser';
  assert.equal(outcome(b).rule, 'destination.delivery');
  b.goals[0].outcome.fields.pop();
  assert.deepEqual(outcome(b).missing, ['subject_key']);
  b.goals[0].destination = 'ga4';
  assert.equal(outcome(b).rule, 'destination.domain');
  const shop = one();
  shop.goals[0].outcome.delivery = 'server';
  assert.equal(outcome(shop).rule, 'destination.delivery');
});

test('validation accepts an authored subset and rejects omissions, false readiness, unsafe fields and stale plans', () => {
  const b = read('checkout');
  const lean = designMeasurement(b);
  lean.goals.reverse();
  for (const g of lean.goals) {
    delete g.qa;
    for (const s of Object.values(g.signals)) {
      delete s.next;
      delete s.rationale;
      if (s.contract) delete s.contract.example;
    }
  }
  assert.deepEqual(validateMeasurement(lean, b), valid);
  for (const edit of [
    p => { p.goals[0].signals.outcome.contract.deduplicateBy = 'order_id'; },
    p => { p.goals[0].signals.outcome.contract.mapping.example[1].ecommerce.value = 2400; },
    p => { p.goals[0].signals.outcome.contract.schema.additionalProperties = true; },
    p => { delete p.goals[0].signals.start; },
    p => { p.goals[0].signals.start.contract = {}; },
    p => { p.goals[0].metric.denominator = 'successful calls only'; },
    p => { p.goals[0].id = p.goals[1].id; },
    p => { p.goals.pop(); },
    p => { p.goals[1].secret_marker = 'secret_marker'; },
    p => { p.plan = 'future'; },
    p => { p.ready = false; },
  ]) {
    const copy = structuredClone(lean);
    edit(copy);
    const result = validateMeasurement(copy, b);
    assert.equal(result.valid, false);
    assert.equal(result.ready, false);
    assert.ok(!JSON.stringify(result).includes('secret_marker'));
  }
  b.policy.permission = 'denied';
  const review = validateMeasurement(lean, b);
  assert.equal(review.valid, false);
  assert.ok(review.issues.some(i => i.code === 'plan.forbidden_output'));
});

test('closed, bounded inputs fail without reflecting data or evaluating accessors', () => {
  const b = one();
  for (const edit of [
    x => { x.brief = 'future'; },
    x => { x.goals.push(x.goals[0]); },
    x => { x.goals[0].port = 'unknown'; },
    x => { x.panel = { secret_marker: 1 }; },
    x => { x.goals[0].id = '__proto__'; },
    x => { x.goals[0].template = 'constructor'; },
    x => { x.decision.windowHours = 0; },
    x => { x.goals[0].outcome.secret_marker = 'secret_marker'; },
    x => { x.policy.relax = true; },
    x => { x.decision.action = 'x'.repeat(65537); },
    x => { x.self = x; },
    x => { x.goals[0].outcome.fields = ['goal_id', 'goal_id']; },
    x => { x.goals = Array.from({ length: 13 }, (_, i) => ({ id: 't' + i, template: 'checkout' })); },
  ]) {
    const copy = structuredClone(b);
    edit(copy);
    assert.throws(() => designMeasurement(copy), e => e.code === 'hardwire_measurement_invalid' && !e.message.includes('secret_marker'));
  }
  let readCount = 0;
  const invalid = Object.defineProperty({}, 'goals', { get() { readCount++; } });
  assert.throws(() => designMeasurement(invalid), { code: 'hardwire_measurement_invalid' });
  assert.equal(validateMeasurement(invalid, b).valid, false);
  assert.equal(readCount, 0);
});

test('repeated planning is isolated from caller mutations and accepts the maximum goal count', () => {
  const b = one();
  const expected = designMeasurement(b);
  const other = designMeasurement(b);
  other.goals[0].signals.outcome.contract.schema.properties.items.items.required.length = 0;
  other.goals[0].metric.paths.pop();
  assert.deepEqual(designMeasurement(b), expected);
  b.goals = Array.from({ length: 12 }, (_, i) => {
    const g = structuredClone(b.goals[0]);
    g.id = 'store_' + i;
    g.start.kind = 'application';
    g.outcome.ref += i;
    return g;
  });
  assert.deepEqual(validateMeasurement(designMeasurement(b), b), valid);
});

test('a comparison without a denominator or disputed resolution defers every new contract for that goal', () => {
  for (const role of ['start', 'resolution']) {
    const b = read('checkout');
    const old = designMeasurement(b);
    if (role === 'start') delete b.goals[0].start;
    else b.goals[0].resolution.kind = 'conflict';
    const p = designMeasurement(b);
    const [shop, refunds] = p.goals;
    assert.equal(p.ready, false);
    assert.equal(p.nextReview.role, role);
    assert.equal(shop.comparable, false);
    assert.equal(shop.signals.outcome.disposition, 'ask');
    assert.equal(shop.signals.outcome.rule, 'goal.incomplete');
    assert.ok(Object.values(shop.signals).every(s => !s.contract));
    assert.deepEqual(refunds, old.goals[1]);
    assert.deepEqual(validateMeasurement(p, b), { valid: true, ready: false, issues: [] });
    shop.signals.outcome.contract = old.goals[0].signals.outcome.contract;
    assert.ok(validateMeasurement(p, b).issues.some(i => i.code === 'plan.forbidden_output'));
  }
});

test('missing route evidence prompts review, a known blind spot blocks, and a client can narrow the comparison', () => {
  const b = one();
  const prior = designMeasurement(b);
  delete b.goals[0].outcome.paths;
  assert.equal(outcome(b).rule, 'source.coverage');
  assert.equal(validateMeasurement(prior, b).valid, false);
  b.goals[0].outcome.paths = ['human'];
  assert.equal(outcome(b).disposition, 'block');
  assert.deepEqual(outcome(b).missing, ['assisted', 'delegated']);
  b.goals[0].outcome.paths.push('delegated');
  b.decision.paths = ['delegated', 'human'];
  const p = designMeasurement(b);
  assert.deepEqual(p.goals[0].metric.paths, ['human', 'delegated', 'unknown']);
  assert.deepEqual(validateMeasurement(p, b), valid);
  b.decision.paths.reverse();
  assert.deepEqual(designMeasurement(b), p);
  b.goals[0].start.kind = 'application';
  const start = goal(b).signals.start.contract;
  const check = ajv.compile(start.schema);
  assert.ok(check(start.example));
  assert.ok(check({ ...start.example, initial_path: 'unknown' }));
  assert.ok(!check({ ...start.example, initial_path: 'assisted' }));
  for (const paths of [['human'], ['human', 'unknown'], ['delegated', 'delegated']]) {
    b.decision.paths = paths;
    assert.throws(() => designMeasurement(b), { code: 'hardwire_measurement_invalid' });
  }
});

test('one shared goal key is required across all sources including existing records', () => {
  for (const role of roles) {
    const b = one('product', 1);
    delete b.goals[0][role].keySpace;
    assert.equal(goal(b).signals[role].rule, 'source.join');
    b.goals[0][role].keySpace = 'another.namespace';
    const p = designMeasurement(b);
    assert.equal(p.ready, false);
    assert.equal(p.nextReview.rule, 'source.join_conflict');
    assert.equal(p.goals[0].metric, undefined);
  }
});

test('earlier briefs remain reviewable and stale plans fail with one version diagnostic', () => {
  const b = one();
  for (const role of roles) {
    delete b.goals[0][role].paths;
    delete b.goals[0][role].keySpace;
  }
  const p = designMeasurement(b);
  assert.equal(p.ready, false);
  assert.equal(p.nextReview.rule, 'source.coverage');
  assert.ok(Object.values(p.goals[0].signals).every(s => !s.contract));
  for (const path of ['plan', 'ruleset']) {
    const stale = { ...p, [path]: p[path].replace('/2', '/1') };
    assert.deepEqual(validateMeasurement(stale, b), {
      valid: false, ready: false, issues: [{ code: 'plan.unsupported_version', path }],
    });
  }
});

test('a no change candidate never justifies new surrounding instrumentation', () => {
  const b = one('product', 2);
  const g = b.goals[0];
  g.start.kind = g.resolution.kind = 'application';
  g.outcome.fact = 'unchanged';
  const p = designMeasurement(b);
  assert.ok(Object.values(p.goals[0].signals).every(s => s.disposition === 'skip' && !s.contract));
  assert.deepEqual(validateMeasurement(p, b), valid);
});

test('example keys are scoped to one goal and validation paths follow the submitted goal order', () => {
  const b = read('checkout');
  b.goals[0].start.kind = 'application';
  const p = designMeasurement(b);
  const [sale, refund] = p.goals.map(g => g.signals.outcome.contract.example);
  assert.notEqual(sale.goal_id, refund.goal_id);
  assert.equal(sale.order_id, refund.order_id);
  assert.equal(p.goals[0].signals.start.contract.example.goal_id, sale.goal_id);
  assert.equal(p.goals[0].signals.resolution.contract.example.goal_id, sale.goal_id);
  p.goals.reverse();
  p.goals[0].signals.outcome.contract.deduplicateBy = 'order_id';
  assert.deepEqual(validateMeasurement(p, b).issues, [
    { code: 'plan.mismatch', path: 'goals.0.signals.outcome.contract.deduplicateBy' },
  ]);
});
