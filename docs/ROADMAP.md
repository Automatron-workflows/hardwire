# Foundation and next gates

## Next work in order

Use [the maintainer guide](../MAINTAINING.md) for the daily loop. This is the
provisional queue as of 16 November 2026. A reproducible outside user blocker
takes priority. The existing contribution issues are deliberately small enough
for a newcomer; check whether someone has claimed one before starting it.
Start recruiting the first five developers now. New synthetic fixtures are not a
prerequisite for trying the published toolkit.

The settings fixture from [issue 14](https://github.com/Automatron-workflows/hardwire/issues/14)
is implemented in [`examples/corpus/settings/`](../examples/corpus/settings/). It
has a reviewed panel and a deterministic 60/100 score. The provenance note
records which contract fields the checkbox cannot establish. The
[sign-in fixture from issue 12](https://github.com/Automatron-workflows/hardwire/issues/12)
is implemented in [`examples/corpus/signin/`](../examples/corpus/signin/) with a
measured 80/100; inference matches the reviewed effect, approval requirement,
endpoint and fields, but cannot establish that the session can be ended. The
[invoice fixture from issue 13](https://github.com/Automatron-workflows/hardwire/issues/13)
is implemented in [`examples/corpus/invoice/`](../examples/corpus/invoice/) with
a measured 80/100. The form expresses payment intent. Confirm the server
effect, hidden invoice id, amount units and currency enum with the owner.

| Order | Work | Done when |
| --- | --- | --- |
| 1 | Five independent first attempts | Five outside developers try the saved form task. Record completion without help, first confusion and usefulness. Fix the first repeated blocker. The maintainer's own runs do not count. |
| 2 | [Native client, issue 17](https://github.com/Automatron-workflows/hardwire/issues/17), then a second desktop host | Codex CLI 0.145.0 maintainer check recorded on 16 November: five tools discovered and called with synthetic data. An independent outside Codex report and a second desktop host remain open. |
| 3 | [Accessibility, issue 16](https://github.com/Automatron-workflows/hardwire/issues/16) and [public Windows first use, issue 15](https://github.com/Automatron-workflows/hardwire/issues/15) | A maintainer keyboard journey was recorded on 16 November with reduced motion and 640/390px layout checks. A named screen reader, and an independent Windows PowerShell installation, remain open. Automated checks are not that evidence. |
| 4 | Permitted real captures and one application partner | Establish provenance and reviewed behavior for the evidence gates below before building a general execution runtime. |

Adding synthetic cases improves regression coverage. Publish the new sample
count and failure breakdown without presenting it as evidence about real sites.
The historical three-case baseline was blog 100, legacy 60, shop 45; mean 68.3,
1/3 pass. The settings case adds a deliberate 40 and moves the baseline to four
cases, mean 61.3 and 1/4 pass. The sign-in case adds a measured 80 and moves the
baseline to five cases, mean 65.0 and 2/5 pass. The invoice case adds a
deliberate 40 and moves the baseline to six cases, mean 60.8 and 2/6 pass.

## Measurement design pilot

The [measurement planner](MEASUREMENT.md) has its own synthetic reference
cases and release checks. Keep this evidence separate from action inference.
Use the [independent review worksheet](MEASUREMENT-PILOT.md) with an
analyst and application owner to review a sanitized
checkout brief and a product brief before seeing planner output. Compare the
recommended sources, rejected signals, missing decisions and any unsafe
recommendations against their judgments. Record disagreements and correct the
first unsafe ruling before expanding templates. No pilot results are claimed.

## Foundation: implemented through 0.8.1

- Strict panel and schema validation, argument checks and normalized digests.
- MCP tool descriptions with the same closed-object semantics as validation.
- Static inference with evidence, draft validation and secret annotations.
- Per-case and corpus scoring with explicit failure conditions.
- Fixed-path discovery diagnostics with bounded network responses.
- Trace creation, redaction, verification and exact panel binding.
- Offline walkthrough, local HTTP demo, CLI/API guides and automated checks.
- An application-owned read-handler example and automated packed-install checks.
- A standalone offline MCP toolkit with five fixed tools, official SDK transport,
  actual client calls, installed-command tests and generated client configuration.

The library is MIT licensed and ready for controlled experiments. It is not a
production executor; application execution remains gated below.

## Distribution: implemented in 0.9.0

A versioned desktop bundle includes the inspection server and locked runtime
dependencies. It is tested after extraction, alongside the installed tarball.
A separate GitHub Actions workflow publishes its exact digest to the MCP Registry
using repository OIDC. npm publication remains optional and requires a verified
scope. None of these packaging steps satisfies the evidence gates below.

## Gate 1: real inference evidence — open

**Question:** does static inference save useful work on sites that did not
publish a panel?

The review build measures **six synthetic fixtures**. Blog scores 100, invoice 80,
legacy 80, settings 60, shop 70 and signin 80. The mean is **78.3/100** and
**4/6** pass at 80 without a manual policy. The scorer, threshold, captures
and reviewed answers are unchanged. Read structural error is **0% over two
read ports**. There are no extra actions and no unsafe differences on matched
ports. The sample is too small to estimate false positives.

Shop now proposes one payment requiring owner confirmation. It
still lacks the reviewed order inputs and the sign in form is absent.
Even three perfect matches out of four would score only 75. Settings now
requires a boolean target but still needs evidence of reversibility and the
confirmation rule. Do not waive consent based on page text. Collect a
permitted companion capture from the same application. Use the
[saved page comparison](GETTING-STARTED.md#compare-several-pages-from-one-application)
to measure its contribution separately.

The invoice gained 20 points for payment intent. Its fields still differ.
The [simulation](DEMO.md#optional-invoice-comparison) shows what happens when
prices conflict. Next collect permitted examples of quotes, payment previews
and real checkout forms with independently reviewed contracts.

A passing case needs the numeric threshold, matching origins, no inference
error, no invented mutation, and no effect mismatch, weakened confirmation or
invented reversibility. The separate read-error metric is a structural average,
not a task-success rate or safety certification.

Next experiment: capture **30–50 permitted real pages** across multiple independent
apps, including failures and forms of different kinds. Keep a manifest with
origin, capture date, permission/provenance, redactions and human-reviewed
expected operations. Never include real credentials, private user data or
unlicensed page content in a public corpus. Author ground truth from actual app
behavior, not from the inference result.

Proposed gate: under 20% structural error on read ports, no unsafe effect or
approval downgrades in reviewed matches, and a published failure breakdown.
Report sample size and limitations; this gate alone does not authorize execution.
The synthetic baseline must stay separate from a real-site evaluation.

## Gate 2: controlled traversal — open

With a consenting application partner, complete login, read, one reversible write, and
read-back without UI navigation. Every action must have a known handler,
authorization, explicit approval policy, idempotency behavior, a checked result
and a trace bound to the reviewed panel. Inject failures and retry scenarios.

The [catalogue starter](INTEGRATION.md#give-an-agent-a-catalogue-read) connects
an MCP client to one fixed public read handler. It checks the returned rows
against the reviewed schema and records their digest in a trace. The partner
trial still needs authentication, an approved write and read back. The local
HTTP demo proves discovery, inference and a read response.
It deliberately refuses POST. It does not satisfy the traversal gate.
Before adding a generic executor, define method/serialization/credential rules
and bind approval to exact arguments and panel revision. Prefer an explicit
allowlist of local handlers for the first experiment.

## Gate 3: demand — open

First recruit users for the standalone toolkit; no app ownership is required.
Separately, find one consenting application team that wants to publish a panel or
consume one. Measure the integration work and task reliability. Stars and
synthetic examples do not satisfy this gate. The licence is resolved (MIT), so
external implementation contributions are open under it.

## Release decisions still open

Follow [distribution and first deployment](DISTRIBUTION.md) for the ordered pilot,
package and client rollout. The toolkit can connect now; submitted panel operations
remain data until an application integration supplies trusted handlers.

- Decide whether npm distribution is useful and check/reserve an appropriate name.
  The source licence is settled; removing `private: true` is a separate step.
- Design browser/WebMCP integration only against a pinned, reviewed API version.
- Review access permissions, privacy and retention for the actual deployment.
  A file format cannot grant access rights or guarantee compliance by itself.

No browser driver, credential vault, payment executor, registry or hosted service
is required for the current experiment.

## Version policy

The project is pre-1.0. Breaking behavior is documented in `CHANGELOG.md`.
0.4.0 explicitly closes object schemas and normalizes inputs before digesting;
normalized bytes and panel digests therefore change from 0.3.0. Regenerate
experimental fixtures, retain old panels with old traces, and never silently
reinterpret old records.

[Fixed draft vectors](../examples/conformance/README.md) now cover selected
normalization, canonicalization, digest, tool naming and rejection cases.
Both JavaScript entry points share a core. The next milestone is a report
from an independent implementation. Before stable adoption, freeze the
format and canonicalization and use a new format identifier for later
semantic changes. The current `hardwire.panel/1` remains a draft.
