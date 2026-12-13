# Add a panel to an application

No application to integrate yet? Use [the standalone MCP toolkit](MCP.md).
This guide covers the later, separate step of operating an application.

Hardwire's useful boundary is the application's real operations. Start with one
read operation on a site you control. Do not tag every button or infer that an
inferred draft is permission to call a third party.

## Give an agent a catalogue read

With Node 22 or newer, run `npm ci --ignore-scripts` in the review checkout.
Then run `npm run demo:catalogue -- "lamp"`. The client asks the application
server for matching products and prints
`{"items":[{"id":"lamp-1","name":"Desk lamp"}]}`.

### Start a project with your own data

Download `Hardwire-catalogue-starter.zip` from the artifacts on a passing
**test** workflow, or build it in this checkout with `npm run build:catalogue`.
The local ZIP is written to `output/`. Extract it and open a terminal in the
`Hardwire-catalogue` directory. The project includes its own Hardwire tarball
and a lockfile. The published v0.9.0 release predates these examples.

```sh
npm ci --ignore-scripts
npm run demo -- "Reading chair"
```

Replace `catalogue.json` with public records from your project. For example,
save `[{"id":"book-7","name":"World Atlas"}]` and run `npm run demo -- "atlas"`.
Expect `{"items":[{"id":"book-7","name":"World Atlas"}]}`. A search with no
matches returns `{"items":[]}`. For machine readable stdout, use
`npm run --silent demo -- "atlas"`.

To keep your own column names and types, edit `catalogue.config.json`.
Set `recordSchema` to the public object schema and `searchField` to the
required string field used for matching. A book project can search by
`title` and return a string SKU and boolean availability. MCP discovery
advertises the same schema the app checks before returning rows. Restart
the server after editing the config. [Copy the book example](../scripts/catalogue-starter.md#use-your-own-record-fields).

### Connect an agent

From the extracted project, run `npm run --silent mcp:config`. Copy the
printed entry into a client that supports local stdio servers. It includes
absolute paths so the configuration works from any working directory.

```json
{
  "mcpServers": {
    "catalogue": {
      "command": "node",
      "args": [
        "/absolute/path/to/Hardwire-catalogue/catalogue-server.mjs",
        "/absolute/path/to/Hardwire-catalogue/catalogue.json"
      ]
    }
  }
}
```

Ask the client to search the catalogue for an atlas. Your app chooses the
file at launch. The tool accepts only a query. Each request reads the current
UTF8 JSON array, up to 64 KiB, and checks every row against the contract
before searching. The default schema declares two string fields, `id` and `name`.
A malformed source or extra column produces an error without returning any
rows. Use an atomic replacement when updating a file served by a running app.
You can also query a file directly from the source checkout with
`npm run demo:catalogue -- --data /path/to/public.json "atlas"`.

### Read a live SQLite view

Run `npm run demo:sqlite` with Node 24 in the checkout or the extracted starter.
The MCP client searches a temporary bookstore database for an atlas and returns
the published book. The view omits the draft book and the editorial notes.

For your own application, define the `hardwire_catalogue` view with one public
record per row as JSON text in `record_json`. Declare those fields in
`catalogue.config.json`. From the extracted starter, run
`node catalogue-client.mjs --sqlite "/path/to/books.sqlite" "atlas"`. Generate
the agent connection with `npm run --silent mcp:config -- --sqlite "/path/to/books.sqlite"`.
The server reads a fresh committed snapshot for each call and checks the entire
public view before returning matches. The view must fit in a 64 KiB JSON array.
[View definition and working example](../scripts/catalogue-starter.md#read-from-sqlite).

If your agent already runs in the same Node application, you can import the
starter's consumer directly. It returns the checked records and a trace bound
to the reviewed contract.

```js
import { callReadTool } from './consumer.mjs';

const { result, trace } = await callReadTool(
  'search_catalogue',
  { query: 'atlas' },
  { sqliteFile: '/path/to/books.sqlite' },
);
```

### Integrate an existing service

Copy the included Hardwire tarball into your project's `vendor` directory.
Keep it alongside the lockfile in version control. Declare the SDK directly
if you use the example MCP server.

```sh
npm install --ignore-scripts --save-exact ./vendor/hardwire-0.10.0.tgz @modelcontextprotocol/server@2.4.0
```

Copy the application modules from the starter. For another database or API, adapt
the registered handler in `consumer.mjs` to call the read your app owns,
and check the caller's access before querying private records. The JSON
example is for records visible to every connected caller. Review the origin,
input schema and `expects` with the handler. `validateParams` checks the
request and `validateResult` checks the data before any rows reach the client.
The separate Hardwire inspection server exposes its five existing tools.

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
