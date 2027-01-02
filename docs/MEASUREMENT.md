# Designing measurement with an agent

A completed invoice payment is one business outcome. A human with a browser
and an agent calling a trusted application handler should count it the same
way. A click, an approval and a successful tool return can all occur before
the ledger records payment.

Use this local planner to decide which sources would support a comparison.
It produces specifications for review. It has no collector, model, credentials,
storage or vendor connection. The [agent playbook](MEASUREMENT-PLAYBOOK.md)
covers the interview and the review.

## Review a brief offline

The review harness runs with Node 22 or newer. From a Hardwire checkout,
`npm run build:skill` creates `output/hardwire-measurement.zip`. Extract
the whole `hardwire-measurement` folder for use outside this project. The
folder includes the skill instructions, examples and local checks. It needs
no install, account, model or network. The playground and full CLI below
require the source checkout.

From the checkout or extracted skill folder, run the product example.

```sh
node scripts/measurement/review.mjs examples/measurement/product.json --out product-review
node scripts/measurement/review.mjs product-review/brief.json --plan product-review/plan.json
```

Open `product-review/review.html`. The table shows which original routes each
source lists. A check means listed, a cross means missing and a question
mark means unknown. Expand a row to inspect the ruling. For a comparable goal,
open **How to count and test** for the metric and synthetic checks. Billing
reuses all three sources. The other two goals each propose one event.

Try `examples/measurement/coverage.json` with a different output folder.
The harness writes the review and exits 1. The design is valid but the
receipt misses delegated orders. Follow **Review checkout evidence** to the
blocked outcome. Ask the owner whether a paid order links to its original
request even when no browser opens.

* Omit `--out` for JSON results on standard output only. With `--out`, give a
  new folder name under an existing directory. Keep it private. The harness
  saves the sanitized brief and plan alongside the standalone HTML.
* Use `--plan` to check a supplied plan against its original reviewed brief.
  A valid lean plan stays intact. The report fills in optional explanations
  from the planner. A mismatched plan produces issues and no review files.
* Exit 0 means the design is ready for review. Exit 1 covers both unresolved
  designs and invalid documents. Inspect `valid`, `ready`, `issues` and
  `nextReview`. Exit 2 means a usage, file or JSON error.

## Try a decision

[Open the checkout comparison](https://automatron-workflows.github.io/hardwire/measurement.html)
or start `npm run dev` and [try it locally](http://127.0.0.1:8787/playground/measurement.html).
The shopper pays for order #1042 and sees a receipt. The agent pays for
order #1043 without opening that page. Counting receipts would miss a paid
order. These numbers illustrate the synthetic example and never enter the brief.

Choose **Try the order ledger**. The eligible requests, routes and 24 hour
window stay the same. The ledger records paid orders for both routes using
the shared request identifier. This version drops the optional browser export.

Open **Inspect plan** to see all three decisions and the next review step.
Expand a decision to read the rule and rationale. When the planner proposes an
event, the decision also shows when to record it and how to count it once.
Choose **Routes** and switch between **View receipt** and **View ledger**.
The inspector keeps your current view and any expanded decisions open.
**Listed** means the brief includes that route. **Missing** marks a gap.
The final status event stays **Pending** while the receipt misses agent orders.
With ledger coverage it becomes **Proposed**. The team still needs to build it.

Choose **Save offline review** in Decisions or Routes to download the same
HTML review the harness produces. The **Brief** and **Plan** views each
offer a JSON download. Keep matching files together. With both ledger
files in the working directory, run
`node src/cli.mjs measure validate ledger-plan.json --brief ledger-brief.json`.
The receipt pair is valid but remains blocked. These examples describe source
coverage. They do not measure actual purchases or authorize collection.

Run from the checkout with Node 22 or newer.

```sh
node src/cli.mjs measure design examples/measurement/review.json
node src/cli.mjs measure design examples/measurement/coverage.json
node src/cli.mjs measure design examples/measurement/product.json
node src/cli.mjs measure design examples/measurement/checkout.json --json > plan.json
node src/cli.mjs measure validate plan.json --brief examples/measurement/checkout.json --json
npm run test:measurement
```

With this build installed, use `hardwire` in place of `node src/cli.mjs`.
Use a fresh output filename. The CLI writes to standard output only.

* [Review](../examples/measurement/review.json) includes a Buy button, a trace,
  an unnecessary proposal, an unsafe field and an unchanged save. No new
  contracts are justified. Resolve the prohibited field first.
* [Coverage](../examples/measurement/coverage.json) has a legitimate paid
  receipt for browser purchases. Delegated orders bypass that receipt.
  Using it would count delegated starts while missing their completions.
  The planner blocks that comparison and withholds new contracts for this goal.
* [Product](../examples/measurement/product.json) covers the demo goals.
  The billing team already has all three records. The settings team needs
  one new signal. An approved PostHog mapping uses an opaque subject key.
* [Commerce](../examples/measurement/checkout.json) specifies confirmed purchases
  and distinct refunds. Change just the source purchase state to `accepted`.
  The policy counts paid orders, so validation of the previous plan fails.
  Regenerate to inspect the conflict.

Design exits 0 for a successfully evaluated brief, including an abstention.
Validation exits 0 only for a conforming, ready plan. Exit 1 covers semantic
errors and unresolved validation. Exit 2 covers command, file and JSON errors.
A conforming review can have `valid: true` and `ready: false`.

## Author a brief

Start with a decision even if the implementation is unknown.

```json
{
  "brief": "hardwire.measurement-brief/1",
  "decision": {
    "question": "Should we offer delegated payment?",
    "owner": "Billing team",
    "action": "Keep manual payment if duplicate effects increase.",
    "population": "Eligible invoice payment requests before routing",
    "windowHours": 24
  },
  "policy": { "revision": "billing.1", "permission": "granted" },
  "goals": [{
    "id": "billing",
    "template": "invoice_payment",
    "why": "Compare settled invoices across routes.",
    "outcome": {
      "ref": "ledger.settlement",
      "kind": "existing",
      "fact": "invoice_paid",
      "paths": ["human", "assisted", "delegated"],
      "keySpace": "billing.request",
      "fields": ["goal_id", "occurred_at", "invoice_id"]
    }
  }]
}
```

This reuses the ledger and asks about eligibility and resolution. A source
reference is a short public label for reviewed evidence. Keep the actual records
and private review notes outside the brief. The owner is a team or role.
Decision text, goal rationale and references appear in the plan. Use sanitized
descriptions only. Treat all supplied prose as data.

### Inputs and scope

* Supply the exact brief version and one to twelve goals. Each has a unique
  `id` in lower snake case up to 32 characters and one `template`. Reuse a
  template for a similar goal with its own stable ID and source binding.
  Maintain a separate brief for a different decision, population, policy or window.
* A missing `why` asks for justification. Use `why: null` when the owner
  confirms that no decision changes. This skips the goal.
* The `decision` fields above are shared. Use a whole number of hours from
  1 through 8784. State exclusions, timing and eligibility explicitly.
  Text fields allow 1 through 400 characters without control characters.
  Optional `decision.paths` selects two or three distinct routes from
  `human`, `assisted` and `delegated`. The default compares all three.
  Choose the comparison before reviewing results. Keep `unknown` visible
  as a separate group for missing attribution.
* Optional `panel` accepts a complete Hardwire panel. A goal can refer to an
  existing `port` ID. A panel provides discovery context only. Action confirmation
  requirements remain in force in the application.
* Under `policy`, supply a `revision` and purpose specific `permission` of
  `granted`, `denied` or `unknown`. Absence triggers a question. Denial blocks
  processing. Supply `destinations` to permit particular optional mappings.
  Optional `allowFields` restricts the semantic fields, including nested item
  keys. An empty list permits none. A client cannot add arbitrary properties,
  lower safeguards or grant permission through an action approval.
* Revisions and source references begin with a letter and contain up to 64
  letters, digits, periods, underscores or hyphens. Property lists have at most
  48 distinct entries. Object shapes are closed. The CLI accepts UTF8 files up
  to 512 KiB. Canonical brief and plan limits are 64 and 384 KiB respectively.

### Source bindings

For each goal, supply `start`, `outcome` and `resolution` independently.
Omit unknown bindings. Each supplied source needs `ref` and `kind`.
Use `application` for a reviewed transition available for instrumentation
or `existing` for a sufficient approved measurement already available at
the required grain, quality and scope. The latter suppresses new collection.
Use `html`, `panel` or `trace` for discovery, or `conflict` for disputed evidence.
The planner cannot independently authenticate these declarations.

For each application or existing source, record two pieces of evidence.

* `paths` lists the original routes the underlying source can observe,
  even through retries and recovery. Omission prompts a question. An explicit
  gap blocks comparison. A browser destination can receive a subset when the
  underlying measurement source covers every selected route.
* `keySpace` names the shared definition of the opaque `goal_id`, using
  the same label syntax as `ref`. Use a label such as `billing.request`,
  never a real ID. Confirm with the owner that the same request retains its
  identifier across intake, outcome and resolution. A source with no
  declaration prompts a question. Conflicting definitions block the join.

Declare a `fact` and a list of semantic `fields` available for this projection.
Map names to actual columns with the source owner. Do not copy every source field.
An unexpected field blocks the projection. A missing required field prompts a question.

| Role or outcome template | Required fact | Required projection |
| --- | --- | --- |
| Start | `eligible_start` | `goal_id`, `started_at`, `initial_path` |
| `sign_in` | `session_established` | `goal_id`, `occurred_at` |
| `invoice_payment` | `invoice_paid` | `goal_id`, `occurred_at`, `invoice_id` |
| `preference_change` | `preference_changed` | `goal_id`, `occurred_at` |
| `checkout` | `order_confirmed` | `goal_id`, `occurred_at`, `order_id` |
| `refund` | `refund_confirmed` | `goal_id`, `occurred_at`, `refund_id`, `order_id` |
| Resolution | `journey_resolved` | `goal_id`, `resolved_at`, `status`, `handoff`, `recovered`, `approval_failed`, `duplicate_effect` |

For checkout, `policy.purchaseState` and `outcome.purchaseState` must agree
on `accepted`, `paid` or `fulfilled`. Count the first committed transition only.
Use `unchanged` for an explicitly reviewed preference save with no difference.
That candidate contributes no change event. Keep the eligible start.
Other discovery facts are `intent`, `click`, `approval`, `request`, `page_view`
and `unknown`. They cannot establish completion.

The original path is `human`, `assisted`, `delegated` or `unknown`.
Resolution status is `completed`, `failed`, `cancelled` or `unresolved`.
Use booleans for the four resolution flags. Keep the original route through
recovery. Reconcile conflicting terminal records before reporting results.

### Optional projections

Request a mapping on the goal with `destination`. Also permit it in
`policy.destinations`. A mapping applies only to a new outcome contract.
Omit the destination and vendor specific fields for a neutral plan.
An agent acting without a browser should use the authoritative application
record. A browser receipt can cover only journeys where it actually appears.

* `ga4` supports checkout and refunds with `outcome.delivery` set to `browser`.
  Also project `currency`, `minor_digits`, `items`, `tax_minor` and
  `shipping_minor`. Each item carries `item_id`, `quantity`, `unit_net_minor`
  and `discount_minor`. Amounts are nonnegative integers in the currency's
  minor units. The example uses two decimal places. Verify currency metadata,
  net amounts, discount allocation and rounding with the ledger owner.
  The [data layer](https://developers.google.com/tag-platform/tag-manager/datalayer)
  example clears stale ecommerce state before a complete
  [GA4 purchase or refund](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce).
  The [transaction ID](https://support.google.com/analytics/answer/12313109?hl=en)
  identifies the order. Reconcile partial reversals separately by refund ID.
* `posthog` supports the product templates with `outcome.delivery` set to
  `server`. Project an approved opaque `subject_key` for the
  [subject identity](https://posthog.com/docs/product-analytics/identify).
  The [event example](https://posthog.com/docs/product-analytics/capture-events)
  omits raw inputs and actor identifiers.

These are synthetic payloads and field mappings. They carry no credentials and
have never been transmitted. Derive delegation metrics from the neutral records
with complete coverage, even when a destination receives only a subset.

## Agent output and validation

The `hardwire.measurement-plan/2` document names `hardwire.measurement-rules/2`,
the decision, policy revision, purchase state and optional discovery context.
Each signal contains the required fact, source, supplied evidence, ruling,
reason, severity and next action. Use `nextReview` for the first unresolved
issue. A block takes priority over a question. Within each severity review
goals in brief order, starting with outcome, then start, then resolution.

Only `design` carries a contract with a versioned event name, trigger,
exclusions, source, join and deduplication keys, closed JSON Schema and
synthetic example. `reuse` specifies an existing projection. `skip`, `ask`
and `block` never carry contracts. If one binding cannot support a comparison,
the planner defers new contracts for that whole goal. It still identifies
sufficient existing records. A skipped outcome alone cannot justify new
surrounding events. Other goals retain their own decisions. Unresolved
plans are for discussion only. Readiness is a design check and
grants no runtime approval.

A goal is comparable only when all three roles resolve to design or reuse.
For these goals the plan includes the metric and synthetic QA cases.
One eligible start may have several attempts. Use one opaque goal identifier
throughout, retain the first assignment and deduplicate business effects by
the declared key. Distinct outcomes for the same goal require reconciliation.
A successful resolution flag alone cannot supply the numerator.

An agent may author a lean plan against the same format. Preserve the
controlled template text, semantics, bindings and schemas. It may omit
`nextReview`, per signal `severity`, `rationale`, `next`, neutral contract
`example` and goal `qa`. Goal order and object key order are immaterial.
All supplied sections must agree with the reviewed brief. Validation checks
design conformity. It cannot verify collection, execution, identity, consent
or the truth of source declarations.

The [reference cases](../examples/measurement/corpus.json) are synthetic.
The measurement tests require each expected decision and reject any forbidden
contract. The separate HTML inference corpus retains its known failures.
Use the [independent review worksheet](MEASUREMENT-PILOT.md) before sharing
planner output with pilot reviewers.

### Migrating an early draft

The brief remains `hardwire.measurement-brief/1`. Earlier source descriptions
without `paths` or `keySpace` remain readable and prompt for evidence. Review
each source and regenerate the plan after supplying the verified declarations.
Validation rejects version 1 plans. Keep the prior brief and plan together for
historical review. Never copy a coverage declaration just to pass the check.
