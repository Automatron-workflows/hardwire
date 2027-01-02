# Three actions. One experiment.

**Run the three actions from the demo. Change an input. Watch validation stop an
invalid request before local state changes.**

[Open the experiment](https://automatron-workflows.github.io/hardwire/experiment.html).
After Settings, choose **Review a form** to inspect the inferred version of the
same preference, or **Replay** to return to sign in. [Demo script](DEMO.md).
Choose sign in, invoice payment or settings. Follow the line from the request
to the badge, receipt or email switch. A rejection stops at the cross. The
lock means the request still needs consent. A check appears when the local
handler finishes. Selecting the current scene preserves the result. Use
**Reset** to start it again.

When the film shows one scene, **Try it** opens that scene in the experiment.
**Watch** returns to the same scene. Only the scene name travels between pages.
Inputs, approval and results stay in the local experiment.

The experiment executes fixed local JavaScript handlers through Hardwire's real
validator. No app, account, payment provider, model or API key is needed.

## Run all three in your terminal

Use Node 22 or newer:

```sh
npx --yes --ignore-scripts --package=https://github.com/Automatron-workflows/hardwire/releases/download/v0.9.0/hardwire-0.9.0.tgz hardwire-experiment
```

This installs the exact GitHub release into npm's temporary command cache. The
experiment itself uses no package dependencies. To edit the source instead:

```sh
git clone https://github.com/Automatron-workflows/hardwire.git
cd hardwire
npm run experiment
```

| Scene | Valid request | Local result | Required confirmation |
| --- | --- | --- | --- |
| Sign in | Google provider, sample account `demo` | `signedIn: true` | User |
| Pay an invoice | `demo001`, 2400 cents, EUR | `invoicePaid: true` | Owner |
| Change a setting | `marketingEmails: false` | `marketingEmails: false` | None, declared reversible |

For each scene, the script checks that invalid input changes nothing, runs the
valid request once, reads back the resulting state and rejects a duplicate call.
Sign in and payment also reject missing and forged approvals. The script
simulates the local approval step; it does not collect a human approval.

```sh
npm run experiment -- payment
npm run --silent experiment -- --json
```

JSON output includes the initial state, blocked requests, final state, call
record and compiled MCP tool description. A failing assertion exits 1. Invalid
CLI usage exits 2. A completed experiment exits 0.

## Change an input

```sh
npm run demo
```

Open `http://127.0.0.1:8787/playground/experiment.html`.

1. In **Sign in**, change `demo` to another account and choose **Review sign in**.
   The account stays signed out. Restore `demo`, review the request again and
   explicitly allow the local session.
2. In **Invoice**, choose **Try invalid input** to see a €25.00 request rejected
   against the €24.00 invoice. The sample leaves the original amount ready
   to review. If you enter an invalid amount yourself, choose **Edit inputs**
   to return to the rejected field. Restore €24.00, review again and approve
   the displayed invoice, amount and recipient.
3. In **Settings**, use **Try invalid input** to submit the string `"false"` instead
   of a boolean. The setting stays on. Choose **Turn emails off** to change it.

Open **Inputs & code** to edit the request, then choose **Use these inputs**.
**Code** shows one item at a time. Select the request, MCP tool or full
contract. Expand **Run locally** for terminal instructions. After success,
the inspector opens on **Result**. Expand the state and call record for
details. Escape closes the inspector and restores focus.
[Watch the local invoice simulation](../.github/assets/inspector.mp4).
While reviewing sign in or an invoice, choose **Cancel** or press Escape
outside the inspector to discard the request. The account stays signed out
or the invoice stays unpaid. Run the action again to start a fresh review.
Editing a request also cancels pending approval. Reset starts a new isolated fixture.
After success, **Next example** advances the journey. **Replay** starts again.
Completed actions cannot run a second time in the same fixture.

## Keyboard and accessibility check

On 16 November 2026, a maintainer completed the three scenes in Chrome 157 on
macOS using only the keyboard. No screen reader was used, so
[issue 16](https://github.com/Automatron-workflows/hardwire/issues/16) remains
open for a named screen reader and an outside report.

Reproduce with `npm run demo`, then use Tab, Enter and Escape:

1. Tab reaches the two header links, the three scenario buttons, **Review sign in**,
   **Try invalid input**, **Inputs & code** and **Reset experiment**, each with a
   visible 2px focus outline. A scenario button keeps focus after selection.
2. **Try invalid input** leaves focus on its button and reports the rejection.
   **Review sign in** and **Review invoice** each open a review. Approval
   reports “Signed in” or “Paid locally”. **Next example** advances to the
   next scene. **Turn emails off** applies the reversible choice directly.
3. **Inputs & code** moves focus into the dialog. Tab stays inside it. Escape
   closes it and returns focus to its opener. **Use these inputs** returns
   focus to the primary button.
4. **Reset experiment** keeps focus on the reset button and restores the initial
   state.

The following measurements describe the November layout. The current
primary button adapts to the available width.

- With `prefers-reduced-motion: reduce`, the route and result artwork report a
  `0s` transition and no animation. Normal motion keeps the 0.55s route
  transition.
- At 640 and 390 CSS pixel viewport widths the page has no horizontal overflow,
  the primary action stays 196×48px and the utility buttons stay at least 44px
  high. The 640px check approximates 200% zoom on a 1280px window; it is not a
  browser zoom setting.
- Lighthouse 13.4.1 (Chromium 152, automated) scored accessibility 100. An
  automated audit is not assistive technology evidence.

One DOM issue was found and fixed. Typing in an inspector field rewrote the
`role="status"` feedback region on every keystroke even when its text did not
change: five characters produced five mutations of the same value. The region is
now written only when the message changes, except that action outcomes force a
write so repeating the same error is announced again. The same typing produces
zero mutations; two invalid attempts produce two updates, and approval and
completion still update once each. This is a DOM measurement, not a screen-reader
announcement claim.

`npm run test:browser` replays these primitives in headless Google Chrome: tab
order and focus outlines, scene selection, status writes, cancelled review, all
three action journeys, inspector focus and Escape, reduced motion, and
640/390/320px overflow. Set `CHROME_PATH` if Chrome is not in its default
location. It is a regression check for the DOM wiring, not a screen-reader,
visual-design or comprehension result.

## Follow one request through the code

`playground/comparison.mjs` defines the reviewed three port panel and maps each
port to a fixed handler. It pins the contract digest, validates the arguments,
checks the local approval object, changes state and records the result.
`playground/experiment-model.mjs` manages review and confirmation for the browser.
`examples/experiment.mjs` exercises the same handlers from Node.

```js
import { createComparison, scenarios } from './playground/comparison.mjs';

const app = createComparison('payment');
const params = { ...scenarios.payment.params };

// This intentionally rejects without changing the invoice.
try {
  await app.run({ params });
} catch (error) {
  console.log(error.message);
}

// Local demonstration only. A real integration must verify the approver.
const approval = app.approve({ level: 'owner', params });
await app.run({ params, approval });
console.log(app.snapshot().invoicePaid); // true
console.log(app.log()[0]);
```

Run this snippet as an `.mjs` file in the repository root. For regression checks:

```sh
node --test test/comparison.test.mjs test/experiment.test.mjs
```

## What this establishes

The three examples show how an application can put checked inputs and explicit
approval requirements in front of known handlers. The state changes and
rejections are executed, not animation timers. The landing film remains an
illustration, not a speed measurement.

The browser stores fixture state in memory only. Reloading discards it. Local
approval objects are one use grants tied to an instance and exact arguments.
Their `user` and `owner` levels are assertions inside the example, not verified
identities. The Google provider is a fixed label, not OAuth. Invoice payment
changes a boolean, not a balance. No amount, account or provider can be added to
the fixture by changing the form.

The call record is local diagnostic data bound to a panel digest. It is not a
signed receipt or proof of a real payment. Compiled MCP tool descriptions are
data; the separate toolkit MCP server still exposes inspection tools only.

Before adapting a handler to a real app, supply authentication, authorization,
trusted approval collection, idempotency and independent result verification.
See [integration](INTEGRATION.md) and [the evidence gates](ROADMAP.md).

## Bring the setting into your own code

[Bring one saved form](FORM-EXPERIMENT.md) continues the third scene with HTML
inference, a positive and negative input, and an MCP tool description. The visual
fixture uses a reviewed contract; a form capture starts with an unreviewed draft.
