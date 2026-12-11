# Hardwire catalogue starter

Open a terminal in this folder with Node 22 or newer and run

```sh
npm ci --ignore-scripts
npm run demo -- "lamp"
```

The client starts your local MCP server and prints one matching product. To
use your own data, replace the contents of `catalogue.json` with public rows.

```json
[{"id":"book-7","name":"World Atlas"}]
```

Run `npm run demo -- "atlas"`. The search matches part of the name regardless
of case. Each request reads the file again. If another process updates it,
write a complete replacement and rename it into place.

## Use your own record fields

Edit `catalogue.config.json` to describe the fields your application makes
public and the field the agent can search. For example, a book inventory
can publish its SKU, title and availability with this configuration.

```json
{
  "origin": "https://books.example.com",
  "revision": "books/1",
  "summary": "Find public books by title.",
  "searchField": "title",
  "recordSchema": {
    "type": "object",
    "properties": {
      "sku": { "type": "string" },
      "title": { "type": "string" },
      "available": { "type": "boolean" }
    },
    "required": ["sku", "title", "available"]
  }
}
```

Save `[{"sku":"book-7","title":"World Atlas","available":true}]` in
`catalogue.json` and run `npm run demo -- "atlas"`. The agent receives all
three typed fields. `searchField` names a required top level string.
Nested objects must declare their fields, and arrays must declare their
item type. Use readable fields from the supported Hardwire schema subset.
Restart a connected server and refresh its tool list after changing the
configuration. Each CLI demo starts a fresh server.

The data file must be a UTF8 JSON array of at most 64 KiB. Empty arrays are
valid. A missing file, malformed row or undeclared column makes the search
fail before any data is returned. Only publish records visible to every
connected caller.

## Connect your agent

Run `npm run --silent mcp:config` from the extracted project to print a
local stdio entry with the absolute Node, server and data paths. Use it
in your MCP client's configuration, then ask it to search the catalogue
for an atlas. Run the command again if you move the project.

The folder includes the reviewed Hardwire tarball and a dependency lockfile.
Keep both when copying it into another project. Installation downloads the
locked SDK packages. Queries then run locally. For an existing service,
adapt `consumer.mjs` and `catalogue.mjs` together, review the result fields,
and enforce access in your application before reading private data.
