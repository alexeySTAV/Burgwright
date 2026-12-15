// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea source: spikes/M2/oracle/b1.ts, ours; constants measured from OSM exemplars, amendment 37 D4)
//
// Burgage layer, step 34a (M2 §6.5.9): demand rank by graph distance from the market and fronted runs per edge side.
// Rank 0 = market edges (always fronted, continuous). Ranks 1-4 cut graph distance at breaks that scale with the
// settlement's reach, so a 20 km city still has all four ranks. Paths are never fronted.
import { log } from "@burgwright/core/math";
import {
  BURGAGE_FRONT_SHARE, BURGAGE_K_FRONT, BURGAGE_MIN_RANK_RUN_M, BURGAGE_MIN_RUN_M, BURGAGE_RANK_BREAKS_M, BURGAGE_RANK_STEP_M, BURGAGE_RUN_M,
} from "../../tuning.ts";
import { liveInput } from "./density.ts";
import type { BurgageResult, BurgageStreams, FrontRun, StreetInput } from "./input.ts";

const vkey = (p: readonly number[]): string => `${p[0]!.toFixed(1)},${p[1]!.toFixed(1)}`;

export interface RankModel {
  /** Rank breaks (m) for this settlement. */
  breaks: [number, number, number];
  /** Settlement reach (m): 90th percentile vertex graph distance. */
  reach: number;
  /** Graph distance (m) to the vertex key. */
  dist: Map<string, number>;
}

/** Graph distance over shared vertices from the vertex nearest the market, and the settlement-relative breaks. */
export function rankModel(input: StreetInput): RankModel {
  const adj = new Map<string, [string, number][]>(), xy = new Map<string, readonly [number, number]>();
  const link = (a: string, b: string, d: number): void => {
    let l = adj.get(a); if (l === undefined) { l = []; adj.set(a, l); } l.push([b, d]);
  };
  for (const e of input.edges) for (let i = 1; i < e.path.length; i++) {
    const p = e.path[i - 1]!, q = e.path[i]!, a = vkey(p), b = vkey(q), d = Math.sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2);
    xy.set(a, p); xy.set(b, q); link(a, b, d); link(b, a, d);
  }
  const keys = [...xy.keys()].sort();
  let src = "", bd = Infinity;
  for (const k of keys) { const p = xy.get(k)!, d = Math.sqrt((p[0] - input.market[0]) ** 2 + (p[1] - input.market[1]) ** 2); if (d < bd) { bd = d; src = k; } }
  const dist = new Map<string, number>();
  if (src !== "") {
    dist.set(src, bd);
    const done = new Set<string>(), todo: string[] = [src];
    while (todo.length > 0) {
      let bi = 0;
      for (let i = 1; i < todo.length; i++) { const a = dist.get(todo[i]!)!, b = dist.get(todo[bi]!)!; if (a < b || (a === b && todo[i]! < todo[bi]!)) bi = i; }
      const u = todo.splice(bi, 1)[0]!;
      if (done.has(u)) continue;
      done.add(u);
      for (const [v, d] of adj.get(u) ?? []) { const nd = dist.get(u)! + d; if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); todo.push(v); } }
    }
  }
  // Settlement-relative breaks: length-weighted quartiles of graph distance over the fronted-class edges (the definition B1's metre breaks came from, so every settlement has four ranks at any size).
  const samples: number[] = [];
  for (const e of input.edges) {
    if (e.cls === "path" || e.cls === "market") continue;
    const pl = e.path;
    let L = 0;
    for (let k = 1; k < pl.length; k++) L += Math.sqrt((pl[k]![0] - pl[k - 1]![0]) ** 2 + (pl[k]![1] - pl[k - 1]![1]) ** 2);
    const d0 = dist.get(vkey(pl[0]!)), d1 = dist.get(vkey(pl[pl.length - 1]!));
    if (d0 === undefined || d1 === undefined) continue;
    for (let s = BURGAGE_RANK_STEP_M / 2; s < L; s += BURGAGE_RANK_STEP_M) samples.push(Math.min(d0 + s, d1 + L - s));
  }
  samples.sort((x, y) => x - y);
  const q = (f: number): number => (samples.length === 0 ? 0 : samples[Math.min(samples.length - 1, Math.floor(samples.length * f))]!);
  const reach = q(0.9);
  const breaks: [number, number, number] = samples.length === 0 ? [...BURGAGE_RANK_BREAKS_M] : [q(0.25), q(0.5), q(0.75)];
  return { breaks, reach, dist };
}

const rankOfDist = (d: number, br: readonly number[]): 1 | 2 | 3 | 4 => (d < br[0]! ? 1 : d < br[1]! ? 2 : d < br[2]! ? 3 : 4);

/** Fronted runs, market frontage first, then by rank, then by edge demand. */
export function frontageRuns(input0: StreetInput, streams: BurgageStreams): { runs: FrontRun[]; model: RankModel } {
  const input = liveInput(input0);
  const model = rankModel(input);
  const out: { run: FrontRun; d: number; i: number }[] = [];
  const best: ({ edge: StreetInput["edges"][number]; i: number; s0: number; s1: number; d: number } | undefined)[] = [undefined, undefined, undefined, undefined];
  input.edges.forEach((e, i) => {
    if (e.cls === "path") return;
    const pl = e.path;
    let L = 0;
    for (let k = 1; k < pl.length; k++) L += Math.sqrt((pl[k]![0] - pl[k - 1]![0]) ** 2 + (pl[k]![1] - pl[k - 1]![1]) ** 2);
    if (L < 6) return;
    const d0 = model.dist.get(vkey(pl[0]!)) ?? 0, d1 = model.dist.get(vkey(pl[pl.length - 1]!)) ?? 0;
    const dAt = (s: number): number => Math.min(d0 + s, d1 + L - s);
    const rng = streams(e.id);
    // Longest stretch of this edge in each rank (for the presence floor below); market edges are rank 0.
    if (e.cls !== "market") {
      let s0 = 0, rk = rankOfDist(dAt(0), model.breaks);
      for (let at = BURGAGE_RANK_STEP_M; at <= L + BURGAGE_RANK_STEP_M; at += BURGAGE_RANK_STEP_M) {
        const here = Math.min(at, L), r2 = rankOfDist(dAt(Math.min(L, at - BURGAGE_RANK_STEP_M / 2)), model.breaks);
        if (r2 !== rk || here >= L) {
          const cut = r2 !== rk ? here - BURGAGE_RANK_STEP_M / 2 : here;
          const b = best[rk - 1];
          if (cut - s0 > (b?.s1 ?? 0) - (b?.s0 ?? 0)) best[rk - 1] = { edge: e, i, s0, s1: cut, d: dAt((s0 + cut) / 2) };
          s0 = cut; rk = r2;
        }
        if (here >= L) break;
      }
    }
    for (const side of [1, -1] as const) {
      if (e.cls === "market") { out.push({ run: { edgeId: e.id, cls: e.cls, rank: 0, side, s0: 0, s1: L }, d: 0, i }); continue; }
      const table = BURGAGE_FRONT_SHARE[e.cls];
      let cur = 0, runEnd = 0, active = false, open = -1;
      const close = (to: number, rank: 1 | 2 | 3 | 4): void => {
        if (open >= 0 && to - open >= 3) out.push({ run: { edgeId: e.id, cls: e.cls, rank, side, s0: open, s1: to }, d: dAt((open + to) / 2), i });
        open = -1;
      };
      let lastRank: 1 | 2 | 3 | 4 = 1;
      while (cur < L - 3) {
        const rank = rankOfDist(dAt(cur), model.breaks);
        if (open >= 0 && rank !== lastRank) close(cur, lastRank);
        lastRank = rank;
        const pAct = Math.min(0.97, table[rank - 1]! * BURGAGE_K_FRONT);
        if (cur >= runEnd) {
          active = rng.next() < pAct;
          const mean = active ? BURGAGE_RUN_M : (BURGAGE_RUN_M * (1 - pAct)) / Math.max(pAct, 0.02);
          runEnd = cur + Math.max(BURGAGE_MIN_RANK_RUN_M, BURGAGE_MIN_RUN_M, -log(rng.next() + 1e-9) * Math.min(mean, 400));
          if (!active) close(cur, rank);
        }
        if (active && open < 0) open = cur;
        if (!active && open >= 0) close(cur, rank);
        cur = active ? Math.min(runEnd, cur + BURGAGE_RANK_STEP_M) : runEnd;
      }
      close(Math.min(cur, L), lastRank);
    }
  });
  // Presence floor: a rank that has street length but drew no run gets one (demand ranks exist wherever streets do).
  for (const r of [1, 2, 3, 4] as const) {
    const b = best[r - 1];
    if (b === undefined || b.s1 - b.s0 < BURGAGE_MIN_RANK_RUN_M || out.some((o) => o.run.rank === r)) continue;
    const rng = streams(b.edge.id, "floor");
    const len = Math.min(b.s1 - b.s0, BURGAGE_RUN_M), mid = (b.s0 + b.s1) / 2;
    out.push({ run: { edgeId: b.edge.id, cls: b.edge.cls, rank: r, side: rng.chance(0.5) ? 1 : -1, s0: mid - len / 2, s1: mid + len / 2 }, d: b.d, i: b.i });
  }
  out.sort((a, b) => a.run.rank - b.run.rank || a.d - b.d || a.i - b.i || a.run.s0 - b.run.s0 || b.run.side - a.run.side);
  return { runs: out.map((o) => o.run), model };
}
