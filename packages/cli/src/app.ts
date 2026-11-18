// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The CLI commands (§7.7). Process state comes in only through `AppDeps`.
import { readFile } from "node:fs/promises";
import {
  checkInvariants, defaultRegistries, generate, listOperations, openSession, parse, serialize, StrategyError,
} from "@burgwright/core";
import type { Json, OpCall, Settlement } from "@burgwright/core";
import type { Command, Config } from "./config.ts";
import { USAGE } from "./config.ts";
import type { CliLogger } from "./logger.ts";
import { writeFileAtomic } from "./fsatomic.ts";

export interface AppDeps {
  stdout: (text: string) => void;
  log: CliLogger;
  signal: AbortSignal;
  /** BURGWRIGHT_TEST_DELAY_MS: an abortable pause inside the output window, for shutdown tests. */
  testDelayMs: number;
  /** Monotonic milliseconds, for durations in logs only. */
  now?: () => number;
}

export const EXIT = { ok: 0, unexpected: 1, usage: 2, domain: 3, signal: 130 } as const;

/** Bad or unreadable input: exit code 2. */
class InputError extends Error {}

/** Upper bound on files the CLI reads. [OVERRIDE IF NEEDED] */
const MAX_INPUT_BYTES = 512 * 1024 * 1024;

/** Runs one command and returns the process exit code. Throws only on unexpected errors. */
export async function runApp(config: Config, deps: AppDeps): Promise<number> {
  const now = deps.now ?? (() => performance.now());
  const t0 = now();
  const cmd = config.command;
  if (cmd.cmd === "help") {
    deps.stdout(USAGE);
    return EXIT.ok;
  }
  deps.log.info("command start", { ...describe(cmd) });
  let code: number;
  try {
    code = await run(cmd, deps);
  } catch (e) {
    if (e instanceof InputError) {
      deps.log.error(e.message, {});
      code = EXIT.usage;
    } else throw e;
  }
  deps.log.info("command end", { exit: code, duration_ms: Math.round(now() - t0) });
  return code;
}

function describe(cmd: Command): Record<string, unknown> {
  const { cmd: _c, ...rest } = cmd as Command & Record<string, unknown>;
  void _c;
  return rest;
}

async function run(cmd: Exclude<Command, { cmd: "help" }>, deps: AppDeps): Promise<number> {
  switch (cmd.cmd) {
    case "generate":
      return cmdGenerate(cmd, deps);
    case "validate":
      return cmdValidate(cmd, deps);
    case "apply":
      return cmdApply(cmd, deps);
    case "ops":
      deps.stdout(JSON.stringify(listOperations()) + "\n");
      return EXIT.ok;
    case "presets":
      deps.stdout(JSON.stringify(presetsListing()) + "\n");
      return EXIT.ok;
  }
}

async function readText(path: string, what: string): Promise<string> {
  let buf: Buffer;
  try {
    buf = await readFile(path);
  } catch (e) {
    throw new InputError(`cannot read ${what} "${path}": ${(e as NodeJS.ErrnoException).code ?? String(e)}`);
  }
  if (buf.byteLength > MAX_INPUT_BYTES) throw new InputError(`${what} "${path}" is larger than ${MAX_INPUT_BYTES} bytes`);
  return buf.toString("utf8");
}

async function readJson(path: string, what: string): Promise<unknown> {
  const text = await readText(path, what);
  try {
    return JSON.parse(text) as unknown;
  } catch (e) {
    throw new InputError(`${what} "${path}" is not valid JSON: ${(e as Error).message}`);
  }
}

async function readModel(path: string, deps: AppDeps): Promise<{ ok: true; model: Settlement } | { ok: false; issues: unknown[] }> {
  const r = parse(await readText(path, "settlement file"));
  if (!r.ok) {
    deps.log.error("invalid settlement file", { file: path, issues: r.issues.length, first: r.issues[0] });
    return { ok: false, issues: r.issues };
  }
  if (r.migratedFrom !== undefined) deps.log.info("settlement migrated", { file: path, from: r.migratedFrom });
  return { ok: true, model: r.model };
}

function counts(m: Settlement): Record<string, number> {
  return { lots: Object.keys(m.lots).length, streetEdges: Object.keys(m.streetEdges).length, landmarks: Object.keys(m.landmarks).length, water: Object.keys(m.water).length, edits: m.edits.length };
}

async function cmdGenerate(cmd: Extract<Command, { cmd: "generate" }>, deps: AppDeps): Promise<number> {
  let params: { [layer: string]: Json } | undefined;
  if (cmd.params !== undefined) {
    const p = await readJson(cmd.params, "params file");
    if (typeof p !== "object" || p === null || Array.isArray(p)) throw new InputError(`params file "${cmd.params}" must hold an object keyed by layer id`);
    params = p as { [layer: string]: Json };
  }
  let era: { [layer: string]: { from: number; to?: number } } | undefined;
  if (cmd.era !== undefined) {
    const e = await readJson(cmd.era, "era file");
    if (typeof e !== "object" || e === null || Array.isArray(e)) throw new InputError(`era file "${cmd.era}" must hold an object keyed by layer id`);
    era = e as { [layer: string]: { from: number; to?: number } };
  }
  let res;
  try {
    res = generate(
      {
        preset: cmd.preset, seed: cmd.seed, ...(params !== undefined ? { params } : {}), ...(era !== undefined ? { era } : {}),
        ...(cmd.name !== undefined ? { name: cmd.name } : {}),
      },
      { logger: deps.log, signal: deps.signal },
    );
  } catch (e) {
    if (e instanceof StrategyError) deps.log.critical("strategy broke its output contract", { strategy: e.strategy, code: e.code, entity: e.entity });
    throw e;
  }
  if (!res.ok) {
    if (deps.signal.aborted) throw deps.signal.reason;
    deps.log.error("generation refused", { refusals: res.refusals });
    return EXIT.domain;
  }
  const text = serialize(res.model);
  deps.log.info("model generated", { preset: cmd.preset, seed: cmd.seed, ...counts(res.model), bytes: Buffer.byteLength(text, "utf8") });
  if (res.violations.length > 0) deps.log.warn("generated model has invariant violations", { violations: res.violations });
  await emit(text, cmd.out, deps);
  return res.violations.length > 0 ? EXIT.domain : EXIT.ok;
}

async function cmdValidate(cmd: Extract<Command, { cmd: "validate" }>, deps: AppDeps): Promise<number> {
  const r = await readModel(cmd.in, deps);
  if (!r.ok) {
    deps.stdout(JSON.stringify({ issues: r.issues, violations: [] }) + "\n");
    return EXIT.domain;
  }
  const violations = checkInvariants(r.model);
  if (violations.length > 0) deps.log.error("invariant violations", { count: violations.length });
  else deps.log.info("valid", { file: cmd.in, ...counts(r.model) });
  deps.stdout(JSON.stringify({ issues: [], violations }) + "\n");
  return violations.length > 0 ? EXIT.domain : EXIT.ok;
}

async function cmdApply(cmd: Extract<Command, { cmd: "apply" }>, deps: AppDeps): Promise<number> {
  const r = await readModel(cmd.in, deps);
  const ops = await readJson(cmd.ops, "ops file");
  if (!Array.isArray(ops)) throw new InputError(`ops file "${cmd.ops}" must hold a JSON array of { op, params }`);
  if (!r.ok) {
    deps.stdout(JSON.stringify({ ok: false, refusals: [], issues: r.issues }) + "\n");
    return EXIT.domain;
  }
  const session = openSession(r.model, { logger: deps.log, signal: deps.signal });
  const proposal = session.propose(ops as OpCall[]);
  deps.stdout(JSON.stringify(proposal) + "\n");
  if (!proposal.ok) {
    if (deps.signal.aborted) throw deps.signal.reason;
    deps.log.error("operation batch refused", { refusals: proposal.refusals.length, first: proposal.refusals[0] });
    return EXIT.domain;
  }
  if (proposal.preexisting.length > 0) deps.log.warn("pre-existing invariant violations", { count: proposal.preexisting.length });
  const lost = proposal.flagged.filter((f) => f.kind === "edit-lost");
  if (lost.length > 0) deps.log.warn("edits lost on replay", { edits: lost });
  if (cmd.dryRun) {
    deps.log.info("dry run: nothing written", { proposal: proposal.id });
    return EXIT.ok;
  }
  const applied = session.apply(proposal);
  if (!applied.ok) {
    deps.log.error("apply refused", { refusals: applied.refusals });
    return EXIT.domain;
  }
  const text = serialize(session.model as Settlement);
  await emit(text, cmd.out, deps);
  return EXIT.ok;
}

function presetsListing(): unknown[] {
  const reg = defaultRegistries;
  return [...reg.presets.keys()].sort().map((id) => {
    const p = reg.presets.get(id)!;
    return {
      id: p.id,
      summary: p.summary,
      frame: p.frame,
      layers: p.layers.map((l) => {
        const s = reg.strategies.get(l.strategy);
        return { id: l.id, kind: l.kind, strategy: l.strategy, params: l.params, strategyParams: s?.params ?? null, ...(l.era ? { era: l.era } : {}) };
      }),
    };
  });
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
