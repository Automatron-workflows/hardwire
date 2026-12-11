# Add a panel to an application

No application to integrate yet? Use [the standalone MCP toolkit](MCP.md).
This guide covers the later, separate step of operating an application.

Hardwire's useful boundary is the application's real operations. Start with one
read operation on a site you control. Do not tag every button or infer that an
inferred draft is permission to call a third party.

## Give an agent a catalogue read

With Node 22 or newer, run `npm ci --ignore-scripts` and `npm run demo:catalogue`
in this review checkout. An MCP client starts the catalogue server, discovers
`search_catalogue` and calls it with `{"query":"lamp"}`. The app returns
`{"items":[{"id":"lamp-1","name":"Desk lamp"}]}`. A search with no matches
returns an empty list. An extra request field produces a tool error.

### Use it in another project

The starter and `validateResult` are available in this review build. From this
checkout, run `npm pack --ignore-scripts`. In your project's directory, install
that file and the SDK used by the application server. Substitute the absolute
path to the file that `npm pack` produced.

```sh
npm install --ignore-scripts --save-exact /path/to/hardwire-0.9.0.tgz @modelcontextprotocol/server@2.4.0
node node_modules/hardwire/examples/consumer.mjs
```

For a shared project, install Hardwire from GitHub using the full commit SHA
you reviewed and commit your lockfile. The published v0.9.0 tag predates this
starter. Copy `catalogue-server.mjs`, `consumer.mjs` and `catalogue.mjs` from
`node_modules/hardwire/examples/` into the same directory in your application.
For a client that accepts local stdio servers, use the absolute path to the
copied entry point in its configuration.

```json
{
  "mcpServers": {
    "catalogue": {
      "command": "node",
      "args": ["/absolute/path/to/your/project/catalogue-server.mjs"]
    }
  }
}
```

Ask the client to search the catalogue for a lamp. To repeat the protocol demo
against the copied files from your project root, run these commands.

```sh
npm install --ignore-scripts --save-dev --save-exact @modelcontextprotocol/client@2.4.0
node node_modules/hardwire/scripts/check-catalogue.mjs ./catalogue-server.mjs
```

Replace `searchCatalogue` in `catalogue.mjs` with one read your app owns. The
sample data is public. For private data, check the caller's access inside your
application before reading records. Select only agent visible fields. Review
the origin, input schema and `expects` in `consumer.mjs` with the handler.
`validateParams` checks the request and `validateResult` checks the returned
rows before a result digest is recorded or any rows reach the client. An extra
column in a row rejects the entire result. The demo exposes one fixed read
operation. The separate Hardwire inspection server exposes its five existing tools.

## Publisher setup

1. Copy `examples/example-panel.json` and keep only your real operations.
2. Set the bare origin. Use stable port IDs; describe effects honestly.
3. Specify argument types and required fields. Mark secret strings `writeOnly`.
4. Validate with `node src/cli.mjs validate path/to/hardwire.panel.json`.
5. Serve that file as JSON at `/.well-known/hardwire.json` from the same origin.
6. Probe your origin and review the result. Missing unrelated markers need not
   be added just to inflate a diagnostic score.

For a React app, this can be a static asset in the app's public directory,
e.g. `public/.well-known/hardwire.json` in builds that copy public assets to the
site root. Confirm your host actually serves dot-prefixed paths and does not
replace the response with an SPA HTML fallback. No component wrapper is needed.
Browser code can import the portable validators from `hardwire/browser`.

The format has no transport contract yet. An endpoint does not specify HTTP
method, headers, CSRF handling, body serialization or session requirements.
`auth.loginPort` is a reference to a declared port, not a login implementation.
`expects` describes the response shape checked by `validateResult` in the starter.

## Consumer setup

Start with `npm run consumer` and [the runnable consumer](../examples/consumer.mjs).
It pins a reviewed panel digest, refuses unknown tools or changed panels,
validates arguments, invokes an allowlisted read handler, checks the application's
result and binds its digest into a trace. It handles only fake public catalogue
data and grants no account access. Handler failures propagate to the caller;
production error reporting and refusal/failure traces remain integration work.

A trusted Node consumer can use this explicit sequence:

1. Fetch the panel under your own access and network policy. Validate it.
2. Check its origin and compare its digest with the revision you reviewed.
3. Compile descriptions, retaining the original panel alongside the tools.
4. Resolve the requested tool with `findPort`; validate arguments.
5. Apply your application's authorization, precondition and approval checks.
6. Map that port ID to a known handler. Implement retries and idempotency there.
7. Observe the result, build a trace, and retain the exact panel for verification.

The repository implements steps 2–4's format helpers and step 7's record helper.
The consumer example demonstrates a single fixed handler for step 6. It does not
implement a generic runtime for steps 1, 5 or 6. Do not implement a
consumer as “fetch whatever endpoint the untrusted panel says.” Absolute HTTPS
endpoints can be cross-origin; a real consumer needs an explicit destination
allowlist and must never forward credentials automatically.

A reviewed `read` handler is a useful first experiment. A login + reversible
write + read-back demonstration remains a separate roadmap gate. Human approval
must bind to the port, arguments and reviewed panel revision; a string saying
`owner` is not an approval token.

## Relationship to existing standards

Checked against primary sources on 2026-11-12:

| System | Relationship |
| --- | --- |
| [MCP tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) | The core compiles tool descriptions. The standalone toolkit implements stdio initialization and calls through the official SDK for five fixed inspection tools; it never executes submitted panel ports. |
| [MCP annotation guidance](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/) | Annotations are untrusted hints unless backed by a trusted publisher and enforcement. They do not prove safety. |
| [WebMCP draft](https://webmachinelearning.github.io/webmcp/) | Browser-side JavaScript tool registration. The 2026-11-11 draft uses `document.modelContext`; older proposals used `navigator.modelContext`. No adapter is implemented here. |
| OpenAPI | Existing HTTP interface descriptions. Hardwire does not convert OpenAPI documents; the probe only checks a conventional discovery path. |

The WebMCP document explicitly identifies itself as a Community Group draft,
not a W3C Standard or a standards-track specification. Hardwire is an independent
experiment, not a competing web standard or an official extension of any of the
above. Its own discovery file and metadata vocabulary may change.

See [distribution and first deployment](DISTRIBUTION.md) for the concrete path
from this example to a client-connected pilot and an installable release.
