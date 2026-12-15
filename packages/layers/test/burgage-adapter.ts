// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Test-side adapter: gen(preset, seed) -> burgage StreetInput (M2 §6.5.9 mapping: highway -> main, street -> street,
// lane -> lane, edges with role `plaza` -> market; footways/paths -> path).
import { gen } from "./sweep.ts";
import type { StreetInput } from "../src/shared/burgage/index.ts";

const CLS = { highway: "main", street: "street", lane: "lane" } as const;

export function streetInputFor(preset: string, seed: string): StreetInput {
  const m = gen(preset, seed);
  const mk = (Object.values(m.landmarks) as { type: string; at: [number, number]; tags?: Record<string, string> }[]).find((l) => l.type === "market" && l.tags?.["attractor"] === "market-main");
  if (mk === undefined) throw new Error(`${preset} ${seed}: no main market`);
  const edges = (Object.values(m.streetEdges) as { id: string; class: string; path: number[][]; tags?: Record<string, string> }[])
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((e) => ({
      id: e.id,
      cls: e.tags?.["role"] === "plaza" ? ("market" as const) : e.class in CLS ? CLS[e.class as keyof typeof CLS] : ("path" as const),
      path: e.path.map((p): [number, number] => [p[0]!, p[1]!]),
    }));
  return { edges, market: [mk.at[0], mk.at[1]], reserved: [], landmarks: [], era: { from: 1100 } };
}

/** Keep only street parts within +-half metres of the market (an exemplar-sized window, as B1's +-450 m crop); cuts fall on vertices. */
export function clipStreetInput(i: StreetInput, half: number): StreetInput {
  const inWin = (p: readonly number[]): boolean => Math.abs(p[0]! - i.market[0]) <= half && Math.abs(p[1]! - i.market[1]) <= half;
  const edges: StreetInput["edges"] = [];
  for (const e of i.edges) {
    let run: [number, number][] = [], n = 0;
    for (const p of e.path) {
      if (inWin(p)) run.push(p);
      else { if (run.length > 1) edges.push({ ...e, id: `${e.id}#${n++}`, path: run }); run = []; }
    }
    if (run.length > 1) edges.push({ ...e, id: `${e.id}#${n}`, path: run });
  }
  return { ...i, edges };
}
