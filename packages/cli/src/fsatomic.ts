// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Atomic file output (§6.3, §9e): write `<path>.tmp-<pid>`, then rename into place.
// Temp files in flight are tracked so the shutdown path can delete them.
import { rmSync } from "node:fs";
import { rename, rm, writeFile } from "node:fs/promises";
import process from "node:process";

const inFlight = new Set<string>();

export function tmpPathFor(path: string): string {
  return `${path}.tmp-${process.pid}`;
}

export interface AtomicWriteOptions {
  signal?: AbortSignal;
  /** Test hook: awaited after the temp file is written and before the rename. */
  beforeRename?: (signal?: AbortSignal) => Promise<void>;
}

/** Writes `data` to `path` atomically. Throws (and removes the temp file) on failure or abort. */
export async function writeFileAtomic(path: string, data: string, opts: AtomicWriteOptions = {}): Promise<void> {
  const tmp = tmpPathFor(path);
  inFlight.add(tmp);
  try {
    opts.signal?.throwIfAborted();
    await writeFile(tmp, data, { encoding: "utf8", flag: "w", mode: 0o644 });
    if (opts.beforeRename) await opts.beforeRename(opts.signal);
    opts.signal?.throwIfAborted();
    await rename(tmp, path);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  } finally {
    inFlight.delete(tmp);
  }
}

/** Synchronously deletes every temp file still in flight. Used by the shutdown sequence. */
export function removeInFlightTempFiles(): string[] {
  const removed: string[] = [];
  for (const tmp of [...inFlight].sort()) {
    try {
      rmSync(tmp, { force: true });
      removed.push(tmp);
    } catch {
      // best effort: shutdown must still complete
    }
    inFlight.delete(tmp);
  }
  return removed;
}
