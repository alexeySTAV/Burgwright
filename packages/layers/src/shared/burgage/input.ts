// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea source: spikes/M2/oracle/b1.ts, ours, after Conzen's burgage cycle; constants measured from OSM exemplars, amendment 37 D4)
//
// Burgage plot layer types (M2 §6.5.9, amendment 37). StreetInput is what any street source (current generator, O2 fragments,
// an authored skeleton) hands over; BurgageResult is what comes back.
import type { Rng } from "@burgwright/core";

export type Ring = [number, number][];
export type Poly = { outer: Ring; holes: Ring[] };
export type StreetClass = "market" | "main" | "street" | "lane" | "path";
export type Phase = "institutive" | "repletive" | "climax" | "recessive";

export interface StreetInput {
  edges: { id: string; cls: StreetClass; path: Ring; since?: number; until?: number; widenedAt?: number }[];
  market: [number, number];
  reserved: { kind: "water" | "market" | "yard" | "green" | "castle" | "wall"; poly?: Poly; line?: Ring; width?: number }[];
  landmarks: { kind: string; footprint: Ring }[];
  era: { from: number; to?: number };
}

export interface BurgageResult {
  plots: { id: string; edgeId: string; rank: 0 | 1 | 2 | 3 | 4; phase: Phase; area: Poly; wide: boolean }[];
  buildings: { id: string; plotId: string; role: "front" | "rear" | "backland"; footprint: Ring }[];
  counts: { edgesFronted: number; edgesUnfronted: number; marketFrontM: number; amalgamated: number; rejectedOnReserved: number };
}

/** Sub-stream factory: `streams(edgeId)` is rooted at `[seed, layer, "burgage"]` by the caller (M1 `streamFor`). */
export type BurgageStreams = (...path: (string | number)[]) => Rng;

/** A fronted stretch of one side of one street edge. `side` 1 = left of travel. */
export interface FrontRun {
  edgeId: string;
  cls: StreetClass;
  rank: 0 | 1 | 2 | 3 | 4;
  side: 1 | -1;
  s0: number;
  s1: number;
}
