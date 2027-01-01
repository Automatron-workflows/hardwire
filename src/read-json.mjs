// Node boundary shared by the CLI and the local measurement review.
import { open } from "node:fs/promises";

export class UsageError extends Error {}

export async function readBoundedJson(path, label) {
  const limit = 512 * 1024;
  const file = await open(path, "r").catch(() => { throw new UsageError(`cannot open ${label}`); });
  try {
    if (!(await file.stat()).isFile()) throw new UsageError(`${label} must be a file`);
    const bytes = Buffer.alloc(limit + 1);
    let total = 0;
    while (total <= limit) {
      const { bytesRead } = await file.read(bytes, total, bytes.length - total, null);
      if (!bytesRead) break;
      total += bytesRead;
    }
    if (total > limit) throw new UsageError(`${label} exceeds 512 KiB`);
    try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, total))); }
    catch { throw new UsageError(`invalid ${label} JSON`); }
  } catch (error) {
    if (error instanceof UsageError) throw error;
    throw new UsageError(`cannot read ${label}`);
  } finally { await file.close(); }
}
