# Agent playbook for measurement design

Use this with the [local planner](MEASUREMENT.md). Work with the application
owner and the analyst who will use the answer. Preserve unknowns. Never invent
source bindings, permissions or results to obtain a ready plan.

## Start with a decision

Ask the owner what they would do if completion improved but more users needed
manual recovery. A useful answer names who would change what and which harm
would stop expansion. If the answer changes nothing, recommend no new tracking.

1. Name the task in the user's language. Define the same success for a person
   using the interface and an agent working on their behalf.
2. Identify the eligible request before a route is chosen. Decide how long an
   outcome can take. Record exclusions before looking at results.
3. Look for an existing intake record, business record and resolution record.
   Check the population, grain, join coverage, freshness, permission and
   duplicate policy. Prefer a sufficient approved source. Record its reference.
   For each selected route, walk one eligible request through all three
   sources with the owner. Include a task that never opens a browser and
   one that needs human recovery. Verify that the request key survives both.
4. Challenge the proposed trigger. Find a plausible case where the signal fires
   but the user gets nothing, and a case where the user succeeds without it.
   Reject the proxy if either happens.
5. For every proposed property, name the calculation or safeguard that breaks
   without it. Remove everything else. Resolve the analytics purpose separately
   from application approval. Keep raw records, prompts and credentials out.
6. Write a sanitized brief. Run `hardwire measure design brief.json --json`.
   Inspect the first `nextReview` and address that question or conflict before
   proposing implementation. Leave unresolved facts visible if the owner
   cannot answer. Validate against the original reviewed brief after any edit.

## Challenge the obvious event

| Request | Counterexample | Better answer |
| --- | --- | --- |
| Count every sign in click | An agent can establish a session with no click. A person can click and leave. | Use the application record of a new authenticated session. |
| Count approved payments | A payment can fail after approval. | Reuse the ledger transition to paid. Reconcile one invoice once. |
| Log every preference save | Saving the existing value succeeds. | Check persisted state locally. Emit a change only when it differs. Omit the value. |
| Count thank you page views | Refreshes multiply views. A delegated order may have no page view. | Use one committed order record. Keep the optional browser mapping secondary. |
| Count only verified receipts in the browser | All observed receipts can be correct while delegated orders are absent. | Check route coverage in the order ledger before comparing completion. |
| Subtract refund requests from purchases | Refunds can fail or arrive in parts. | Keep the purchase and reconcile each confirmed reversal against its order. |
| Call every assisted completion autonomous | The user may have finished the work after an agent failed. | Keep the original route and flag the recovery. Required approval alone is normal. |

## Worked decision

Suppose four eligible delegated invoice requests have reached their agreed
horizon. One is paid directly, one is paid after a human takes over, one is
cancelled and one has no confirmed result. A repeated receipt arrives for the
first invoice.

The verified completion rate is **2 of 4**. One of four completed without
manual recovery. One of four remains unresolved. The duplicate receipt adds
nothing. Investigate whether a second charge actually occurred before calling
it a duplicate effect. A missing resolution is a coverage gap. No eligible
starts means no rate.

Compare equivalent tasks, windows and populations. Keep unknown assignment
visible. If the simpler cases are delegated, a higher observed completion rate
cannot establish that delegation caused the difference. State which evidence
would settle that question before recommending rollout.

## Return the smallest useful answer

* Lead with the decision, the justified recommendation and its most important
  limitation. Report a usable existing source even when no events are needed.
* For a blocker, give its evidence, consequence and one concrete remedy.
  For a question, ask the person who owns the missing fact. Stop there if
  the answer determines whether collection is justified.
* For a ready design, hand the implementation agent the validated JSON with
  the source transition, minimum projection, duplicate key and QA cases.
  Explain which alternative failed the counterexample. Keep detailed mappings
  available for inspection.
* Before live use, have the owner reconcile synthetic retries, cancellations,
  late confirmations, handoffs and privacy exclusions against their system.
  Record observed results separately from design checks. Hardwire never
  publishes tags or sends events.
