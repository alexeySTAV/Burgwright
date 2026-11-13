#!/usr/bin/env -S node --disable-warning=ExperimentalWarning
// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Bootstrap only: parse config, wire logger and signals, run the app, map errors to exit codes (§7.7, §9e).
import process from "node:process";
import { parseConfig, USAGE } from "./config.ts";
import { runApp } from "./app.ts";
import { createJsonLogger } from "./logger.ts";
import { removeInFlightTempFiles } from "./fsatomic.ts";
import { defaultRegistries } from "@burgwright/core";
import { PLUGINS } from "./plugins.ts";

/** §9e step 3: how long to wait for the core to return after an abort. [OVERRIDE IF NEEDED] */
const SHUTDOWN_TIMEOUT_MS = 30_000;
const EXIT_SIGNAL = 130;

async function main(): Promise<void> {
  const parsed = parseConfig(process.argv.slice(2));
  if (!parsed.ok) {
    process.stderr.write(`burgwright: ${parsed.message}\n\n${USAGE}`);
    process.exitCode = 2;
    return;
  }
  const config = parsed.config;
  const log = createJsonLogger({ level: config.logLevel, write: (l) => process.stderr.write(l) }).child({
    command: config.command.cmd,
  });

  const controller = new AbortController();
  let signalled: NodeJS.Signals | null = null;
  let finish: (() => void) | null = null;
  const shutdown = (): void => {
    const removed = removeInFlightTempFiles();
    if (removed.length > 0) log.info("Removed partial output", { files: removed });
    log.info("Shutdown complete", { signal: signalled });
    process.exitCode = EXIT_SIGNAL;
    // Flush stderr/stdout before exiting (§9e step 6).
    process.stderr.write("", () => process.exit(EXIT_SIGNAL));
  };
  const onSignal = (sig: NodeJS.Signals): void => {
    if (signalled !== null) {
      // A second signal: stop waiting.
      log.warn("Second signal received, exiting now", { signal: sig });
      shutdown();
      return;
    }
    signalled = sig;
    log.info(`Shutdown signal received: ${sig}`, { signal: sig });
    controller.abort(new Error(`interrupted by ${sig}`));
    const timer = setTimeout(() => {
      log.warn("Shutdown timeout exceeded — generation still running", { timeout_ms: SHUTDOWN_TIMEOUT_MS });
      shutdown();
    }, SHUTDOWN_TIMEOUT_MS);
    timer.unref();
    finish = () => {
      clearTimeout(timer);
      shutdown();
    };
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  let code: number;
  try {
    // Register plugins into the default registries before any command runs (§7.7).
    for (const plugin of PLUGINS) plugin(defaultRegistries);
    code = await runApp(config, {
      stdout: (t) => process.stdout.write(t),
      log,
      signal: controller.signal,
      testDelayMs: parseTestDelay(process.env["BURGWRIGHT_TEST_DELAY_MS"]),
    });
  } catch (e) {
    if (signalled !== null) {
      code = EXIT_SIGNAL;
    } else {
      log.critical("Unexpected error", { error: String(e), stack: (e as Error)?.stack });
      code = 1;
    }
  }
  if (signalled !== null) {
    (finish as (() => void) | null)?.();
    return;
  }
  process.exitCode = code;
}

function parseTestDelay(raw: string | undefined): number {
  if (raw === undefined || raw === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 600_000) : 0;
}

await main();
