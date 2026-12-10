# Settings fixture

This is a synthetic page authored for the corpus. It was not captured from a
live site, and the expected panel is not evidence about any real preference
endpoint. A person reviewed the panel by hand; inference scored it later.

The fixture mirrors the third scene of the local experiment. The fixed handler
lives in [`playground/comparison.mjs`](../../../playground/comparison.mjs) as
`set-preferences`: a write with no confirmation, explicitly reversible, taking a
required boolean `marketingEmails` at `/preferences`. The page uses a synthetic
origin so the corpus stays separate from the GitHub Pages demo.

## What the form actually sends

A checkbox has an encoding convention, not a boolean field:

- checked: `marketingEmails=on`
- unchecked: no `marketingEmails` entry at all

HTML has no built-in false value. A server recovers `false` either from the
missing key or from a separate hidden input such as
`<input type="hidden" name="marketingEmails" value="false">`. Which convention
applies is server behaviour that the markup does not state.

The fixed handler expects a JSON boolean, `true` or `false`. Converting `"on"`
and omission into that boolean is a handler-side decision. Static inference can
see `type="checkbox"` and produce `{ "type": "boolean" }`, but it cannot see the
conversion rule. That gap is intentional in this fixture, not a parser bug.

## Why the expected panel differs from the draft

The form asks to save one preference. Hardwire proposes an explicit JSON
boolean for that target state. Both true and false pass. An omitted key
fails. This constraint does not establish how the server decodes the form.

The automatic score is **60/100**. Effect, endpoint and parameters match.
The reviewed handler allows no confirmation because it is explicitly
reversible. The draft keeps user confirmation and makes no reversibility
claim. A sentence about changing the setting later cannot verify rollback.

## Reproduce

```sh
node --test test/corpus.test.mjs
node src/cli.mjs score --expected examples/corpus/settings/expected.json --infer examples/corpus/settings/page.html
npm run corpus
```

The corpus command exits 1 because settings and shop still fail at 80.

## Evidence boundary

Synthetic corpus coverage is not a real-site accuracy measurement. This fixture
shows that a familiar checkbox-to-boolean preference form contains at least
three reviewable contract decisions. It does not establish how any production
site encodes, authorises or reverses the same action.
