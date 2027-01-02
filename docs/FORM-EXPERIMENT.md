# Bring one form

Start with the email preference from the third demo scene. Generate a candidate
action contract, accept a boolean, reject a string and produce an MCP tool
description. Nothing is executed and no account is required.

## In your browser

Open the [public sample](https://automatron-workflows.github.io/hardwire/form.html), use the [offline pilot](DEMO.md#independent-pilot) or run `npm run dev`
in this branch and open [the local form](http://127.0.0.1:8787/playground/form.html).

1. Choose **Check inputs**. Compare the result under each value. When both
   checks match expectations and there are no warnings, focus moves to
   **Contract and MCP tool**.
2. Open **Contract and MCP tool** to inspect the draft and copy the description.
3. Expand **Saved form**. Replace the HTML with a permitted, sanitized form and enter its site origin.
   Choose **Review form** and select an action if several are found.
4. Edit the suggested JSON samples and check them again. A malformed JSON
   sample needs correction before it can demonstrate a schema rejection.

A successful review collapses the editor. Reopen **Saved form** to change
the markup. Expand the inferred field count to see field types and required
status. Review warnings remain visible.

A simple bracket name such as `address[city]` can suggest `billingCity` when
a plain wrapping label says “Billing city”. The last word must match the
inner key. Only text, email, search, telephone and URL inputs qualify.
Ambiguous labels, duplicate names, collisions and reserved keys are skipped.
The proposed mapping is a review note. Hardwire does not translate the draft
back to a submission or derive a missing destination from the form ID.

If a field name such as `order-id` cannot be represented, the page flags it
for the selected action. A missing destination also prompts you to check the
origin and form action. Passing samples cover only the fields in the draft.
The browser and source CLI also flag named hidden and file inputs, radio
buttons, select choices and explicit numeric limits when detected. These notes
describe what the draft misses. They add no parameters or permissions.

In the review build, a radio group suggests one string and a multiple
selection suggests a list of strings. The parser copies no option values.
Review allowed choices and selection counts separately. Directly disabled
controls are omitted. Inherited fieldset state and script changes still need
review. Repeated names outside a radio group trigger a warning. The first
type is retained unless a password requires redaction. Compare the
[choice simulation](DEMO.md#choice-simulation) with the generated draft.

For example, the invoice fixture includes a hidden invoice ID, a fixed amount
and a currency selector. A number and a string can satisfy the draft while
violating all three requirements of the reviewed action. Check the actual
units, allowed currency, effect and owner approval before using any draft.
The source command includes `reviewNotes` in JSON when it detects limitations.
The published 0.9.0 command predates these notes.

Use only synthetic values. Remove sensitive information from markup, labels,
URLs and inputs before pasting. The page keeps the review in memory. Copying
a draft places it on your system clipboard. **Reset sample** clears the review
and restores the email setting. Allow up to 512 KiB of HTML and 256 KiB per
JSON sample.

## In your terminal

With Node 22 or newer:

```sh
npx --yes --ignore-scripts --package=https://github.com/Automatron-workflows/hardwire/releases/download/v0.9.0/hardwire-0.9.0.tgz hardwire-form
```

Expected output:

```text
Candidate action: preferences
Accepted: {"marketingEmails":false}
Rejected: {"marketingEmails":"false"}
MCP tool: preferences
Review the draft. No endpoint was called and no preference changed.
Use --json to inspect the complete contract and tool description.
```

Add `--json` to inspect the candidate panel, accepted arguments, rejection and
compiled tool. From a source checkout, use `npm run experiment:form`.

## Use your own capture

Save this synthetic form as `preferences.html`, or use a permitted, sanitized
capture of your own form:

```html
<form action="/preferences" method="post">
  <label><input type="checkbox" name="marketingEmails"> Marketing emails</label>
  <button type="submit">Save</button>
</form>
```

From the checkout:

```sh
node examples/form.mjs --html preferences.html --origin https://example.com --valid '{"marketingEmails":false}' --invalid '{"marketingEmails":"false"}' --json
```

Use argument samples that fit your capture. With several inferred actions,
choose one using `--port id`. Unknown flags and incomplete inputs exit 2. Failed
inference, invalid positive samples, or a negative sample that passes exit 1.
A completed experiment exits 0.

The file stays local. The origin labels the contract; it is not visited. Markup
is parsed as text, never rendered or executed. The command reads at most 512 KiB
of HTML and does not call a model or remote service. Package installation needs
network access; running the experiment does not.

## Connect it to the three scenes

The [visual experiment](EXPERIMENT.md) uses reviewed contracts and fixed handlers
for sign in, invoice payment and settings. This form experiment shows the step
before that review. It infers a write with user confirmation from the settings
form. It cannot infer the handler's reversibility, so it does not copy the
confirmation exemption in the reviewed visual example.

Likewise, a sign in form cannot prove identity, and a payment form cannot prove
the recipient, amount policy or approval authority. Review the candidate against
real behavior before connecting application code. Inferred contracts and compiled
tools are descriptions, not authorization or executable integrations.

[Share the result](https://github.com/Automatron-workflows/hardwire/discussions/categories/show-and-tell):
what form you used, whether the positive and negative samples behaved as expected,
and the first confusing step. Share synthetic markup only.
