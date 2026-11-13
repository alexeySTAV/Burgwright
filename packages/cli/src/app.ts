// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The CLI commands. Pure with respect to process state: everything comes in through `AppDeps`.
import type { Config } from "./config.ts";
import { USAGE } from "./config.ts";

export interface AppDeps {
  stdout: (text: string) => void;
}

/** Runs one command and returns the process exit code. */
export async function runApp(config: Config, deps: AppDeps): Promise<number> {
  switch (config.command.cmd) {
    case "help":
      deps.stdout(USAGE);
      return 0;
    default:
      throw new Error(`command "${config.command.cmd}" is not implemented yet`);
  }
}
