// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea source: Conzen's burgage cycle after Koster 2001, docs/research/burgage-cycle-density.md)
//
// Burgage era phases, step 34c (M2 §6.5.9): which phase of the burgage cycle a plot of a given demand rank is in at era.to.
import { BURGAGE_DR, BURGAGE_Y1, BURGAGE_Y2, BURGAGE_Y3 } from "../../tuning.ts";
import type { Phase, StreetInput } from "./input.ts";

/** era.to, or 1800 when absent (FR-39). */
export const eraTo = (input: StreetInput): number => input.era.to ?? 1800;

/** Phase at `year` for demand rank 0..4: high-demand plots reach repletive and climax (4 - rank) * ΔR earlier. */
export function phaseOf(year: number, rank: number): Phase {
  const early = (4 - rank) * BURGAGE_DR;
  if (year >= BURGAGE_Y3) return "recessive";
  if (year >= BURGAGE_Y2 - early) return "climax";
  if (year >= BURGAGE_Y1 - early) return "repletive";
  return "institutive";
}

/** Edges that exist at era.to (R-ERA): since <= era.to < until; absent since = era.from, absent until = infinity. Returns `input` itself when nothing is dropped. */
export function liveInput(input: StreetInput): StreetInput {
  const y = eraTo(input);
  const keep = input.edges.filter((e) => (e.since ?? input.era.from) <= y && y < (e.until ?? Infinity));
  return keep.length === input.edges.length ? input : { ...input, edges: keep };
}

/** Phase of a plot on an edge founded at `since`: the plot's date is max(its date by rank, since), so its phase never precedes its street.
 * The phase clock is delayed by how far `since` lies past the rank's own institutive start. Without `since` this is phaseOf. */
export function phaseSince(year: number, rank: number, since?: number): Phase {
  const late = since === undefined ? 0 : Math.max(0, since - (BURGAGE_Y1 - (4 - rank) * BURGAGE_DR));
  return phaseOf(year - late, rank);
}
