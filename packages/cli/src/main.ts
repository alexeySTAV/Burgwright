#!/usr/bin/env -S node --disable-warning=ExperimentalWarning
// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Bootstrap only: parse config, run the app, map errors to exit codes.
import process from "node:process";
import { parseConfig, USAGE } from "./config.ts";
import { runApp } from "./app.ts";

async function main(): Promise<number> {
  const parsed = parseConfig(process.argv.slice(2));
  if (!parsed.ok) {
    process.stderr.write(`burgwright: ${parsed.message}\n\n${USAGE}`);
    return 2;
  }
  try {
    return await runApp(parsed.config, { stdout: (t) => process.stdout.write(t) });
  } catch (e) {
    process.stderr.write(`burgwright: unexpected error: ${(e as Error).stack ?? String(e)}\n`);
    return 1;
  }
}

process.exitCode = await main();
