# Hardwire

**Agentic actions. Without the clicks.**

An engineer removes user confirmation from an email preference. The input
still validates. Should the change ship?

Hardwire lets a team describe an action, review its declared effects and protect its
approval rules in a pull request. The same contract generates a Model Context
Protocol (MCP) tool description. Your application owns authorization and execution.

**In a first attempt study?** Use only the participant ZIP until you record
your attempt. The guided paths below reveal the answers.

| Your goal | Start here | Done when |
| --- | --- | --- |
| Protect one action in your app | [Integrate one action](#integrate-one-action) | You catch a consent change and restore a passing check. |
| Join the engineering team | [Contribute to Hardwire](#contribute-to-hardwire) | You can explain why a new contract revision blocks an approved invoice. |

[Three minute demo](docs/DEMO.md#presenter-script) · [Prepare a private review](MAINTAINING.md#prepare-a-private-review) · [Published v0.9.0](https://github.com/Automatron-workflows/hardwire/releases/tag/v0.9.0)

## Integrate one action

For a private review, extract **Hardwire-integration.zip**. Use Node 22 or
newer in the extracted folder. The first install needs registry access.
The lockfile points to the exact Hardwire tarball in the ZIP.

```sh
npm ci --ignore-scripts
npm run sample
npm test
```

The saved form accepts `false`, rejects `"false"` and suggests the MCP tool
`preferences`. Run `npm run sample -- --json` to inspect the draft. The two
passing tests use a separate reviewed preference whose owner requires consent.

Change `confirmation` from `user` to `none` in `contracts/preferences.json`.
Run `npm run validate` and then `npm test`. The format permits this reversible
write. The team test fails with “Email changes require user confirmation”.
Restore `user` and rerun `npm test`. Pick one action your team would protect.

Without the review ZIP, [try the public sample](https://automatron-workflows.github.io/hardwire/form.html)
and follow the [two file starter](examples/ci/README.md) for the published version.
Avoid the unrelated unscoped npm package.

## Contribute to Hardwire

Extract **Hardwire-source.zip** or use a checkout of the reviewed commit.
Select Node 24.16.0 with `nvm use` if available. Node 22 or newer works.
Run these commands from the directory containing this README.

```sh
npm ci --ignore-scripts
npm run check:quick
npm run experiment -- payment
npm run dev
```

Open [the invoice](http://127.0.0.1:8787/playground/experiment.html#payment).
Choose **Try invalid input**. Run the original request, cancel, then retry.
Approve the exact €24 request.
Then [trace the approval across a revision change](CONTRIBUTING.md#first-exercise).
Stop the server with Ctrl+C. See the [module map](MAINTAINING.md#find-the-right-file)
and [common setup problems](MAINTAINING.md#common-stops).

## Explore the demo

[![Sign in, invoice and settings in the illustrated demo](docs/assets/demo.gif)](https://automatron-workflows.github.io/hardwire/)

[Watch the captioned walkthrough](.github/assets/developer-pilot.mp4) · [Try the three actions](https://automatron-workflows.github.io/hardwire/experiment.html) · [Build the offline demo](docs/DEMO.md#take-the-demo-offline)

Use the local links below for this review revision. The public v0.9.0 package
predates the checkout and measurement work.

## Try a form in your browser

With `npm run dev` running, [open the local sample](http://127.0.0.1:8787/playground/form.html)
and choose **Check inputs**. See why a checkbox accepts `false` and rejects `"false"`.
Open **Contract and MCP tool** to inspect the draft. Under **Developer resources**,
[simulate a choice field](docs/DEMO.md#choice-simulation) to see how changing
one control changes the accepted input. Expand **Saved form** to try sanitized HTML. Your browser processes the text locally. Nothing is submitted.

For a page with several forms, [compare checkout choices](http://127.0.0.1:8787/playground/invoice.html?sample=shop)
then [inspect the saved shop](http://127.0.0.1:8787/playground/form.html?sample=shop).
Check a quantity, switch to search or newsletter and inspect the complete
draft. Only the order proposes a payment. It requires owner confirmation.

## One form. One command.

With Node 22 or newer, run the bundled email preference from the demo:

```sh
npx --yes --ignore-scripts --package=https://github.com/Automatron-workflows/hardwire/releases/download/v0.9.0/hardwire-0.9.0.tgz hardwire-form
```

```text
Candidate action: preferences
Accepted: {"marketingEmails":false}
Rejected: {"marketingEmails":"false"}
MCP tool: preferences
```

Add `--json` to inspect the contract and generated tool. No app, account or API key
is required. The command parses HTML locally and never calls its endpoint.
[Bring your own saved form](docs/FORM-EXPERIMENT.md).

## See the same idea in three familiar actions

[Open the visual experiment](https://automatron-workflows.github.io/hardwire/experiment.html).
Run an action, try invalid input and inspect the result if you want the details.

| Scene | What you test |
| --- | --- |
| Sign in | A local session requires valid input and explicit consent. |
| Invoice | The exact €24 invoice requires owner approval; altered input is rejected. |
| Settings | A boolean changes a reversible preference; a string is rejected. |

These use the real validator and fixed local JavaScript handlers. Google sign in
is simulated and no money moves. The film illustrates the idea; it is not a speed
benchmark. [Run all three in your terminal](docs/EXPERIMENT.md).

## Decide what to measure

Should a team offer delegated checkout? A Buy button shows intent.
An order ledger can establish completion. The measurement planner in this
review build helps an agent decide which records to reuse, which events to
design and when to ask for evidence or skip collection.

[Compare the two checkout routes](https://automatron-workflows.github.io/hardwire/measurement.html).
The shopper and the agent both pay, but only the shopper opens a receipt.
Choose **Try the order ledger** to find both orders. Open **Inspect plan**
to see which records the store can reuse and why final status still needs
a new event. Choose **Save offline review** to keep the comparison.

Use the [Hardwire measurement skill](.agents/skills/hardwire-measurement/SKILL.md)
to review your own sanitized brief. Try `$hardwire-measurement` with
“Which orders would this receipt miss?” and the
[coverage example](examples/measurement/coverage.json).
The [local harness](docs/MEASUREMENT.md#review-a-brief-offline) also works
without an agent. From the checkout, run these commands with Node 22 or newer.

```sh
node scripts/measurement/review.mjs examples/measurement/product.json --out product-review
node scripts/measurement/review.mjs product-review/brief.json --plan product-review/plan.json
```

Open `product-review/review.html`. Use a new folder for each review.
The [agent playbook](docs/MEASUREMENT-PLAYBOOK.md) covers sign in, invoice
payment, settings, orders and refunds. The [format and examples](docs/MEASUREMENT.md)
include optional GA4 and PostHog mappings. Everything runs locally.
No events are collected or sent.

## Put it in an MCP client

[Download the desktop bundle](https://github.com/Automatron-workflows/hardwire/releases/download/v0.9.0/hardwire-0.9.0.mcpb)
for a host that supports MCPB and Node 22 or newer. It includes the server and its
runtime dependencies. No npm installation is needed to run the extracted bundle.

The server exposes five tools for inference, contract inspection, input checking,
MCP description generation and trace verification. It operates on supplied data.
It cannot browse files, connect accounts or execute the described application actions.

[Desktop installation and verification](docs/DESKTOP-BUNDLE.md)
· [Other MCP clients and a first prompt](docs/MCP.md)

The bundle is tested through real MCP calls after extraction. Native host setup
remains a separate verification task. GitHub packages and bundles are available;
the npm name is not reserved. Do not install the unrelated unscoped npm package.

## Add it to your project

The [0.10.0 review build](docs/releases/v0.10.0.md) includes the catalogue
starter, result checks and the checkout parser. Run `npm run release:prepare`
in this checkout for its local package and desktop bundle.

Install the pinned release from GitHub:

```sh
npm install --ignore-scripts github:Automatron-workflows/hardwire#v0.9.0
```

[Use the library on one known action](docs/ADOPT.md), or use the guide’s MCP
configuration to connect without cloning the repository.

To let an agent read your own data, build the standalone catalogue project with
`npm run build:catalogue` in this review checkout. Extract the ZIP, install its
locked dependencies and describe your public fields in `catalogue.config.json`.
Use a public JSON file or expose records through a SQLite view. Try
`npm run demo:sqlite` with Node 24 to search a bookstore through MCP.
The agent receives World Atlas. The unpublished book and editorial notes stay
in the application database. The starter can print a client entry for either source.
[Use the catalogue starter](docs/INTEGRATION.md#give-an-agent-a-catalogue-read).

### Catch a policy change in CI

[Try the two file starter](examples/ci/README.md). Remove confirmation from a
reversible email change. The panel stays valid, but the application test
rejects the change because this team requires consent.

[Framework launch plan](docs/LAUNCH.md) · [Draft compatibility vectors](examples/conformance/README.md)

## Where it fits

| You already have | Hardwire adds |
| --- | --- |
| An API or OpenAPI description | Explicit declared effects and approval floors to review alongside input types. |
| An MCP server | Contract checks before trusted handlers run. Generated descriptions remain data until you wire them in. |
| A saved HTML form | A candidate contract and testable input schema, ready for review. |
| Browser automation | A way to describe known operations when the application can expose them. No browser driver is included. |

A **panel** describes an application's actions. A **port** is one action with an
input schema, declared effect and confirmation requirement. A **trace** binds a
caller's record to a panel revision. Digests check consistency; they do not prove
identity, execution or approval. [Read the format](docs/SPEC.md).

## Experimental, with explicit limits

Inference cannot establish actual endpoint behavior, reversibility or permission.
In this review build, **four of six synthetic fixtures pass** at 80 without a
policy file. The mean is 78.3. The [shop demo](docs/DEMO.md#checkout-review)
shows how a purchase instruction changes the draft and what happens when
the same form also offers a quote. No extra actions were proposed on the six pages.
Shop still lacks sign in and the full order inputs. Settings still needs
the owner to verify reversibility and confirmation. [Evaluate additional saved pages](docs/GETTING-STARTED.md#compare-several-pages-from-one-application)
when the application spans multiple screens. These results cover
synthetic examples only. No general executor or
WebMCP adapter is included. [Evidence and next gates](docs/ROADMAP.md).

## Bring one form

Run the experiment and [share the first confusing step](https://github.com/Automatron-workflows/hardwire/issues/new?template=experiment.yml).
The [saved-form invitation](https://github.com/Automatron-workflows/hardwire/discussions/28)
has the public v0.9.0 command and the questions to answer. Synthetic forms,
reproducible bugs and verified client setups are useful
[small contributions](https://github.com/Automatron-workflows/hardwire/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22).

[Community welcome](https://github.com/Automatron-workflows/hardwire/discussions/18)
· [Contributing](CONTRIBUTING.md) · [Support](SUPPORT.md)

If Hardwire is useful to you, star the repository to find it again.

## Maintainer resources

[![Tests](https://github.com/Automatron-workflows/hardwire/actions/workflows/test.yml/badge.svg)](https://github.com/Automatron-workflows/hardwire/actions/workflows/test.yml)
[![Browser](https://github.com/Automatron-workflows/hardwire/actions/workflows/browser.yml/badge.svg)](https://github.com/Automatron-workflows/hardwire/actions/workflows/browser.yml)
[MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.Automatron-workflows/hardwire) · [Ask a question](https://github.com/Automatron-workflows/hardwire/discussions/categories/q-a)

[Daily development and maintainer handoff](MAINTAINING.md) includes the next task,
file map, release steps and launch routine. Run `npm run check` before merging.
No AI subscription or API key is needed to build on this repository.

[API](docs/API.md) · [Architecture](docs/ARCHITECTURE.md)
· [Integration](docs/INTEGRATION.md) · [Security](SECURITY.md)
· [Distribution](docs/DISTRIBUTION.md) · [Launch status](docs/LAUNCH-STATUS.md)

MIT licensed. An Automatron project.
