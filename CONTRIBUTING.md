# Development

Hardwire is MIT licensed. These instructions describe development; the same
licence covers contributions unless a file says otherwise.

Use Node 22 or newer (`nvm use` pins 24.16). The MCP transport uses the pinned
official SDK. The shared core is portable JavaScript. Node hashing and network adapters use
Node built ins. The playground needs no bundler or additional dependency.

```sh
npm ci --ignore-scripts
npm run check
```

For daily work, see [the maintainer guide](MAINTAINING.md). Use
`npm run check:quick` while editing to run the local checks without rebuilding
distribution packages. `npm run dev` starts the local demo. The full check below
is still required before merging.

This runs unit/CLI tests, real loopback HTTP integration tests, panel validation
and the three action experiment, offline API walkthrough, runnable consumer, MCP transport and package checks. The
package check builds a tarball, installs it with a fresh cache in a temporary project, then
checks its ESM exports, CLI binaries, three action experiment, consumer and actual MCP calls through the
installed server entry point; npm executable resolution is checked separately. The official SDK client is a development dependency. CI runs the
same command on Linux with Node 22 and 24 and Windows with Node 24. It also builds the static playground. All checks must pass before merging.
The standalone `npm run corpus`
command intentionally exits 1 on the current baseline; its expected scores and
failure modes are asserted inside the passing test suite.

When sockets are unavailable, `npm run test:unit` is a useful local subset, not
a replacement for integration tests. Never silently skip integration failures.

Keep changes small enough to review. Validate new behavior against the public
contract, add regression coverage for a real defect, and update the spec and
examples together. Do not add dependencies or an execution runtime without a
specific need and a documented boundary. Keep runtime effects out of inference
and validation modules.

For an inference fixture, add a directory with `page.html` and `expected.json`.
Label synthetic examples as synthetic. Real captures require provenance,
permission to include the content, redaction and ground truth from someone who
knows the application's behavior. Include failures rather than selecting only
pages the parser already understands.

Report a reproducible bug with the Node version, command, expected/actual output,
and the smallest sanitized panel/HTML sample. Never paste credentials or private
customer data. See `SECURITY.md` for sensitive reports.

## First exercise

Why should approval of an unchanged €24 invoice fail when the contract
revision changes? Trace this before modifying any validation rules.

1. Run `npm run experiment -- payment --json`. Find the owner requirement,
   rejected attempts, the accepted call and the final invoice state.
2. Follow [one request](docs/EXPERIMENT.md#follow-one-request-through-the-code)
   from the browser review model through `createComparison`. Identify the
   panel digest check, the argument check and the single local state change.
3. In [the comparison tests](test/comparison.test.mjs), find the invoice
   revision test. Change only the revision to a different valid string and
   rerun the focused command below. The altered contract still normalizes.
   The fixture rejects it, records no call and stays unpaid.
4. Extend the exercise in a disposable copy. Try the approved arguments
   against a second changed revision. Verify that neither attempt can pay,
   then show that the original request succeeds exactly once. A digest
   checks consistency. The app must establish identity and authorization.

```sh
node --test test/comparison.test.mjs test/experiment.test.mjs
npm run check:quick
```

In a source ZIP there is no Git history. For a contribution, start a branch
from the reviewed revision in a checkout. Include the failing scenario,
expected state, test result and any verification limits. Leave unrelated
files untouched. See the [module map](MAINTAINING.md#find-the-right-file)
for the next focused check. Run `npm run check` before merge.

## Pick a first contribution

Start with an [open contribution task](https://github.com/Automatron-workflows/hardwire/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22).
Each names the relevant files, acceptance criteria and verification command.
Ask questions in [Discussions](https://github.com/Automatron-workflows/hardwire/discussions).
Follow the [community guidelines](CODE_OF_CONDUCT.md).

## Playground development

Run `npm run demo` and open `http://127.0.0.1:8787/playground/`. Restart the server
after changing an asset, because it reads the allowlisted files at startup.
Watch a full loop, pause midway, resume and replay. Verify keyboard controls,
the collapsed information note and mobile layout. Motion must pause when the
page is hidden or the film is outside the viewport. Reduced motion starts with a
still result and disables transitions. The public film is illustrative: do not
invoke fixture payment or session handlers during autoplay or claim measured
performance. Keep its descriptions available to screen readers.

The separate `comparison.mjs` fixture tests retain schema and contract rejection,
exact approval binding, owner confirmation, cancellation, duplicate calls and
input isolation. They verify those executable examples, not the film's artwork.

`npm run build:playground` writes the deployable site to `output/playground`.
The build contains only an explicit portable module graph and static assets.
See [architecture](docs/ARCHITECTURE.md) for deployment and rollback.

## Experiment acceptance

Open `/playground/experiment.html`. Try all three scenarios, both invalid inputs
and successful requests. Check that sign in and payment require review and an
explicit local approval, edited requests cancel pending approval, and Reset
clears the state and record. Settings should apply without an approval step.
Inspect the actual request and result. Verify keyboard operation, mobile layout,
reduced motion and no browser errors. Never connect these fixture approvals to
real accounts or payment providers.

`npm run test:browser` runs the experiment and film DOM primitives in headless
Google Chrome: tab order and focus outlines, film playback and disclosure,
scene selection, status writes, cancelled review, all three experiment
journeys, inspector focus and Escape, reduced motion, and 640/390/320px overflow.
Set `CHROME_PATH` if Chrome is not in its default location. It is a separate CI
job because it needs a real browser. It does not replace the manual checks or
establish screen-reader behavior.

## Desktop distribution

`npm run build:bundle` stages only the server and locked production dependencies,
then packs them with the local schema checked ZIP builder in `output/bundle`. `npm run test:bundle` extracts
the result and exercises the server without an installation step. These checks
are included in `npm run check`. See [the bundle guide](docs/DESKTOP-BUNDLE.md).
