// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

/** Library logger (§9a). The core never reads the clock; timestamps are the host's business. */
export interface Logger {
  debug(message: string, context?: object): void;
  info(message: string, context?: object): void;
  warn(message: string, context?: object): void;
  error(message: string, context?: object): void;
}

const noop = (): void => {};

/** Default logger: discards everything. */
export const noopLogger: Logger = Object.freeze({ debug: noop, info: noop, warn: noop, error: noop });
