# Invoice fixture

This is a synthetic page authored for the corpus. It was not captured from a
live site, and the expected panel is not evidence about any real payment
endpoint. A person reviewed the panel by hand; inference scored it later.

The fixture mirrors the payment scene in
[`playground/comparison.mjs`](../../../playground/comparison.mjs): invoice
`demo001`, currency EUR, amount in integer minor units (`2400` for €24.00) and
owner approval. No payment provider is connected and no money moves.

## What the form actually sends

The page is deliberately small, but it still hides several contract decisions:

- `invoiceId` is a hidden input. The browser would submit `demo001`; the static
  parser ignores hidden inputs, so inference does not see it.
- The visible amount is `24.00` in major units. The reviewed contract uses
  integer minor units, `2400`. The conversion is server behaviour, not markup.
- The currency select has one option, `EUR`. Static inference sees a string
  field and does not read the option list as an enum.
- The form is a `POST` to `/api/invoices/demo001/pay`. Nothing in the markup
  proves that the handler charges money, that the amount is fixed, or that the
  owner approved it.

## Why the expected panel differs from the draft

The submit button explicitly says Pay and shows the same price as the
fixed amount and single currency choice. The direct POST ends in `/pay`.
This supports a low confidence payment candidate with owner confirmation.
No policy is needed. Changing only the button price to €25.00 produces a
write that still requires owner confirmation.

The automatic result is **80/100**. Kind, confirmation, endpoint and default
lack of reversibility match. The inputs differ. A numeric amount and text
currency leave the invoice identifier, amount conversion and currency
constraint unresolved. The [example policy](../../policies/invoice.json)
adds no points and supplies no independent evidence.

## Reproduce

```sh
node --test test/corpus.test.mjs
node src/cli.mjs score --expected examples/corpus/invoice/expected.json --infer examples/corpus/invoice/page.html
npm run corpus
npm run corpus -- --payment-policy examples/policies/invoice.json
```

Both corpus runs exit 1 because individual cases still fail. Do not lower the threshold or teach the parser to guess
payment semantics to make it pass.

## Evidence boundary

Synthetic corpus coverage is not a real-site accuracy measurement. This fixture
shows that a familiar invoice form leaves the payment effect, owner approval,
hidden identifiers, minor-unit conversion and currency restriction to review.
It does not establish how any production site charges, authorises or refunds a
payment.
