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

## Read from SQLite

Use Node 22.13 or later in the 22 series, or Node 24. Try the bookstore
demo using the included default schema.

```sh
npm run demo:sqlite -- "Atlas"
```

The demo creates a temporary database with two books and runs the same MCP
client your project uses. Only World Atlas is published. The result is
`{"items":[{"id":"book-7","name":"World Atlas"}]}`. The temporary database
is removed when the demo exits. See `catalogue-demo.sql` for the whole example.

To connect an existing database, create a view named `hardwire_catalogue`
in your application's migration. It must return a text column named
`record_json`. Choose rows that every connected caller may see and include
only fields declared in `catalogue.config.json`. This example maps a
`books` table to the default contract.

```sql
CREATE VIEW hardwire_catalogue AS
SELECT json_object('id', sku, 'name', title) AS record_json
FROM books
WHERE published = 1;
```

Run these commands from the extracted project, supplying your database path.

```sh
node catalogue-client.mjs --sqlite "/path/to/books.sqlite" "atlas"
npm run --silent mcp:config -- --sqlite "/path/to/books.sqlite"
```

Each search opens the existing database for reading and checks the public view
in one committed snapshot. It validates every row before matching the search
term. The complete view must fit in a 64 KiB UTF8 JSON array, including commas
and brackets. This limit applies to the view, so larger application tables can
publish a bounded subset. A missing view, invalid row or oversized projection
fails the entire search. The server accepts only the search term from the agent.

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
