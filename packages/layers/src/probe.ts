// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Measurement hooks for the benchmark harness (M3a Perf track, Step P1). A host (bench/bench.ts) may
// install a probe with setLayersProbe; the library then reports phase boundaries and counts of inner
// work to it. Like setLayersClock (robust.ts) nothing here reaches the model: the library never reads
// the clock, and with no probe installed (the default) every hook is a single null test.

/** Receives phase boundaries and counters; durations are measured by the host. */
export interface LayersProbe {
  /** End of a named phase of `layer` (the host times the interval since the previous mark). */
  mark(layer: string, name: string): void;
  /** Adds n to the counter `name`. */
  count(name: string, n: number): void;
}

/** The installed probe, or null (read as a live binding by the hot loops). */
export let PROBE: LayersProbe | null = null;

/** Installs (or with null removes) the probe. */
export function setLayersProbe(p: LayersProbe | null): void {
  PROBE = p;
}

/** Marks the end of a phase of `ctx.layer` (no-op without a probe). */
export function probeMark(ctx: { layer: { id: string } }, name: string): void {
  if (PROBE !== null) PROBE.mark(ctx.layer.id, name);
}

/** Adds n to a counter (no-op without a probe). */
export function probeCount(name: string, n = 1): void {
  if (PROBE !== null) PROBE.count(name, n);
}
