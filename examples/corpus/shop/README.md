# Shop fixture

The saved synthetic page has three forms. The reviewed panel describes four
actions. Search and newsletter match. The checkout form posts an item and a
required numeric quantity to an orders collection with a Buy button. These
signals support one proposed payment called `place-order` with owner
confirmation. Checkout is a form label, not a second operation.

The draft exposes quantity. The hidden item stays private. The reviewed
handler expects a shipping address identifier and an idempotency key.
Neither is visible in the capture. Sign in is also missing. Do not borrow
credentials or a session route from another example.

The score is **70/100**. Search and newsletter each contribute 25 points,
the purchase contributes 20 and the absent sign in contributes zero. There
are no extra ports. The gate remains 80.

```sh
node src/cli.mjs score --expected examples/corpus/shop/expected.json --infer examples/corpus/shop/page.html
```

The command exits 1. This measures a synthetic example only.
