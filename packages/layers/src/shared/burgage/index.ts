// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea source: spikes/M2/oracle/b1.ts, ours; constants measured from OSM exemplars, amendment 37 D4)
//
// Burgage plot layer entry point (M2 §6.5.9). Step 34a: fronted runs and counts; plots and buildings arrive with 34b.
import { frontageRuns } from "./frontage.ts";
import type { BurgageResult, BurgageStreams, StreetInput } from "./input.ts";

export type { BurgageResult, BurgageStreams, FrontRun, Phase, Ring, StreetClass, StreetInput } from "./input.ts";
export { frontageRuns, rankModel } from "./frontage.ts";

export function burgage(input: StreetInput, streams: BurgageStreams): BurgageResult {
  const { runs } = frontageRuns(input, streams);
  const fronted = new Set(runs.map((r) => r.edgeId));
  let market = 0;
  for (const r of runs) if (r.rank === 0) market += r.s1 - r.s0;
  const nFront = input.edges.filter((e) => fronted.has(e.id)).length;
  return { plots: [], buildings: [], counts: { edgesFronted: nFront, edgesUnfronted: input.edges.length - nFront, marketFrontM: market, amalgamated: 0, rejectedOnReserved: 0 } };
}
