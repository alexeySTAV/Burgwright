// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Flag parsing and validation into a typed config. No I/O, no side effects.
import { parseArgs } from "node:util";

export type LogLevel = "debug" | "info" | "warning" | "error";
export const LOG_LEVELS: readonly LogLevel[] = ["debug", "info", "warning", "error"];

export type Command =
  | { cmd: "help" }
  | { cmd: "generate"; preset: string; seed: string; params?: string; era?: string; name?: string; out?: string }
  | { cmd: "validate"; in: string }
  | { cmd: "apply"; in: string; ops: string; out?: string; dryRun: boolean }
  | { cmd: "ops" }
  | { cmd: "presets" };

export interface Config {
  command: Command;
  logLevel: LogLevel;
}

export type ConfigResult = { ok: true; config: Config } | { ok: false; message: string };

export const USAGE = `Usage: burgwright <command> [flags]

Commands:
  generate  --preset <id> --seed <str> [--params <file.json>] [--era <file.json>] [--name <str>] [--out <file>]
            Generate a settlement. Prints the model JSON unless --out is given.
  validate  --in <file>
            Validate a settlement file. Prints { issues, violations }.
  apply     --in <file> --ops <file.json> (--out <file> | --dry-run)
            Propose an operation batch (an OpCall[]) and apply it. Prints the proposal JSON.
  ops       List the registered operations as JSON.
  presets   List the registered presets with layers and strategy parameter specs as JSON.

Global flags:
  --log-level debug|info|warning|error   (default info; logs are JSON lines on stderr)
  --help                                 Show this help.

Exit codes: 0 ok, 1 unexpected error, 2 invalid arguments or unreadable input,
            3 domain failure (refusal, invalid model, violations), 130 interrupted.
`;

const COMMANDS = ["generate", "validate", "apply", "ops", "presets"] as const;

export function parseConfig(argv: readonly string[]): ConfigResult {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        preset: { type: "string" },
        seed: { type: "string" },
        params: { type: "string" },
        era: { type: "string" },
        name: { type: "string" },
        out: { type: "string" },
        in: { type: "string" },
        ops: { type: "string" },
        "dry-run": { type: "boolean" },
        "log-level": { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  const v = parsed.values;
  const levelRaw = v["log-level"] ?? "info";
  if (!(LOG_LEVELS as readonly string[]).includes(levelRaw)) {
    return { ok: false, message: `--log-level must be one of ${LOG_LEVELS.join(", ")}, got "${levelRaw}"` };
  }
  const logLevel = levelRaw as LogLevel;
  if (v.help === true) return { ok: true, config: { command: { cmd: "help" }, logLevel } };
  const [cmd, ...rest] = parsed.positionals;
  if (cmd === undefined) return { ok: false, message: "missing command" };
  if (rest.length > 0) return { ok: false, message: `unexpected argument "${rest[0]}"` };
  if (!(COMMANDS as readonly string[]).includes(cmd)) return { ok: false, message: `unknown command "${cmd}"` };

  const allowed: Record<(typeof COMMANDS)[number], readonly string[]> = {
    generate: ["preset", "seed", "params", "era", "name", "out"],
    validate: ["in"],
    apply: ["in", "ops", "out", "dry-run"],
    ops: [],
    presets: [],
  };
  for (const key of Object.keys(v).sort()) {
    if (key === "log-level" || key === "help") continue;
    if (!allowed[cmd as (typeof COMMANDS)[number]].includes(key)) {
      return { ok: false, message: `flag --${key} is not valid for "${cmd}"` };
    }
  }
  const need = (flag: "preset" | "seed" | "in" | "ops"): string | undefined => {
    const x = v[flag];
    return typeof x === "string" && x.length > 0 ? x : undefined;
  };
  switch (cmd) {
    case "generate": {
      const preset = need("preset");
      const seed = need("seed");
      if (preset === undefined) return { ok: false, message: "generate: --preset is required" };
      if (seed === undefined) return { ok: false, message: "generate: --seed is required" };
      const c: Command = { cmd: "generate", preset, seed };
      if (v.params !== undefined) c.params = v.params;
      if (v.era !== undefined) c.era = v.era;
      if (v.name !== undefined) c.name = v.name;
      if (v.out !== undefined) c.out = v.out;
      return { ok: true, config: { command: c, logLevel } };
    }
    case "validate": {
      const input = need("in");
      if (input === undefined) return { ok: false, message: "validate: --in is required" };
      return { ok: true, config: { command: { cmd: "validate", in: input }, logLevel } };
    }
    case "apply": {
      const input = need("in");
      const ops = need("ops");
      if (input === undefined) return { ok: false, message: "apply: --in is required" };
      if (ops === undefined) return { ok: false, message: "apply: --ops is required" };
      const dryRun = v["dry-run"] === true;
      if (v.out === undefined && !dryRun) return { ok: false, message: "apply: give --out <file> or --dry-run" };
      const c: Command = { cmd: "apply", in: input, ops, dryRun };
      if (v.out !== undefined) c.out = v.out;
      return { ok: true, config: { command: c, logLevel } };
    }
    case "ops":
      return { ok: true, config: { command: { cmd: "ops" }, logLevel } };
    default:
      return { ok: true, config: { command: { cmd: "presets" }, logLevel } };
  }
}
