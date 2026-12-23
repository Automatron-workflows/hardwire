// Fixed semantics, never taken from an HTML label, MCP result or trace.
const templates = {
  start: {
    fact: 'eligible_start', key: 'goal_id', fields: ['goal_id', 'started_at', 'initial_path'],
    trigger: 'Register eligibility before routing. Attach the first assigned path, preserving unknown if unobserved.',
    exclude: 'Retries, redirects and later human intervention never start a second goal.',
  },
  resolution: {
    fact: 'journey_resolved', key: 'goal_id',
    fields: ['goal_id', 'resolved_at', 'status', 'handoff', 'recovered', 'approval_failed', 'duplicate_effect'],
    trigger: 'Record terminal state or mark unresolved at the horizon. Correct late records by goal.',
    exclude: 'A required human approval alone is neither a handoff nor manual recovery.',
  },
  sign_in: {
    fact: 'session_established', key: 'goal_id',
    trigger: 'The application confirms a new authenticated session for a previously signed out requester.',
    exclude: 'Opening sign in, approving access, refreshes and existing sessions do not count.',
  },
  invoice_payment: {
    fact: 'invoice_paid', key: 'invoice_id',
    trigger: 'The ledger confirms an unpaid invoice became paid.',
    exclude: 'A payment request, owner approval, authorization hold or repeated receipt is insufficient.',
  },
  preference_change: {
    fact: 'preference_changed', key: 'goal_id',
    trigger: 'Compare persisted state before and after commit. Count only a changed value.',
    exclude: 'A toggle, rejected update or unchanged save contributes zero. Retain the eligible start. Keep the values private.',
  },
  checkout: {
    fact: 'order_confirmed', key: 'order_id',
    trigger: 'The order system commits the agreed purchase state for a distinct order.',
    exclude: 'A Buy click, quote, authorization or thank you page alone contributes zero.',
  },
  refund: {
    fact: 'refund_confirmed', key: 'refund_id',
    trigger: 'The ledger confirms a distinct full or partial reversal linked to the original order.',
    exclude: 'A request or retry contributes zero. Preserve the purchase and all distinct partial refunds.',
  },
};

const opaque = { type: 'string', minLength: 1, maxLength: 128 };
const timestamp = { type: 'string', format: 'date-time' };
const money = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER };
const flag = { type: 'boolean' };
const closed = properties => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });
const item = closed({
  item_id: opaque, quantity: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER },
  unit_net_minor: money, discount_minor: money,
});
const fields = {
  goal_id: opaque, started_at: timestamp, occurred_at: timestamp, resolved_at: timestamp,
  initial_path: { type: 'string' },
  status: { type: 'string', enum: ['completed', 'failed', 'cancelled', 'unresolved'] },
  handoff: flag, recovered: flag, approval_failed: flag, duplicate_effect: flag,
  invoice_id: opaque, order_id: opaque, refund_id: opaque, subject_key: opaque,
  currency: { type: 'string', pattern: '^[A-Z]{3}$' },
  minor_digits: { type: 'integer', minimum: 0, maximum: 4 },
  items: { type: 'array', minItems: 1, maxItems: 200, items: item },
  tax_minor: money, shipping_minor: money,
};

export function specification(goal, role, paths) {
  const template = templates[role === 'outcome' ? goal.template : role];
  const required = template.fields ?? [...new Set(['goal_id', 'occurred_at', template.key])];
  const destination = role === 'outcome' && goal.outcome?.kind !== 'existing' ? goal.destination : undefined;
  const trigger = role === 'outcome' && goal.outcome?.purchaseState
    ? 'The order system first commits the ' + goal.outcome.purchaseState + ' state for a distinct order.' : template.trigger;
  if (goal.template === 'refund' && role === 'outcome') required.push('order_id');
  if (destination === 'ga4') required.push('currency', 'minor_digits', 'items', 'tax_minor', 'shipping_minor');
  if (destination === 'posthog') required.push('subject_key');
  return { ...template, trigger, required, destination, paths };
}

function example(goal, paths) {
  return {
    goal_id: goal.id + '_request_1', started_at: '2026-01-01T10:00:00Z', initial_path: paths.at(-1),
    occurred_at: '2026-01-01T10:03:00Z', resolved_at: '2026-01-01T10:04:00Z',
    status: 'completed', handoff: false, recovered: false, approval_failed: false, duplicate_effect: false,
    invoice_id: 'inv_1', subject_key: 'subject_1', order_id: 'order_1', refund_id: 'refund_1',
    currency: 'EUR', minor_digits: 2, tax_minor: 0, shipping_minor: 0,
    items: [{ item_id: 'sku_1', quantity: goal.template === 'refund' ? 1 : 2, unit_net_minor: 1200, discount_minor: 100 }],
  };
}

function mapping(goal, event, sample) {
  if (goal.destination === 'posthog') {
    return {
      destination: 'posthog', delivery: 'server',
      bindings: { distinct_id: 'subject_key', timestamp: 'occurred_at' },
      instructions: [
        'Use the approved opaque subject of the task. Never identify an agent or approver as the customer.',
        'Publish once from the confirmed source. Do not copy raw input, session tokens or preference values.',
      ],
      example: { event, timestamp: sample.occurred_at, properties: { distinct_id: sample.subject_key } },
    };
  }
  const scale = 10 ** sample.minor_digits;
  const items = sample.items.map(i => ({
    item_id: i.item_id, price: i.unit_net_minor / scale, discount: i.discount_minor / scale, quantity: i.quantity,
  }));
  const net = sample.items.reduce((sum, i) => sum + i.unit_net_minor * i.quantity, 0);
  return {
    destination: 'ga4', delivery: 'browser',
    bindings: {
      transaction_id: 'order_id', currency: 'currency', value: 'sum(items.unit_net_minor * items.quantity) / 10^minor_digits',
      tax: 'tax_minor / 10^minor_digits', shipping: 'shipping_minor / 10^minor_digits',
      items: { item_id: 'item_id', quantity: 'quantity', price: 'unit_net_minor / 10^minor_digits', discount: 'discount_minor / 10^minor_digits' },
    },
    instructions: [
      'Publish only after a confirmed receipt reaches the browser. Choose one publisher. Reconcile browser coverage against the ledger.',
      'Reject missing order keys, bad currency scales, mixed currencies or unsafe totals. Exclude shipping and tax from value. Unit prices already include discounts.',
      'Clear prior ecommerce state, then push the event and its complete ecommerce object together.',
      ...(goal.template === 'refund' ? ['Send only the reversed quantities and amounts. Reuse the purchase transaction ID and deduplicate upstream by refund ID.'] : []),
    ],
    example: [{ ecommerce: null }, {
      event: goal.template === 'refund' ? 'refund' : 'purchase',
      ecommerce: { transaction_id: sample.order_id, currency: sample.currency, value: net / scale,
        tax: sample.tax_minor / scale, shipping: sample.shipping_minor / scale, items },
    }],
  };
}

export function contract(goal, role, spec) {
  const event = goal.id + '_' + spec.fact;
  const values = example(goal, spec.paths);
  const select = from => Object.fromEntries(spec.required.map(key => [key, from[key]]));
  const sample = select(values);
  const projection = select(fields);
  if (role === 'start') projection.initial_path = { type: 'string', enum: [...spec.paths, 'unknown'] };
  return {
    event, version: 1, fact: spec.fact, trigger: spec.trigger, exclude: spec.exclude,
    source: goal[role].ref, joinBy: 'goal_id', keySpace: goal[role].keySpace, deduplicateBy: spec.key,
    schema: closed(projection), example: sample,
    ...(spec.destination ? { mapping: mapping(goal, event, sample) } : {}),
  };
}

export function metricDefinition(goal, paths) {
  return {
    name: goal.id + '_completion_rate',
    grain: 'One goal_id per eligible request, including retries under the same ID.',
    denominator: 'Distinct eligible starts in the selected paths whose observation window has elapsed, including failed, cancelled and unresolved journeys. Report unknown assignment separately.',
    numerator: 'Denominator goals with a verified ' + templates[goal.template].fact + ' during the window, counted once even after recovery.',
    window: 'UTC occurrence time from started_at inclusive until started_at plus decision.windowHours exclusive.',
    formula: 'numerator / denominator', zeroDenominator: null,
    groupBy: 'initial_path', paths: [...paths, 'unknown'], keySpace: goal.start.keySpace,
    attribution: {
      human: 'The person performs the task unaided.',
      assisted: 'An agent advises while the person performs the task.',
      delegated: 'An agent performs the task for the person, including any required review.',
      unknown: 'No reliable original assignment. Never impute from the final actor or a trace.',
    },
    guardrails: ['handoff', 'recovered', 'approval_failed', 'duplicate_effect', 'failed', 'cancelled', 'unresolved'],
    guardrailRates: 'Count distinct eligible goals with each condition over the same denominator. Report missing resolutions separately.',
    interpretation: 'Compare like populations. Report missing path and unresolved coverage. Self selection cannot establish causal benefit.',
    reconciliation: 'Join by goal_id within this goal. Investigate orphan records, unmatched effects and conflicts. Restate by occurrence time for late evidence.',
  };
}

export function scenarios(goal, paths) {
  const outcome = templates[goal.template];
  return [
    { given: outcome.exclude, verified: 0 },
    { given: 'Repeat the same confirmed effect twice with one ' + outcome.key + '.', verified: 1 },
    ...(paths.includes('delegated') ? [{
      given: 'A human recovers a delegated attempt within the window.',
      initial_path: 'delegated', handoff: true, recovered: true, verified: 1,
    }] : []),
    { given: 'Required approval only, then confirmed completion.', handoff: false, verified: 1 },
    { given: 'One cancelled, one failed and one still unresolved at the horizon.', denominator: 3, verified: 0, unresolved: 1 },
    { given: 'The source cannot establish the route.', initial_path: 'unknown' },
    ...(goal.template === 'refund' ? [{ given: 'Two different partial reversals of one order, each retried.', distinctRefunds: 2 }] : []),
  ];
}
