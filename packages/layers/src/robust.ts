// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Robustness helpers (M2 §9a, §9b, §9e): deterministic generation attempts, abort checks, and the
// required log events. The library never reads the clock itself (M1 §9a); a host may inject one with
// setLayersClock for duration_ms in logs only — durations never reach the model.
import type { LayerContext, LayerOutput, Logger, StrategyRefusal } from "@burgwright/core";
import { MAX_ATTEMPTS } from "./tuning.ts";
import { probeMark } from "./probe.ts";

/** Thrown inside a strategy when ctx.signal is aborted; runStrategy turns it into an empty output. */
export class Aborted extends Error {
  override readonly name = "Aborted";
}

/** Thrown when a feature cannot be placed after its attempts; runStrategy turns it into a refusal. */
export class FeatureRefused extends Error {
  override readonly name = "FeatureRefused";
  readonly feature: string;
  readonly reason: string;
  constructor(feature: string, reason: string) {
    super(`${feature}: ${reason}`);
    this.feature = feature;
    this.reason = reason;
  }
}

export const isAborted = (signal: AbortSignal | undefined): boolean => signal?.aborted === true;

/** Call between phases and inside every growth/ring loop iteration (§9e). */
export function checkAbort(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) throw new Aborted("aborted");
}

let clock: (() => number) | null = null;

/** Lets a host (the CLI, the gallery script) supply a monotonic clock for duration_ms in logs. */
export function setLayersClock(now: (() => number) | null): void {
  clock = now;
}
export const clockNow = (): number | null => (clock === null ? null : clock());

/** One failed attempt: the reason is logged and the next attempt runs. */
export interface AttemptFailure {
  fail: string;
}
export const fail = (reason: string): AttemptFailure => ({ fail: reason });
const isFailure = (x: unknown): x is AttemptFailure =>
  typeof x === "object" && x !== null && Object.hasOwn(x, "fail") && typeof (x as { fail: unknown }).fail === "string";

/**
 * Runs fn(attempt) for attempt = 0…n−1 until it returns a non-failure (§9b). Each attempt must take
 * its randomness from a stream whose path contains the attempt index, never from a previous attempt's
 * state. Logs a WARNING per failed attempt; after the last one throws FeatureRefused naming the
 * feature and the last reason.
 */
export function withAttempts<T>(feature: string, n: number, fn: (attempt: number) => T | AttemptFailure, log: Logger, signal?: AbortSignal): T {
  let last = "no attempt made";
  for (let attempt = 0; attempt < n; attempt++) {
    checkAbort(signal);
    const r = fn(attempt);
    if (!isFailure(r)) return r;
    last = r.fail;
    log.warn("generation attempt failed", { feature, attempt: `${attempt + 1}/${n}`, reason: r.fail });
  }
  throw new FeatureRefused(feature, `could not be placed after ${n} attempts (last reason: ${last})`);
}

export const attempts = <T>(feature: string, fn: (attempt: number) => T | AttemptFailure, log: Logger, signal?: AbortSignal): T =>
  withAttempts(feature, MAX_ATTEMPTS, fn, log, signal);

/** Entity counts of an output, for the completion log line. */
function counts(out: LayerOutput): Record<string, number> {
  const c: Record<string, number> = {};
  for (const k of Object.keys(out.entities).sort()) c[k] = (out.entities as Record<string, unknown[]>)[k]!.length;
  return c;
}

export interface RunInfo {
  /** Extra fields for the completion line (attempts used, lots_target, lots_actual, …). */
  info: Record<string, unknown>;
}

/**
 * Wraps a strategy body: Aborted → an empty output (generate() then reports `aborted`),
 * FeatureRefused → { refuse }, success → one INFO completion line (§9a).
 */
export function runStrategy(ctx: LayerContext, strategyId: string, body: (run: RunInfo) => LayerOutput): LayerOutput | StrategyRefusal {
  const t0 = clockNow();
  const run: RunInfo = { info: {} };
  try {
    checkAbort(ctx.signal);
    const out = body(run);
    const t1 = clockNow();
    ctx.log.info("strategy complete", {
      strategy: strategyId,
      layer: ctx.layer.id,
      duration_ms: t0 === null || t1 === null ? null : Math.round(t1 - t0),
      entities: counts(out),
      ...run.info,
    });
    return out;
  } catch (e) {
    if (e instanceof Aborted) return { entities: {}, demolish: [] };
    if (e instanceof FeatureRefused) return { refuse: { message: e.message.slice(0, 1000) } };
    throw e;
  }
}

/** DEBUG line for the result of a phase (§9a). */
export function phase(ctx: { log: Logger; layer: { id: string } }, name: string, data: Record<string, unknown> = {}): void {
  ctx.log.debug("phase done", { layer: ctx.layer.id, phase: name, ...data });
  probeMark(ctx, name);
}
