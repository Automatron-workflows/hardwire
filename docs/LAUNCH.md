# Launch Hardwire as an action contract framework

**The first audience is a team maintaining an MCP server in a Node project.**
Give that team a useful check on its next pull request. Start with one action
where an approval change would matter. Keep application policy in a test and
run it whenever the action description changes.

## The launch demonstration

Open the [captioned walkthrough](../.github/assets/developer-pilot.mp4).
Use the [interactive demo](DEMO.md) to explain the invoice and the limits of
inference. Choose **Try a team rule** after checking the sample inputs.
Preview the consent change, restore it and open **Get the CI starter** for both files. Then show
a real test failure with the [two file starter](../examples/ci/README.md).

Change a reversible preference from user confirmation to none. The format
still permits it. The application test fails because the team chose a stricter
rule. Restore the rule and show the passing test. Ask the developer which
action they would check in their own repository. This last step is the
conversion to measure.

## Where it fits

[OpenAPI](https://spec.openapis.org/oas/latest.html) describes API operations.
[MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
exposes tools to clients. Hardwire can sit in the review process for both.
It checks a declared effect, minimum confirmation and input schema, and can
produce MCP descriptions. The application must enforce real approvals.
[MCP's annotation guidance](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/)
explains why a tool hint alone cannot establish behavior.

Use reviewed contracts for integration. Treat HTML as an optional way to
start a draft. There is no OpenAPI importer or WebMCP adapter in this pilot.
Prioritize an adapter only after two independent teams need the same mapping.
Require human review of effects, permissions and unsupported constraints.

## Proposed first 90 days

Start the clock when the owner approves the pilot. The targets are proposed
decisions for the team. No adoption numbers are implied.

| Window | Owner and work | Evidence needed to expand |
| --- | --- | --- |
| Days 1 to 14 | Maintainer observes independent developers trying the saved form. Then offer the CI starter. Collect the first confusing step before providing help. | Five independent completions. Report attempts, assisted completions, failures and unassisted completions separately. Fix the first repeated blocker. |
| Days 15 to 45 | Application partner and maintainer review one known action per team. Add the test to each team's existing CI. Check in again after a different change. | Proposed target of three outside repositories with a merged check. At least two run it again on a later change. If they stop after the demo, interview them before adding adapters. |
| Days 46 to 90 | Maintainer publishes a technical walkthrough after approval. Invite an independent implementer to run the [fixed vectors](../examples/conformance/README.md) in another language. Review mismatches in public using synthetic inputs. | A repeatable partner case study with permission, a report from another implementation and a documented compatibility decision. Delay a stable format if results disagree. |

## Distribution and measurement

Use one call to action per audience. Show the film and saved form to a first
time visitor. Give an MCP maintainer the starter and failing change. Give a
language implementer the specification and vectors. Start with GitHub
Discussions and one relevant developer community after outreach approval.
Expand only once a team can describe what the check caught or saved.

The primary measure is **outside repositories running a Hardwire check on
two distinct changes within 30 days**. Count one repository once per window.
Exclude Hardwire itself, sample forks without an integration, automated
reruns and maintainer trials. Record voluntary reports or public links with
consent. Use private notes for confidential teams. Unknown results remain
unknown. Track time to first passing check, false alarms and abandoned
integrations alongside repeat use. The demo collects no telemetry.

## Release decisions

1. Before promoting the pilot, review outstanding dependency advisories,
   verify the intended package, bundle and Pages routes, and disclose open
   accessibility and host checks. Keep the existing tagged distribution until
   the owner verifies a scoped npm identity. Never replace an existing asset.
2. Before calling the format stable, publish the compatibility policy,
   migration examples and mismatch reports. Require a public proposal, tests,
   maintainer review and input from an external implementer for changes to
   normalization, digests or confirmation semantics. Preserve previous vectors.
3. Keep inference claims and execution decisions separate. Follow the
   [roadmap](ROADMAP.md) for 30 to 50 permitted real pages, reviewed outcomes,
   failure reporting and a consenting application partner. No calendar date
   or popularity target authorizes a general executor.

## Draft public post for after the merge

**Hardwire catches changes to agent action contracts in pull requests.**

A developer removes user confirmation from an email preference. The action is
reversible and its inputs still validate. Should the change ship?

Our example team requires consent. Its test fails on that exact change. You
can reproduce it with one small JSON file and one Node test. No account,
model or connected application is required. Your app still owns identity,
authorization and execution.

[Try the example](https://github.com/Automatron-workflows/hardwire/tree/main/examples/ci).
Which action in your project would you check first?

## Draft invitation to a maintainer

I'm testing a way to review changes to agent actions in CI. Would you try
one [example](https://github.com/Automatron-workflows/hardwire/tree/main/examples/ci)
and tell me where the test would fit in your project? A reason you would skip
it is useful too. Please use only synthetic data.

The [launch kit](LAUNCH-KIT.md) contains the separate saved form invitation
and pilot checklist. These drafts have not been sent. Verify links after
merge and get explicit outreach approval before posting or contacting anyone.
