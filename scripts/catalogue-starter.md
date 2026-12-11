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

The file must be a UTF8 JSON array of at most 64 KiB. Each row has exactly
two string fields, `id` and `name`. Empty arrays are valid. A missing file,
malformed row or extra column makes the search fail before any data is
returned. Only put records visible to every connected caller in this file.

For an MCP client with local stdio support, configure the command `node` with
two arguments, the absolute path to `catalogue-server.mjs` and the absolute
path to `catalogue.json`. Ask the client to search the catalogue for an atlas.
The tool accepts a search string. Your server selects the data file.

The folder includes the reviewed Hardwire tarball and a dependency lockfile.
Keep both when copying it into another project. Installation downloads the
locked SDK packages. Queries then run locally. For an existing service,
adapt `consumer.mjs` and `catalogue.mjs` together, review the result fields,
and enforce access in your application before reading private data.
