# Launch status

## Release review, 13 December 2026

[PR 50](https://github.com/Automatron-workflows/hardwire/pull/50) prepares
0.10.0. The published 0.9.0 desktop bundle still proposes a checkout write
for the shop. The candidate proposes one order payment and requires owner
confirmation. Repeated product cards with matching order inputs share
one draft. The [checkout demo](DEMO.md#checkout-review) shows how a second
submit choice makes the intent ambiguous.

In the candidate, adding a hidden `csrf_token` or putting the button
caption in a span now preserves the shop score of 70. Both variants scored
45 and proposed an extra checkout write at `10a8f51`. The invoice with a
wrapped caption recovers from 60 to 80. The settings variants recover
from 40 to 60. These are regression checks derived from the same pages.
They add no independent observations to the benchmark.

The six original synthetic captures still yield four passes, a mean of
78.3 and zero extra mutations. The shop lacks sign in and complete order
inputs. Settings needs an owner decision about reversibility and consent.
Evaluate permitted companion pages with [the separate capture set command](GETTING-STARTED.md#compare-several-pages-from-one-application).

For review, the **test** workflow attaches a package, desktop bundle and
checksums in **Hardwire-review** alongside the standalone catalogue project.
The **browser** workflow attaches both offline kits. Keep the guided demo
separate from the first five independent attempts. Use **Inspect shop** in
the guided comparison to verify the three proposals against the saved page.

All six deployed pages returned HTTP 200 and both starter files matched
main. The three published 0.9.0 checksums passed. The active MCP Registry
entry matched the release metadata and bundle digest. Both dependency audits
reported zero findings. Publication of 0.10.0 and registry verification are
separate steps after review. Independent pilot, Windows, screen reader and
native client reports are still open.

## Release audit, 10 December 2026

[PR 47](https://github.com/Automatron-workflows/hardwire/pull/47) merged on
9 December. The film, experiment, [form](https://automatron-workflows.github.io/hardwire/form.html),
policy, choices and invoice pages all returned HTTP 200. Chrome verified the
live consent failure and recovery. Both downloaded starter files matched the
repository byte for byte. This resolves the earlier public route failures.

The three published v0.9.0 checksums passed. The MCP Registry matched the
version, bundle URL, digest and transport. Full and production dependency
audits reported zero findings. No release asset was replaced.

The follow up review build scores **78.3** across the original six cases.
Four pass without policies. Shop improves from 45 to 70 and settings from 40
to 60. The [checkout comparison](DEMO.md#checkout-review) and new parser are
in this branch. The live checks above cover the earlier deployment.

## Pilot readiness, 7 December 2026

The production and full npm audits both returned zero findings after replacing
the development packaging CLI with the [schema checked build](DESKTOP-BUNDLE.md#reproduce-verification).
The official MCPB 2.1.2 CLI independently unpacked the new archive and
validated its manifest. All five inspection calls passed against that copy.
At the packaging change, the 824 retained files matched the prior build exactly.
The only omission was npm's internal lockfile. Published assets are unchanged.

The [first five sessions](DEMO.md#independent-pilot) have a participant ZIP
and a separate offline observer sheet. These are prepared materials. No
outside completions are recorded. Keep public promotion pending independent
first attempts and follow up on the first repeated blocker. A named screen
reader test, independent Windows setup and native client reports remain open.
The 10 December audit above covers the public routes and starter downloads.

The review build infers radio groups as strings and multiple selections as
lists of strings. It drops directly disabled controls and preserves password
redaction on repeated names. Regression tests cover these cases, including a
redacted trace. The same six synthetic cases now score 70.8 on average,
up from 67.5. Four pass at 80 without a payment policy. The invoice scores
80 because the explicit submit instruction matches the fixed price, currency
and destination. Its input schema is incomplete. Shop still invents a write.
Settings still lacks evidence for the required boolean, confirmation rule
and reversibility. None of the six measures the new choice behavior. Collect permitted
forms and reviewed results before making accuracy claims.

The browser check runs the built demo under the same `/hardwire/` path as
GitHub Pages. It checks both starter downloads against the originals and
rejects a sample that already lacks consent. The Pages workflow now runs
this check before it uploads the site. The live check is recorded above.

## Release audit, 5 December 2026

The review branch is ready for a [private first attempt](DEMO.md#independent-pilot).
No independent results have been recorded here. The public film and experiment
returned HTTP 200. The form and policy routes returned 404. Use the pilot ZIP
until deployment, then verify both public routes and the two starter downloads.
The published v0.9.0 package, bundle and server metadata passed all three
release checksum checks. Separately, the MCP Registry returned version 0.9.0
with the same bundle URL, SHA256 and stdio transport as the release metadata.
This branch changes no published asset.

A clean install with Node 24.16.0 reported eight affected packages. Updating
the locked development copies of cross-spawn to 7.1.2 and node-forge to 1.4.4
cleared the critical finding and one low finding. The production audit
(`npm audit --omit=dev`) found zero. The full audit at that point reported three high
and three low findings under the MCPB 2.1.2 development CLI, including its
nested Zod 3 and the editor chain through tmp. These counts include dependent
packages. The desktop build stages production dependencies separately.

The 7 December build change above supersedes these development findings.

## Developer pilot review, 4 December 2026

The [pilot branch](https://github.com/Automatron-workflows/hardwire/pull/47)
connects the three local actions to browser form review. The sample matches
the CLI draft and MCP description. Input checks apply only to the inferred
schema. Review any skipped names or missing destination before using a draft.

The review build also connects a successful form check to a separate
email preference contract. The browser previews the consent rule and offers
the original [starter files](../examples/ci/README.md). Chrome verified the
failure, recovery and both downloads against repository bytes. The browser
does not run Node tests. A download alone gives no evidence of adoption.

A maintainer reproduced a double click and held Enter advancing from review
to local approval in one gesture. With the fix, Chrome stayed at review for
both sign in and the invoice. Cancel left the initial state and empty call
record intact. A fresh review still allowed one deliberate approval.
Chrome touch emulation also stopped at review on a double tap at 390 pixels.
This is local fixture evidence. It does not verify a real account or payment.

The next decision depends on five independent attempts. Use the
[pilot instructions](DEMO.md#independent-pilot) and record the first point
of confusion. Screen reader verification, an independent Windows first run
and independent native client reports remain open.

## Earlier launch evidence

Evidence updated 17 November 2026. Dated measurements below retain their original
observation date. Public availability is not evidence of outside
adoption. The first invitation remains: run one action, change one input and share
the first confusing moment.

| Requirement | Evidence | Remaining work |
| --- | --- | --- |
| Three coherent examples | Sign in, invoice and settings share the film's artwork and one action journey | Observe five independent first attempts |
| One command | Versioned GitHub package includes `hardwire-experiment` and `hardwire-form`; fresh installation checked by CI. On 16 November, a clean `npm install github:Automatron-workflows/hardwire#v0.9.0` ran the three-action experiment and inferred a saved HTML form through `hardwire-form`; the no-checkout `npx` MCP configuration was checked with the official SDK client at release | npm shortcut after scope verification |
| Positive and negative input | All three local handlers reject invalid input; saved settings form checks boolean versus string; the six-case synthetic corpus pins the settings checkbox contract at 40/100, the sign-in reversibility gap at 80/100 and the invoice draft at 80/100 | Outside captures and bug reports |
| Keyboard path | Chrome 157 on macOS completed all three scenes by keyboard: selection, invalid input, approval, next example, reset, and the inspector's trap, Escape and focus return. Reduced-motion styles applied, 640 and 390 CSS pixel widths had no horizontal overflow, and Lighthouse 13.4.1 scored accessibility 100 | Named screen reader and outside report (issue 16) |
| Three MCP clients | Official SDK 2.4.0, Inspector 2.0.0 and Codex CLI 0.145.0 exercise the protocol; Codex discovered and called all five tools with synthetic data | Independent outside Codex report and two desktop host workflows remain unverified |
| README first experience | Actual GIF, exact release command, live experiment and adoption guide near the top | Observe comprehension with new visitors |
| Execution boundaries | Local fixtures disclosed; form inference never calls an endpoint | A consenting application integration |
| Community | Discussions enabled, welcome pinned, five scoped issues, templates and guidelines | Replies and reviewed outside contributions |
| Desktop distribution | MCPB includes locked production dependencies; extracted server and exact artifact digest checked | Native host installation feedback |
| MCP Registry | 0.9.0 is active as `io.github.Automatron-workflows/hardwire`; public entry matches the release bundle digest | Observe discovery and independent installations |
| npm | Separate optional distribution route | Authenticated publisher and verified scope |
| Discovery | Repository description, topics, release, Pages site and adoption guide in place. Glama listing is live; entries were submitted to [awesome-mcp-devtools #470](https://github.com/punkpeye/awesome-mcp-devtools/pull/470) and [awesome-mcp-servers #19588](https://github.com/punkpeye/awesome-mcp-servers/pull/19588), both passing their checks. | Directory acceptances and one independent report. A submitted listing is not adoption. |
| Outside evidence | GitHub traffic in the last 14 days: 42 views from 4 unique visitors, 860 clones from 237 unique cloners, 0 referrers. Clones are not users. | An outside person completes a run and reports it |

## Discovery baseline

The 15 November check still found zero stars and zero forks. Main CI and Pages
were passing, and the five open contribution issues had no outside replies. The public
saved-form invitation is
[discussion 28](https://github.com/Automatron-workflows/hardwire/discussions/28);
no independent completion has been recorded yet. The next evidence target is
five independent completions, rather than another packaging milestone. Follow
[the maintainer guide](../MAINTAINING.md) to continue daily work without previous
chat context.

The repository is publicly available, but discovery is not established. On 14
November 2026 it had zero stars and zero forks. GitHub reported 39 views from one
unique visitor, 232 clones from 69 unique cloners and no referrers. Most clones
are consistent with automated checks, not people. These numbers are a baseline,
not adoption evidence.

## Verified behavior

The three action runner checks invalid input, confirmation requirements, state
readback and duplicate rejection. The form runner checks inferred input types,
multiple form selection and failed negative samples. Packaging verifies both
installed binaries, ESM exports and actual MCP calls. Bundle checks validate the
manifest, dependency allowlist, licenses and settings task after extraction.
CI covers Linux on Node 22 and 24 and Windows on Node 24.

The 0.8.0 browser review exercised the three local outcomes, invalid requests, explicit
consent, exact invoice approval and keyboard activation. Desktop and 390px checks
retain one primary action and the same dark composition. Detailed JSON and input
editing remain optional. These checks do not establish complete accessibility or
first time comprehension. The 0.9.0 update preserves the interaction and artwork;
its preview metadata is checked in the built HTML. On 16 November, a maintainer
completed the three-scene journey in Chrome 157 by keyboard, confirmed the
inspector's focus trap and focus return, reduced motion, and no horizontal
overflow at 640 and 390 CSS pixel widths. The check also found and fixed
redundant live-region writes while typing. No screen reader was used. The design
harness collector could not run in the browser's restricted evaluation scope;
direct DOM checks are separate evidence.

VS Code did not become controllable through this session's native app interface.
On 14 November, a Codex 0.145.0 app-server attempt stopped before initialization.
On 16 November, a maintainer-run Codex CLI 0.145.0 check using a temporary MCP
override discovered and called all five tools with synthetic data. This is a
maintainer CLI protocol check, not an independent outside report or a desktop
UI compatibility claim.

## Owner steps for npm

Authenticate npm on the publishing machine and identify the Automatron owned
scope. Do not send a token in an issue or chat. The proposed
`@automatron-workflows/hardwire` identity is not yet verified. Keep `private: true`
and the current GitHub commands until ownership, scoped packaging and a fresh
registry installation have been checked.

The MCPB route can publish to the MCP Registry independently of npm. Registry
availability and stars must not be represented as proof of accuracy, safety or demand.

## Release recovery

The 0.7.1 release completed after the interrupted session resumed. Future
manually triggered release workflows create a draft, download and verify its
assets, test the uploaded package and then publish it in the same workflow.
Failed checks leave the draft unpublished. Existing version assets are never
replaced with a different build.

## 0.9.0 publication evidence

[Release](https://github.com/Automatron-workflows/hardwire/releases/tag/v0.9.0),
[registry publication](https://github.com/Automatron-workflows/hardwire/actions/runs/43634329672)
and [cross platform CI](https://github.com/Automatron-workflows/hardwire/actions/runs/43634230456)
completed successfully on 14 November 2026. The registry reports the version as
active and latest. Its bundle digest matches the public download. Both public
CLI experiments passed, and the downloaded bundle passed extraction and actual
MCP calls. Website preview metadata and its image URL are live.

The Windows check caught a silent saved form CLI failure caused by inconsistent
entry path resolution. Both entry paths now use the same resolver, and the
installed command passes Windows CI.

A direct npx client launch timed out while downloading in this environment.
Its subprocess did not inherit the network proxy settings used by the successful
terminal install. Forwarding the normal proxy settings made the same public npx
configuration pass all five MCP tool checks, including the settings task.
Desktop bundles and installed entry points avoid startup downloads. Native desktop host verification remains open.

## Maintainer continuity

The source checkout now includes `AGENTS.md`, a daily workflow, an ordered queue
and release recovery instructions. `npm run check:quick` runs the local suite;
`npm run check` adds the fresh installation and bundle checks. Both passed on
16 November, including 146 unit tests, five HTTP integration tests and actual
MCP calls. The browser workflow runs the playground tab-order, experiment and
film checks in headless Chrome; the local Chrome 157 check and the Ubuntu job
passed. The settings, sign-in and invoice corpus fixtures add regression tests
and keep the six-case baseline visible. The `npm run dev -- --port 0` entry point
was started and both page routes returned successfully. No screen reader, real
Windows machine or outside user was involved, so those evidence gates remain
open.

Weekly dependency proposals and completion feedback fields are configured. The
published 0.9.0 artifacts remain immutable; maintainer changes live on main and
are listed as unreleased. No promotional messages have been sent by this work.
