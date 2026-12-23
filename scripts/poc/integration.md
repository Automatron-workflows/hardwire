# Catch a consent change in your project

This private review uses the Hardwire package inside this folder. Its version
number alone does not identify the build. Keep the included lockfile with it.
Use Node 22 or newer and a network connection for the initial registry install.
You need no application credentials, model or account.

## Review a candidate

Extract the complete ZIP. From the directory containing this file, run

```sh
npm ci --ignore-scripts
npm run sample
npm test
```

The saved form accepts the boolean `false`, rejects the text `"false"` and
suggests an MCP tool called `preferences`. Run `npm run sample -- --json` to
inspect its input schema. The draft cannot tell you whether the change is
reversible. It never submits the form.

## Catch an accidental change

The two passing tests use a separate reviewed action, `set-email`. Its owner
knows the app can reverse a change and still requires user consent.

1. In `contracts/preferences.json`, change only `"confirmation": "user"` to
   `"confirmation": "none"`.
2. Run `npm run validate`. The reversible write still meets the format rules.
3. Run `npm test`. Expect one failure with “Email changes require user confirmation”.
   The boolean input test still passes.
4. Restore `"user"`. Run `npm test` again. Both checks should pass.

If installation fails, check `node --version` and registry access. Keep the
local tarball next to the lockfile. The unscoped npm package is unrelated.

## Try one action of your own

Choose one operation where a weaker approval rule would matter. Ask the owner
to confirm its effect, inputs, reversibility and required approval. In a
throwaway branch of your Node project, copy the two files in `contracts/` and
the bundled tarball. From that project's root run

```sh
npm install --ignore-scripts ./PACKAGE_FILE
node --test contracts/action.test.mjs
```

Replace the example declaration and the independent expectations together.
Try weakening the declaration alone. Require review of changes to the test.
Record the first problem, whether the check was useful and whether you would
keep it on another change. Never share private data or secrets.

Your application must still authenticate the caller, enforce authorization,
obtain real consent and verify the outcome. A passing test checks declarations.
