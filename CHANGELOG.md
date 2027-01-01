# Changelog

## Unreleased

* Added a portable measurement skill and [offline review](docs/MEASUREMENT.md#review-a-brief-offline).
  Check a supplied plan against the original brief or design one locally.
  The checkout inspector exports the same review.
* Prepare a private review from one local commit with `npm run poc:prepare`.
  Verify the presenter kit, independent task, integration starter and source
  with `npm run poc:verify -- <folder>`. Added separate first tasks for app
  engineers and contributors.
* Routine desktop checks now use `output/bundle` to preserve prepared release
  checksums. Explicit bundle paths and the release layout remain supported.

* Compare checkout coverage from a browser receipt and an order ledger in
  the [local playground](docs/MEASUREMENT.md#try-a-decision). Inspect the
  planner decisions and download the matching brief and plan.
* Added local measurement design and plan validation through `hardwire measure`
  and `hardwire/measurement`. The [playbook](docs/MEASUREMENT-PLAYBOOK.md)
  covers human and delegated goals. Existing panel, trace and MCP formats stay unchanged.
* Measurement plans and rules now use version 2. Version 1 briefs remain
  readable. Review source route coverage and request identifiers before
  [regenerating an early plan](docs/MEASUREMENT.md#migrating-an-early-draft).

## 0.10.0 candidate

* Preserve purchase and preference signals across recognized hidden request tokens and simple caption wrappers. A conflicting accessible label blocks automatic payment classification.
* Inspect the original saved shop from the checkout comparison. Review builds include the checked package and desktop bundle, guided demo, independent pilot and catalogue starter.
* Infer from several saved pages with `--captures`. Each reported action lists its supporting pages. The original six case evaluation still runs independently.
* Associate fields and submit buttons by form ID. Recognize linked purchase instructions, consolidate repeated order cards and flag competing choices for owner review. The checkout demo now includes a quote option.

* Added a SQLite source for the catalogue starter. Projects can expose a bounded public view through the existing search tool. Run `npm run demo:sqlite` to try the bookstore through MCP.

* The catalogue starter reads its public record schema and searchable field from `catalogue.config.json`. Run `npm run --silent mcp:config` in the starter for the local client entry. The default example is revision `demo/2` and describes its search field in the contract. Retain the original panel when checking older traces.

* The catalogue starter reads a configured public JSON file and accepts your own search terms. The test workflow attaches the installable project with its lockfile and checked Hardwire package.

* Added `validateResult` for Node and browsers. The catalogue starter exposes one application owned read over MCP and checks handler data before returning it. Run `npm run demo:catalogue` to try it.

* Flag alternate form submissions, including controls linked from elsewhere on the page. A possible write with an overridden destination or method requires owner review.
* Attach the tested participant ZIP to the browser workflow for developer trials.

* Infer one purchase action for matching order forms and require explicit boolean targets for standalone preference changes. Four of six original cases pass with a mean of 78.3 and zero extra mutations. Review regenerated names, approval requirements and inputs before adopting a draft.
* Added a local checkout comparison and verified the public pilot pages and starter downloads.

* Recognize payment intent from a direct POST with a matching fixed amount, currency and explicit submit price. The invoice scores 80 without a policy. Four of six synthetic cases pass with a mean of 70.8. Financial writes still require owner confirmation when prices conflict.
* Added an invoice simulation that reruns inference when the button price changes.
* Split the local inspector into Inputs, Result and Code. Keep review details visible and keyboard focus inside the dialog.

* Suggest flat names from unambiguous wrapping labels on simple bracket fields. The legacy fixture rises from 60 to 80. This brought the previous mean to 64.2 with three passes. The destination is still unknown.
* Added a profile example, folded field details and a choice inspector that shows one view at a time. Topic labels now reflect the validated request.

* Infer radio groups as strings and multiple selections as lists of strings. Omit explicitly disabled controls, flag ambiguous repeated names and preserve password redaction. Review regenerated drafts before adoption.
* Added a local choice simulation and a private observer view that opens one trial at a time.

* Added a private observer sheet for five trials and made the saved form editor collapsible on phones. The desktop build now validates the official MCPB schema and uses the same ZIP library as the offline demo.

* Added a separate offline first attempt kit and a keyboard accessible inspector that opens on the MCP tool. Updated the locked development copies of cross-spawn and node-forge.

* Added a browser preview of the CI consent check with both starter files available offline. The opening film now shows one selectable scene at a time on phones.

* Added a copyable application policy test and fixed draft compatibility vectors for implementers. Run `npm run conformance` in the source checkout.
* Added `npm run build:demo` for the offline pilot ZIP. Integration checks rebuild it in two time zones and run the extracted demo outside the checkout.
* Added form specific review notes for omitted inputs, unchecked choices and numeric constraints in browser review, CLI output and MCP inference.
* Added explicit cancellation to sign in and invoice review. A double click or held Enter on Run action now stops at review.
* Added local browser review for saved forms, JSON sample checks and copyable draft contracts and MCP descriptions. The Settings demo now leads into form review.

* Expanded the synthetic corpus to six cases: blog 100, legacy 60, shop 45, settings 40, sign-in 80 and invoice 40; mean 60.8/100, 2/6 at the 80 threshold. Each fixture records the contract fields inference cannot establish.
* Recorded a maintainer-run Codex CLI 0.145.0 protocol check with synthetic data; an independent outside report remains open.
* Audited the experiment by keyboard, fixed redundant live-region writes while preserving repeated error announcements, and added `npm run test:browser` with a Chrome CI workflow for playground tab order, focus, experiment journeys, film playback, reduced motion and narrow layouts.
* Inference now ignores inert template and textarea markup. The probe applies RFC 9309 specificity to root allow/disallow rules before capping a robots.txt disallow, ignores a leading UTF-8 BOM, and private-host screening rejects mapped, translated, NAT64, site-local and reserved IPv6 literals.
* Added a daily maintainer guide, a scoped work queue and standalone coding assistant instructions.
* Added `npm run dev` and `npm run check:quick`; full package and bundle verification remains required before merging.
* Configured weekly dependency update proposals and made independent first run completion explicit in the feedback form.
* Preserved the public API, contract formats and released 0.9.0 artifacts.

## 0.9.0

* Added a desktop MCP bundle with locked production dependencies, licenses and an explicit Node runtime requirement.
* Added extraction, manifest, checksum and actual MCP checks, including the settings form task.
* Added registry metadata and a manual GitHub OIDC publication workflow for verified release assets.
* Added Windows CI and corrected the installed server check to use the portable entry point.
* Simplified first use in the README and added social preview metadata using existing artwork.
* Kept execution scope unchanged: five inspection tools and local demonstration handlers.


## 0.8.1: 14 November 2026

Patch for the browser experiment and release workflow.

- Fixes the experiment's scenario tabs: tab state now applies only to the nav
  buttons, so the stage section no longer receives an unsupported `aria-pressed`
  attribute. Verified with an axe-core WCAG A/AA scan, keyboard approval, Escape
  focus return and a 390px layout check.
- Refuses to reuse an existing version tag or GitHub release in the release
  workflow. A re-run now fails before creating another draft.
- Corrects the spec's probe error name to `hardwire_origin_mismatch` and aligns
  the form experiment's documented output.
- No panel, trace or public API changes.

## 0.8.0: 14 November 2026

Adds `hardwire-form`, a saved HTML experiment based on the email preference in
the third demo scene. It generates a reviewable draft, checks a positive and
negative argument sample, and compiles an MCP tool description without executing
anything. Includes a bounded file reader, explicit port selection for multiple
forms, installed package verification and updated MCP onboarding. Adds actual
GIF and MP4 captures of the film. The manual release workflow now publishes
after verifying its uploaded package, removing the interrupted final handoff.


## 0.7.1: 13 November 2026

Fixes the installed experiment's next step. It now links to the live browser
experiment, so a developer using the release command does not need a checkout
to continue. Refreshes the current setup commands to this patch release.

## 0.7.0: 13 November 2026

Unifies the film and experiment artwork. The browser now presents one visual
action at a time, with input editing and technical output in an optional inspector.
Routes reflect actual validation, approval and result state. Adds the installed
`hardwire-experiment` command, a versioned one command setup, GitHub community
guidance and a focused launch plan.

Adds one concrete developer experiment around the film's sign in, invoice and
settings examples. `npm run experiment` checks real validation, fixed local
handlers, approval rejection, state readback and duplicate calls without package
dependencies. A separate browser experiment lets visitors edit inputs, explicitly
approve local actions and inspect requests, MCP descriptions and call records.
The landing film gains a Try it link. Package and static build checks include
the experiment. No real login or payment integration is added.


Replaces the text heavy public demo with a silent animated film under “Agentic
actions. Without the clicks.” Three scenes show Google sign in, payment and
settings through cursor navigation and direct paths. Removes numbered cards,
menu text, code labels, status captions and approval dialogs from the landing
experience. Adds autoplay, camera and cursor transitions, pause, replay, hidden
page suspension, screen reader descriptions and reduced motion support.

The film is illustrative and executes no application actions. Context is available
through an information icon. The validated local comparison and calendar examples
remain in the codebase with their regression tests. Guides explain the distinction
between the film and executable examples. The published 0.6.0 tag and package
remain unchanged.

## 0.6.0: 13 November 2026

Adds a browser demo with one guided journey from a catalogue search to an
inferred action contract and a direct call. Invalid inputs stop before the fixed
fake data handler runs. The new `hardwire/browser` entry point shares the same core as
Node and uses platform Web Crypto for asynchronous digests. Node APIs and format
versions remain unchanged. Adds static builds, GitHub Pages deployment, runtime
parity tests, packaged demo checks and an architecture guide. The local demo
serves the playground at `/playground/` through an explicit asset allowlist.

## Documentation update: 13 November 2026

Clarifies the purpose, mission, vision, audience and value proposition across the
README, setup guides and public release copy. Adds a concrete explanation of why
action descriptions matter and how to experiment without owning an app. Updates
distribution status to reflect the published GitHub prerelease. Runtime behavior,
format versions and the existing release assets are unchanged.

## 0.5.0 — 2026-11-12

Standalone agent access without an owned application.

- Adds `hardwire-mcp`: five fixed offline tools for panel inspection/compilation,
  HTML inference, parameter validation and panel-bound trace verification.
- Uses official MCP server SDK 2.4.0, with a separate official client dependency
  for transport tests. Core format helpers retain their built-in-only imports.
- Adds exact-path client configuration, first-task examples and troubleshooting.
- Tests actual discovery/calls, invalid inputs and installed-command startup.
  The clean-install test caught and fixed symlink-based executable detection.
- Replaces the owned-app prerequisite with a standalone toolkit distribution path.

Existing panel and trace formats are unchanged. Install dependencies with
`npm ci --ignore-scripts` before running the full checks. The toolkit does not
execute submitted ports or fetch websites. MIT licensed as of 13 November 2026;
`private: true` keeps npm publication a separate decision. Requires Node 22 or
newer; CI tests Node 22 and 24.

## 0.4.1 — 2026-11-12

Final use-readiness audit and runnable consumer pattern.

- Trace verification now rejects malformed outcome metadata and unknown record
  fields even if the digest was recomputed. With a panel it also checks argument
  shape and declared redaction. It still does not establish authenticity.
- Explicit invalid inference network options are no longer silently defaulted.
- `npm run consumer` invokes a pinned, allowlisted demo read handler, checks its
  result and records a success trace. It is not a general executor or MCP server.
- `npm run test:package` packs and installs the actual artifact offline, testing
  ESM exports, the installed CLI binary and the included consumer example.
- CI runs these checks on the exact supported Node version, uses current pinned
  actions, disables credential persistence and fixes the Ubuntu image version.
- Distribution guide distinguishes an owned-app pilot, licensed npm release and
  a future tested MCP adapter. Package name/scope availability is unverified.

Valid 0.4.0 panels and trace bytes are unchanged. Malformed traces previously
accepted by the partial verifier now fail. Extra outcome fields supplied to
`buildTrace` are rejected rather than silently discarded. License and npm
publication remain unchanged.

## 0.4.0 — 2026-11-12

Experimental foundation audit and onboarding pass.

### Added

- Offline `npm run walkthrough`, documented local demo and npm scripts.
- CLI `infer --html`, `verify --panel`, and `trace --params-file`.
- Getting-started guide, API reference, integration boundaries, development and
  security reporting instructions.
- Regression tests for contract validation, redaction, inference, scoring,
  network handling and CLI behavior; real HTTP integration checks in CI.

### Fixed

- Unsupported schema keywords are rejected rather than lost during normalization.
- Unknown contract fields, ambiguous origins/endpoints, invalid policy values,
  incompatible enums and prototype-sensitive keys fail validation.
- Closed-object defaults are emitted in MCP schemas, including nested objects.
- Trace ports resolve from their panel; optional verification binds the trace to
  the supplied panel revision. Passwords and write-only array items are redacted.
- Inference no longer treats arbitrary JSON-LD actions as reads. Password fields
  are marked write-only; candidate IDs cannot collide; unsafe endpoints are omitted.
- Scoring rejects origin mismatches and weakened effect/approval declarations.
  A property named `description` is no longer accidentally ignored.
- Invalid ground truth fails corpus validation; invalid captures cannot pass a
  zero threshold. Oversized responses are rejected instead of truncated.
- Private-host screening handles IPv6 literals without rejecting public domains
  merely starting with `fc` or `fd`. Redirect/non-text bodies are cancelled.
- CLI rejects irrelevant/duplicate flags and unexpected positional arguments.
- Documentation no longer claims execution, approval enforcement, authenticated
  receipts, real-site benchmark results or standards compatibility not implemented.

### Compatibility

Normalized panels now emit `additionalProperties: false` explicitly; panel
hashing normalizes its input. **Digests may change from 0.3.0.** Unknown panel,
port and auth fields are rejected. Invalid trace timestamps and malformed
result digests are rejected. Keep original panels/traces when testing older
versions. The draft format is not frozen.

License remains `UNLICENSED` at this point (resolved to MIT in 0.5.0); npm
publication remains disabled. No executor,
MCP transport, React SDK, WebMCP adapter or real-site accuracy claim is added.

## 0.3.0

Corpus aggregation, CLI exit-code checks and separate read-port error metrics.
