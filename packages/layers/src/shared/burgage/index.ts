// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea source: spikes/M2/oracle/b1.ts, ours; constants measured from OSM exemplars, amendment 37 D4)
//
// Burgage plot layer entry point (M2 §6.5.9). Step 34a runs, step 34b plots and buildings, step 34c era phases (density.ts).
import { liveInput } from "./density.ts";
import { placePlots } from "./plots.ts";
import { frontageRuns } from "./frontage.ts";
import type { BurgageResult, BurgageStreams, StreetInput } from "./input.ts";

export type { BurgageResult, BurgageStreams, FrontRun, Phase, Ring, StreetClass, StreetInput } from "./input.ts";
export { eraTo, liveInput, phaseOf, phaseSince } from "./density.ts";
export { frontageRuns, rankModel } from "./frontage.ts";

export function burgage(input0: StreetInput, streams: BurgageStreams): BurgageResult {
  const input = liveInput(input0);
  const { runs } = frontageRuns(input, streams);
  const pl = placePlots(input, runs, streams);
  const fronted = new Set(runs.map((r) => r.edgeId));
  let market = 0;
  for (const r of runs) if (r.rank === 0) market += r.s1 - r.s0;
  const nFront = input.edges.filter((e) => fronted.has(e.id)).length;
  return { plots: pl.plots, buildings: pl.buildings, counts: { edgesFronted: nFront, edgesUnfronted: input.edges.length - nFront, marketFrontM: market, amalgamated: pl.amalgamated, rejectedOnReserved: pl.rejectedOnReserved } };
}
