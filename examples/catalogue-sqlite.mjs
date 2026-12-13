import { resolve } from 'node:path';
import { DatabaseSync, StatementSync } from 'node:sqlite';

// Only the application selects the file and defines this public view.
export function readPublicView(file, maxBytes) {
  // Older experimental runtimes can ignore the readOnly constructor option.
  if (typeof StatementSync.prototype.iterate !== 'function') throw new Error('sqlite_runtime_unsupported');
  const db = new DatabaseSync(resolve(file), { readOnly: true });
  try {
    // Keep the schema check and all rows in the same committed snapshot.
    db.exec('BEGIN');
    const view = db.prepare(`
      SELECT 1 FROM main.sqlite_schema
      WHERE type = 'view' AND name = 'hardwire_catalogue' COLLATE NOCASE
    `).get();
    if (!view) throw new Error('catalogue_unavailable');
    const { encoding } = db.prepare('PRAGMA main.encoding').get();
    const decoder = new TextDecoder(encoding, { fatal: true, ignoreBOM: true });
    // Also bound the SQLite value before transferring it into JavaScript.
    // UTF16 storage can occupy twice as many bytes as the same UTF8 text.
    const records = db.prepare(`
      SELECT CASE WHEN typeof(record_json) = 'text' AND octet_length(record_json) <= ?
                  THEN CAST(record_json AS BLOB) END AS record
      FROM main.hardwire_catalogue
    `);
    const rows = [];
    let bytes = 2; // JSON array brackets
    for (const { record } of records.iterate(maxBytes * 2)) {
      if (record === null) throw new Error('catalogue_unavailable');
      const json = decoder.decode(record);
      bytes += Buffer.byteLength(json) + (rows.length ? 1 : 0);
      if (bytes > maxBytes) throw new Error('catalogue_unavailable');
      rows.push(JSON.parse(json));
    }
    return rows;
  } finally {
    db.close();
  }
}
