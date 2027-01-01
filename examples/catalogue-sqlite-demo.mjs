// Build a temporary example application database and exercise the real MCP client.
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const dir = await mkdtemp(join(tmpdir(), 'hardwire bookstore '));
try {
  const file = join(dir, 'books.sqlite');
  const db = new DatabaseSync(file);
  try {
    db.exec(await readFile(new URL('./catalogue-demo.sql', import.meta.url), 'utf8'));
  } finally {
    db.close();
  }
  const client = fileURLToPath(new URL('./catalogue-client.mjs', import.meta.url));
  const query = process.argv.slice(2);
  execFileSync(process.execPath, [client, '--sqlite', file, ...(query.length ? query : ['atlas'])], { stdio: 'inherit' });
} finally {
  await rm(dir, { recursive: true, force: true });
}
