# Architecture

Hardwire turns application action descriptions into data that an integration can
review and validate. The same core serves the browser playground, Node library,
CLI and local MCP server. The panel and trace formats remain version 1.

## Boundaries

```mermaid
flowchart TD
  A["Browser playground"] --> B["Portable core"]
  C["CLI and Node API"] --> B
  D["MCP toolkit"] --> B
  C --> E["Network and filesystem adapters"]
  D --> F["Node trace and digest helpers"]
  C --> F
```

| Module | Responsibility | Allowed effects |
| --- | --- | --- |
| `panel-schema.mjs` | Normalize contracts, enforce confirmation floors, validate arguments and declared results, summarize declarations | None |
| `infer-html.mjs` | Extract candidate actions from static HTML and create reviewable drafts | None |
| `measurement-brief.mjs`, `measurement.mjs`, `measurement-contracts.mjs` | Check bounded briefs, decide which signals to design, generate schemas and review measurement plans | None |
| `mcp.mjs`, `score.mjs`, `canonical.mjs` | Compile descriptions, compare contracts and encode bounded JSON | None |
| `browser.mjs` | Export portable functions and async panel hashing through Web Crypto | Platform hashing only |
| `panel.mjs`, `trace.mjs` | Preserve the synchronous Node API and build or check trace digests | Node cryptography |
| `probe.mjs`, `infer.mjs`, `corpus.mjs` | Explicit network and filesystem operations | Bounded reads through documented adapters |
| `toolkit.mjs`, `mcp-server.mjs` | Expose five fixed inspection tools through the official MCP SDK | Stdio transport; no supplied action execution |
| `playground/model.mjs`, `worker.mjs` | Inspect bounded input and check arguments using the portable core | Worker messaging only |
| `playground/form.mjs` | Review HTML as text, compare JSON samples and inspect one selected output at a time | Browser memory, DOM and explicit clipboard writes. The demo server and static build package the synthetic shop HTML as a string module. |
| `playground/policy.mjs` | Normalize a copy of the CI example and preview the team consent rule | Reads one bundled JSON asset from the same origin. No form content or execution |
| `playground/measurement.mjs` | Compare receipt and ledger coverage with the portable planner and validator | Reads the synthetic coverage brief from the same origin. Offers JSON and HTML downloads |
| `playground/measurement-report.mjs` | Render a validated reference plan as a standalone HTML review | None |
| `scripts/measurement/review.mjs` | Design or verify a plan against a sanitized brief | Bounded local reads through `src/read-json.mjs`, stdout and optional writes to a new folder |
| `playground/comparison.mjs` | Validate and dispatch fixed session, invoice and preference handlers; bind approval to exact requests | Local fixtures and call records |
| `playground/experiment-model.mjs`, `experiment.mjs` | Review requests, collect explicit local approval and show fixture results | Browser memory and DOM |
| `examples/experiment.mjs` | Exercise all three handlers and assert rejection, result and duplicate behavior | Local fixtures and stdout |
| `examples/form.mjs` | Infer a saved form, check positive and negative samples, compile a description | Bounded local file read and stdout; no endpoint calls |
| `examples/calendar.mjs` | Plan and apply an approved batch with conflict checks and undo | In memory calendar example |
| `examples/consumer.mjs`, `catalogue-sqlite.mjs` | Check an application owned public catalogue against its reviewed schema | Bounded JSON file or SQLite view reads and result hashing |
| `playground/app.mjs` | Render a silent SVG film with pause, replay and visibility controls | Local DOM only |

The Node entry points remain compatible. `hardwire/browser` has no Node imports,
polyfills, package dependencies, filesystem or network adapter. Its
`panelDigestAsync` produces the same SHA256 value as Node's synchronous
`panelDigest`. Both hash the same canonical normalized panel. Platform crypto
provides hashing in both environments.

## Measurement boundary

The [measurement planner](MEASUREMENT.md) is a separate portable library entry
and CLI command. A host agent supplies the reviewed decision, policy and
source descriptions. A normalized panel can identify an action for discovery.
Neither action declarations nor trace status can establish a measured outcome.
The planner checks source coverage and a common request identifier across
each goal before generating its contracts. The validator evaluates each role
against the original brief, checks supplied
contracts and reports validity separately from readiness. The static allowlist
includes the portable modules. The film and fixtures never load them.
Destination examples are inert data. No analytics SDK or new MCP tool is involved.

The repository skill and its extracted ZIP use the same local harness.
The archive includes only the review modules, skill metadata, guides, license
and synthetic reference cases. A supplied plan must pass validation before
the harness writes any review files. The browser and harness render the
same reference design, including advice a lean candidate may omit. The
report escapes submitted prose and uses native disclosures without scripts.

## Playground data flow

The public page is a silent SVG film. Three parallel scenes illustrate Google
sign in, an invoice payment and email settings. A cursor progresses through
interface states while a direct path reaches the same pictured outcome.
`art.mjs` supplies fixed SVG artwork shared by the film and experiment.
`app.mjs` contains the film scenes and a bounded animation clock. It does not
import the executor examples, issue approval objects, authenticate users, call
application handlers or send network requests. The scenes describe an integration
with authorized sessions and approved payments; they do not bypass those duties.

One animation clock coordinates the scenes. CSS transitions handle the small
camera movements, cursor travel, interface changes and direct paths. DOM state
changes occur only at scene boundaries. Pause freezes the clock and animations;
replay starts a fresh loop. Visibility and intersection observers stop work while
the page or film is hidden. Reduced motion starts with a still result and disables
transitions. All art has screen reader descriptions, and controls have accessible
names. The information note stays collapsed until requested. The timing is an
illustration, not a benchmark or latency promise.

`playground/comparison.mjs` remains a separate executable developer example with
three fixed ports: `start-session`, `pay-invoice` and `set-preferences`. It uses the
portable core to pin the contract digest, validate exact arguments and dispatch
only known local fixture handlers. It is not loaded by the public film. The separate `experiment.html` page imports
it through `experiment-model.mjs`, which snapshots reviewed arguments and cancels
pending approval when an input changes or the user cancels. The browser
ignores repeated key presses and extra clicks in a single click sequence on
the primary control. The UI only dispatches after a user
action, exposes actual state and records, and resets into a new fixture. Each
scenario is isolated; the sign in fixture does not authorize the payment fixture.
Visual phases follow model state. Review stops at a lock, errors stop the route,
and a completed route appears only after the handler resolves. There is no
simulated wait to suggest a measured speed improvement. The native dialog keeps
input editing and technical output optional, traps focus and supports Escape.
The Node experiment uses the same handler module and simulates the local approval
step while asserting outcomes and rejection behavior.
Sign in requires a user approval object and payment requires an owner approval
object. These are one use grants scoped to the exact arguments and instance.
Their levels are local assertions, not remote authentication. Concurrent duplicate
calls, changed contracts and aborted requests cannot dispatch. Tests retain
coverage for these boundaries and input isolation.

The form review runs inference in a module worker. Editing the source or origin
terminates pending work and clears the draft. Changing the selected action
clears prior input results. The page checks both samples with the portable
validator. It inserts submitted and generated text through text properties,
never renders the submitted form and has no fixture handler imports.
The selected tool describes one action. The draft contract includes all actions.

The separate calendar example keeps conflict planning, atomic changes and undo.
No example connects to a real account or payment provider. The inspection worker
is also separate from the film. Page delivery uses the hosting provider.

## Serving and distribution

`npm run demo` serves the playground at `/playground/` and keeps the original
fixture origin at `/` for probe and inference experiments. The server serves an
explicit asset allowlist. It does not expose repository files through arbitrary
paths. The package includes the film, experiment and form review. The
`hardwire-experiment` binary runs the three fixtures from an installed package.

The dev server, static build and offline ZIP share the explicit portable asset
list in `examples/demo/assets.mjs`. The ZIP builder reads tracked sources and
the captioned MP4 directly. It uses the development dependency `fflate` and
a fixed archive timestamp. The extracted launcher uses Node builtins and the
same local server on a free loopback port. The video, invoice text and guide
stay outside the server's asset list.

`npm run build:playground` copies portable source modules, static assets, two downloadable starter files and
the license into `output/playground`. There is no bundler or third party script.
The public GitHub Pages workflow runs the full checks before deploying this
artifact from main. GitHub Pages must use GitHub Actions as its publishing source.
The workflow uses pinned actions and grants deployment permissions only to the
deploy job. It needs no persistent publishing token.

Rollback the demo by reverting a change on main and letting the workflow deploy
again. Package releases use immutable version tags and checksummed tarballs;
publish a new version to change a package. Do not replace existing assets.

The desktop build stages the production install separately. The archive
adapter validates the pinned manifest schema and rejects ambiguous paths
before extraction. It handles Hardwire bundles only. The pilot observer
sheet is a standalone local file outside the static site and both demo ZIPs.

The local review builder takes a Git archive of one commit and runs the
checks on its extracted source. It adds the decision brief, presenter notes
and offline captures only to the private guided copy. Neither the public
site nor the independent participant kit receives these files. The integration
ZIP contains a locked consumer project with the reviewed tarball. The review
folder is exposed only after all checks pass. Routine bundle builds write to
`output/bundle`. Only release preparation stages files in `output/release`.

## Verification and remaining scope

Tests cover cross runtime output and digest parity, schema enforcement, malformed
and oversized inputs, inference limits, static packaging, local HTTP serving and
installed package exports. Existing tests also cover the official MCP transport,
trace consistency and known corpus failures. Browser acceptance checks cover
the full animation loop, pause, resume, replay, keyboard controls, information
note and responsive layout. Comparison fixture tests reject changed contracts,
malformed arguments, forged or reused approvals and concurrent duplicate calls.
They verify owner confirmation, cancellation before dispatch and isolation from
caller mutations. Calendar tests retain conflict planning, atomic writes and undo.

This is a complete foundation for describing and experimenting with actions. A
general execution system remains outside the implementation: it would need
application owned handlers, authentication, authorization, real approval checks,
application specific result checks and retry policies. An inferred effect is a guess. A matching
digest establishes consistency, not authenticity or execution. See
[the roadmap](ROADMAP.md) for the evidence required before expanding that scope.
