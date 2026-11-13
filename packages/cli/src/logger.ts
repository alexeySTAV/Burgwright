// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// JSON-lines logger on stderr (§9a). The only place in Burgwright that reads the wall clock.
import type { Logger } from "@burgwright/core";
import type { LogLevel } from "./config.ts";

export type Severity = "DEBUG" | "INFO" | "WARNING" | "ERROR" | "CRITICAL";
const RANK: Record<Severity, number> = { DEBUG: 10, INFO: 20, WARNING: 30, ERROR: 40, CRITICAL: 50 };
const THRESHOLD: Record<LogLevel, number> = { debug: 10, info: 20, warning: 30, error: 40 };

export interface CliLogger extends Logger {
  critical(message: string, context?: object): void;
  /** Returns a logger that adds `fields` to every entry's context. */
  child(fields: object): CliLogger;
}

export interface JsonLoggerOptions {
  level: LogLevel;
  write: (line: string) => void;
  now?: () => Date;
}

export function createJsonLogger(opts: JsonLoggerOptions, base: object = {}): CliLogger {
  const now = opts.now ?? (() => new Date());
  const threshold = THRESHOLD[opts.level];
  const emit = (level: Severity, message: string, context?: object): void => {
    if (RANK[level] < threshold) return;
    let line: string;
    try {
      line = JSON.stringify({ timestamp: now().toISOString(), level, message, context: { ...base, ...context } });
    } catch {
      // ASSUMPTION: an unserializable context (cycle, BigInt) must not crash logging; log without it.
      line = JSON.stringify({ timestamp: now().toISOString(), level, message, context: { ...base, contextError: "unserializable" } });
    }
    opts.write(line + "\n");
  };
  return {
    debug: (m, c) => emit("DEBUG", m, c),
    info: (m, c) => emit("INFO", m, c),
    warn: (m, c) => emit("WARNING", m, c),
    error: (m, c) => emit("ERROR", m, c),
    critical: (m, c) => emit("CRITICAL", m, c),
    child: (fields) => createJsonLogger(opts, { ...base, ...fields }),
  };
}
