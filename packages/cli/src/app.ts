// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The CLI commands. Process state comes in only through `AppDeps`.
import type { Config } from "./config.ts";
import { USAGE } from "./config.ts";
import type { CliLogger } from "./logger.ts";
import { writeFileAtomic } from "./fsatomic.ts";

export interface AppDeps {
  stdout: (text: string) => void;
  log: CliLogger;
  signal: AbortSignal;
  /** BURGWRIGHT_TEST_DELAY_MS: an abortable pause inside the output window, for shutdown tests. */
  testDelayMs: number;
}

/** Runs one command and returns the process exit code. Throws only on unexpected errors. */
export async function runApp(config: Config, deps: AppDeps): Promise<number> {
  const cmd = config.command;
  switch (cmd.cmd) {
    case "help":
      deps.stdout(USAGE);
      return 0;
    case "generate": {
      // STUB (until M1 build step 9): the core has no generate() yet.
      deps.log.warn("generate: placeholder output until M1 build step 9");
      const text = JSON.stringify({ format: "burgwright.settlement", stub: "generate not implemented until build step 9" }) + "\n";
      await emit(text, cmd.out, deps);
      return 0;
    }
    default:
      throw new Error(`command "${cmd.cmd}" is not implemented yet`);
  }
}

/** Writes `text` to `out` atomically, or to stdout; honours the test delay and the abort signal. */
export async function emit(text: string, out: string | undefined, deps: AppDeps): Promise<void> {
  const pause = (signal?: AbortSignal): Promise<void> => abortableDelay(deps.testDelayMs, signal);
  if (out === undefined) {
    await pause(deps.signal);
    deps.signal.throwIfAborted();
    deps.stdout(text);
    return;
  }
  await writeFileAtomic(out, text, { signal: deps.signal, beforeRename: pause });
  deps.log.info("File written", { file: out, bytes: Buffer.byteLength(text, "utf8") });
}

export function abortableDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(t);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
