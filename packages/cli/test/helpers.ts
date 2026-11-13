// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The CLI entry: the bundled one under test:compiled, otherwise the TS source. */
export const CLI_ENTRY = process.env["BURGWRIGHT_CLI_ENTRY"] ?? fileURLToPath(new URL("../src/main.ts", import.meta.url));
const NODE_ARGS = ["--disable-warning=ExperimentalWarning", CLI_ENTRY];

export interface RunResult { status: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }

export function runCli(args: string[], env: Record<string, string> = {}, cwd?: string): RunResult {
  const r = spawnSync(process.execPath, [...NODE_ARGS, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env },
    cwd,
    maxBuffer: 256 * 1024 * 1024,
  });
  return { status: r.status, signal: r.signal, stdout: r.stdout, stderr: r.stderr };
}

export function spawnCli(args: string[], env: Record<string, string> = {}, cwd?: string) {
  return spawn(process.execPath, [...NODE_ARGS, ...args], { env: { ...process.env, ...env }, cwd });
}

export function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "burgwright-cli-"));
}

export function logLines(stderr: string): { level: string; message: string; context: Record<string, unknown> }[] {
  return stderr
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l) as { level: string; message: string; context: Record<string, unknown> });
}
