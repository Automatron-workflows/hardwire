# Catch an approval change in a pull request

This example uses an email preference. The team wants the user to confirm
every change, even though the app can undo it. Hardwire permits the team to
choose a weaker setting for this reversible write. The test preserves the
team's decision separately from the contract.

## Run the example

From the Hardwire source checkout with Node 22 or newer, run
`node --test examples/ci/action.test.mjs`.

In your own Node project, copy this directory as `contracts`. Install the
pinned GitHub tag and run the test from your project root.

```sh
npm install --ignore-scripts github:Automatron-workflows/hardwire#v0.9.0
node --test contracts/action.test.mjs
```

Avoid the unrelated package published as `hardwire` on npm. The two example
files use the public API from the pinned tag. You do not need a running
server, a model or credentials.

## Show the regression

1. Run the test. Both checks pass.
2. In `preferences.json`, change only `"confirmation": "user"` to
   `"confirmation": "none"`. Leave `reversible` true.
3. From the project root, run `npm exec --offline -- hardwire validate contracts/preferences.json`.
   The document still meets the format rules.
4. Run `node --test contracts/action.test.mjs` again. The process exits 1
   with “Email changes require user confirmation”. The input test still passes.
5. Restore `"user"` and confirm both checks pass.

## Keep it in CI

Commit the files and lockfile. Add the same test command after your existing
dependency installation step. Make the check required in your normal review
process if the application owner agrees. Replace the example with one reviewed
action and adjust the expected origin, effect, approval and arguments together
with that owner. Require review of changes to the expectations themselves.

This test checks declarations and argument shapes. Your application still
authenticates users, authorizes requests, collects consent and calls its own
handler. Test actual behavior separately.
