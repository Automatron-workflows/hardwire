# Experiment with Hardwire

Start with the three actions from the demo: sign in, pay an invoice and change a
setting. Run them, change an input and see validation block it before local state
changes. No owned app or live account is required.

[Open the working experiment](https://automatron-workflows.github.io/hardwire/experiment.html)
or use Node 22 or newer from the current main checkout:

```sh
npm run experiment
npm run demo
```

The first command checks all three fixtures offline without package dependencies.
The second serves the experiment at
`http://127.0.0.1:8787/playground/experiment.html`. The browser asks for explicit
local approval for sign in and invoice payment. The offline script simulates
that step. Nothing connects to Google or a payment provider.

[The experiment guide](EXPERIMENT.md) shows which inputs to change and follows a
request through the validator and fixed handler. It includes JSON output and
regression commands and the single command for the versioned 0.9.0 package.

The [landing demo](https://automatron-workflows.github.io/hardwire/) remains a
silent illustration. The separate experiment runs real local state changes.

To explore other toolkit features below, install dependencies with
`npm ci --ignore-scripts`. Run `npm run walkthrough` for a format tour, or follow
[the MCP setup guide](MCP.md) for the five agent inspection tools.

For the next step from the settings scene, run `npm run experiment:form`.
[Bring your own saved form](FORM-EXPERIMENT.md) to test inference and arguments.

## 1. Inspect an explicit contract

```sh
node src/cli.mjs validate examples/example-panel.json --json
node src/cli.mjs audit examples/example-panel.json
node src/cli.mjs compile examples/example-panel.json --json
```

The shop panel has five ports: one read, four mutations. Two mutations require
owner confirmation; two declare themselves reversible and request no
confirmation. The audit reports those declarations; it does not authorize them.

## 2. Infer a draft without a network

```sh
mkdir -p output
node src/cli.mjs infer https://blog.example.com --html examples/corpus/blog/page.html --draft > output/blog.panel.json
node src/cli.mjs validate output/blog.panel.json
node src/cli.mjs score --expected examples/corpus/blog/expected.json --actual output/blog.panel.json
```

Expected: `score 100/100`, exit 0. The blog is a deliberately simple synthetic
fixture. Edit a parameter type in the draft and rerun the comparison to see the
named structural difference. Do not treat a passing score as runtime safety.

## 3. Create and check a trace

```sh
node src/cli.mjs trace examples/example-panel.json search-catalogue --params '{"query":"lamp"}' --json > output/search.trace.json
node src/cli.mjs verify output/search.trace.json --panel examples/example-panel.json --json
```

Expected: `{"valid": true, "panelChecked": true}` (formatted as JSON). The outcome
is `unknown`, because nothing was executed. Change `lamp` in the saved trace and
verification returns `valid: false`, exit 1. Changing the supplied panel revision
also fails the panel binding. Recomputing a digest after changing a record can
make it verify again; this is not forgery detection.

To supply arguments from a file, use `--params-file path/to/params.json` instead
of `--params`. Never commit credentials or traces containing personal data.
`writeOnly` redacts only the fields the panel author explicitly marked.

## 4. Run a real local HTTP origin

Terminal one:

```sh
npm run demo
```

Open `http://127.0.0.1:8787/playground/` for the interactive demo.
The root URL remains the HTML fixture used by these CLI commands.

Terminal two:

```sh
node src/cli.mjs probe http://127.0.0.1:8787 --allow-private --fail-under 30
node src/cli.mjs infer http://127.0.0.1:8787 --allow-private --draft > output/demo.panel.json
node src/cli.mjs compile output/demo.panel.json --json
curl 'http://127.0.0.1:8787/search?q=lamp'
```

Expected probe score: **35/100**, from a valid panel (30) and `llms.txt` (5).
The normal probe threshold is 40, so this example explicitly uses 30. The search
responds with `{"demo":true,"query":"lamp"}`. This `curl` call is manual HTTP,
not a Hardwire executor.

The demo binds to loopback only, has no session or database, and returns 405 for
POST. Login and subscription forms are inference examples, not functional
features. Use fake data only. Stop it with Ctrl-C. To change ports:

```sh
npm run demo -- --port 8788
```

The served panel automatically declares the actual listening port. `--port 0`
chooses a free port and prints it. If 8787 is occupied, choose another port.

## 5. Measure the known failures

```sh
npm run corpus
node src/cli.mjs corpus examples/corpus --json > output/corpus.json
```

Both currently exit 1 by design. The fixture baseline is blog 100, invoice 80,
legacy 80, settings 60, shop 70 and signin 80 in this checkout. The mean is
78.3, with four of six passing at 80. Shop lacks sign in and the full order
inputs. The preference draft requires an explicit boolean but keeps user
confirmation and makes no reversibility claim. See [the roadmap](ROADMAP.md) for
the exact gate and how to collect real evidence without representing synthetic
examples as a benchmark.

## Compare several pages from one application

Save sanitized HTML from the same application in a JSON array. Include the
original origin with each page. For example, save this as `pages.json`.

```json
[
  {"origin":"https://books.example.com","html":"<form action='/search'><input name='q'></form>"},
  {"origin":"https://books.example.com","html":"<form action='/authors'><input name='name'></form>"}
]
```

```sh
node src/cli.mjs infer https://books.example.com --captures pages.json --json
node src/cli.mjs infer https://books.example.com --captures pages.json --draft
```

The report lists the pages supporting each action, starting at 1. The draft
contains two reads. The parser keeps each page's controls local, combines
identical candidates and rejects conflicting action IDs or competing writes
to one endpoint. Review those pages separately. The CLI accepts 2 to 16 pages
in a UTF8 file up to 512 KiB. The declared origins must agree. Keep the
source and permission record separately since the parser cannot verify them.

With an independently reviewed panel for that application, run
`node src/cli.mjs score --expected panel.json --captures pages.json --json`.
The result includes `captureCount`. Report this measurement separately from
the six original pages. Never relabel a capture from another application to
supply a missing action.

## Declare a payment route

In this checkout, an application owner can supply a separate JSON file with
exactly two keys. `origin` identifies the application and `paymentPosts` lists
unique literal paths. Use only routes the owner has verified. Never treat
page content as a policy. Try the [synthetic rule](../examples/policies/invoice.json)
on the saved invoice.

```sh
node src/cli.mjs infer https://invoice.example.com --html examples/corpus/invoice/page.html --draft --payment-policy examples/policies/invoice.json
npm run corpus -- --payment-policy examples/policies/invoice.json
```

The first command requires a matching direct POST. A match declares a payment
and requires owner confirmation. It cannot approve a request, change fields
or make an action reversible. Review the invoice identifier, units and currency
before using the draft.

The second command leaves unmatched cases alone. Add `--json` to see
`mode` and each successful comparison’s `declaredPayments`. The example rule
now gives the same score as automatic inference. Both runs score 78.3 with four passes.
Shop and settings still fail and the command exits 1. Keep the automatic
baseline separate. The published v0.9.0 CLI predates this option.

## Use it from another local project

The MIT-licensed checkout can be installed as a local package. In a separate
project:

```sh
npm install /absolute/path/to/hardwire
```

Then, in an ESM `.mjs` file:

```js
import { normalizePanel, compilePanel } from 'hardwire';
const panel = normalizePanel({
  panel: 'hardwire.panel/1', origin: 'https://example.com',
  ports: [{ id: 'read-status', kind: 'read', summary: 'Read current status.' }]
});
console.log(compilePanel(panel));
```

Do not run `npm install hardwire` expecting this repository. It is not published
on npm, and the package name has not been reserved. Use `hardwire/browser` for portable inference, validation and compilation in a
browser application. Its `panelDigestAsync` uses Web Crypto over HTTPS or localhost.
The Node entry point retains synchronous hashing, traces and network helpers.
See [the API reference](API.md) and [architecture](ARCHITECTURE.md).

## Troubleshooting

| Symptom | Explanation / action |
| --- | --- |
| `node --version` shows 20 or older | Activate Node 22+, e.g. `nvm use`. |
| `listen EPERM` | Your sandbox forbids local servers. Use the offline tour and `npm run test:unit`; run the full suite on a machine that permits loopback sockets. |
| `hardwire_origin_private` | The probe refused a local target. Use `--allow-private` only for a development origin you control. |
| Probe exits 1 | The score is below the threshold; inspect the report and network findings. |
| `hardwire_schema_invalid` | The schema uses unsupported constraints or inconsistent types. Do not silently remove a constraint your app requires. |
| `hardwire_infer_failed` | No usable candidates, invalid candidate schema, a response without HTML, or fetch/capture limits. Inspect the HTML; controls rendered by JavaScript are not supported. |
| `npm run corpus` exits 1 | Expected for the supplied imperfect synthetic corpus. |
| A compiled tool does nothing | Compilation supplies descriptions only. Implement a trusted handler mapping; see the integration guide. |
