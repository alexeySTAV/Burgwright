// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea source: spikes/M2/oracle/b1.ts, ours, after Conzen's burgage cycle; constants measured from OSM exemplars, amendment 37 D4)
//
// Burgage layer, step 34b (M2 §6.5.9): burgage strips along the fronted runs, amalgamation, one footprint per plot
// (main range plus optional rear range as one union polygon) and detached backland buildings. Every plot and building is
// checked against streets, reserved land, landmarks and earlier buildings in a local spatial hash (no settlement-wide raster).
import { exp } from "@burgwright/core/math";
import {
  BURGAGE_AMALG, BURGAGE_BACKLAND, BURGAGE_BACKLAND_TRIES, BURGAGE_BACK_CLEAR_M, BURGAGE_HUGE, BURGAGE_LANDMARK_CLEAR_M, BURGAGE_REAR_K,
  BURGAGE_CLIMAX_FILL, BURGAGE_INST_FRONT, BURGAGE_REAR_SHARE, BURGAGE_REPL_REAR, BURGAGE_STRIP, BURGAGE_WIDTH_M, BURGAGE_YARD_M,
} from "../../tuning.ts";
import { eraTo, phaseSince } from "./density.ts";
import { HIT_NONE, HIT_RESERVED, Occupancy } from "./buildings.ts";
import type { Pt } from "./buildings.ts";
import type { BurgageResult, BurgageStreams, FrontRun, Phase, StreetInput } from "./input.ts";
import type { Rng } from "@burgwright/core";

type Plot = BurgageResult["plots"][number];
type Building = BurgageResult["buildings"][number];
const r2 = (v: number): number => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const lognorm = (rng: Rng, med: number, sg: number, lo: number, hi: number): number => clamp(med * exp(sg * rng.normal(0, 1)), lo, hi);

interface Frame { o: Pt; t: Pt; n: Pt }
const at = (f: Frame, u: number, v: number): Pt => [f.o[0] + f.t[0] * u + f.n[0] * v, f.o[1] + f.t[1] * u + f.n[1] * v];
const quad = (f: Frame, u0: number, u1: number, v0: number, v1: number): Pt[] => [at(f, u0, v0), at(f, u1, v0), at(f, u1, v1), at(f, u0, v1)];
/** Counter-clockwise copy, coordinates to 1 cm. */
function ccw(ring: Pt[]): Pt[] {
  let a = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i]!, q = ring[(i + 1) % ring.length]!; a += p[0] * q[1] - q[0] * p[1]; }
  const out = ring.map((p): Pt => [r2(p[0]), r2(p[1])]);
  return a < 0 ? out.reverse() : out;
}
/** The quad grown by g on all sides (frame coordinates). */
const grown = (f: Frame, u0: number, u1: number, v0: number, v1: number, g: number): Pt[] => quad(f, u0 - g, u1 + g, v0 - g, v1 + g);

interface PlacedPlot { id: string; f: Frame; w: number; d: number; rank: number; phase: Phase; cls: keyof typeof BURGAGE_REAR_SHARE }

export function placePlots(input: StreetInput, runs: readonly FrontRun[], streams: BurgageStreams): Pick<BurgageResult, "plots" | "buildings"> & { amalgamated: number; rejectedOnReserved: number } {
  // ---- obstacles
  const occ = new Occupancy();
  const edgeById = new Map(input.edges.map((e) => [e.id, e] as const));
  for (const e of input.edges) occ.addLine(e.path, BURGAGE_WIDTH_M[e.cls] / 2, false);
  for (const r of input.reserved) {
    if (r.poly !== undefined) occ.addPoly(r.poly.outer, r.poly.holes, true, 0, r.kind === "market");
    if (r.line !== undefined) occ.addLine(r.line, (r.width ?? 2) / 2 + 0.3, true, r.kind === "market");
  }
  for (const l of input.landmarks) occ.addPoly(l.footprint, [], true, BURGAGE_LANDMARK_CLEAR_M);

  const plots: Plot[] = [], buildings: Building[] = [], placed: PlacedPlot[] = [];
  const usedIds = new Set<string>();
  let amalgamated = 0, rejectedOnReserved = 0;
  const S = BURGAGE_STRIP, year = eraTo(input);

  for (const run of runs) {
    const e = edgeById.get(run.edgeId);
    if (e === undefined) continue;
    const pl = e.path, hw = BURGAGE_WIDTH_M[e.cls] / 2, side = run.side;
    const seg: { a: Pt; b: Pt; L: number; s0: number }[] = [];
    let tot = 0;
    for (let k = 1; k < pl.length; k++) {
      const L = Math.sqrt((pl[k]![0] - pl[k - 1]![0]) ** 2 + (pl[k]![1] - pl[k - 1]![1]) ** 2);
      if (L > 0.01) { seg.push({ a: pl[k - 1]!, b: pl[k]!, L, s0: tot }); tot += L; }
    }
    if (seg.length === 0) continue;
    const pos = (s: number): { p: Pt; t: Pt } => {
      let g = seg[seg.length - 1]!;
      for (const q of seg) if (s <= q.s0 + q.L) { g = q; break; }
      const f = clamp((s - g.s0) / g.L, 0, 1);
      return { p: [g.a[0] + (g.b[0] - g.a[0]) * f, g.a[1] + (g.b[1] - g.a[1]) * f], t: [(g.b[0] - g.a[0]) / g.L, (g.b[1] - g.a[1]) / g.L] };
    };
    const rng = streams(run.edgeId, side > 0 ? "L" : "R", Math.round(run.s0 * 10));
    const rank = run.rank, phase = phaseSince(year, rank, e.since), core = rank <= 2, rk = (rank === 0 ? 1 : rank) as 1 | 2 | 3 | 4;
    const cls = (run.cls === "market" ? "street" : run.cls) as keyof typeof BURGAGE_REAR_SHARE;
    const end = Math.min(run.s1, tot);
    let cur = run.s0;
    while (cur < end - 3) {
      let w = lognorm(rng, core ? S.wCore : S.wOuter, S.wSigma, S.wMin, S.wMax), wide = false, amalg = false;
      const ra = rng.next();
      if (ra < BURGAGE_HUGE) { w = 22 + rng.next() * 26; wide = true; }
      else if (ra < BURGAGE_HUGE + BURGAGE_AMALG * (core ? 1.3 : 0.7)) { w = w * (2 + Math.floor(rng.next() * 3 * (core ? 1.4 : 1))); wide = amalg = true; }
      const big = w > 20;
      const dep = lognorm(rng, core ? S.dCore : S.dOuter, S.dSigma, S.dMin, S.dMax) + (big ? 6 + rng.next() * 12 : 0);
      const gapAfter = rank === 0 ? 0.15 : core ? (rng.chance(0.18) ? 1 + rng.next() * 3 : 0.15) : rng.chance(0.55) ? 2 + rng.next() * 9 : 0.4;
      const setback = rank === 0 ? 0.05 : core ? (rng.chance(0.1) ? 1 + rng.next() * 2 : 0.25) : rng.chance(0.5) ? 1.5 + rng.next() * 5 : 0.4;
      const rearP = BURGAGE_REAR_SHARE[cls][rk - 1]! * BURGAGE_REAR_K;
      const wr = w * (0.45 + rng.next() * 0.45), dr = 4.5 + rng.next() * 5, ou = rng.chance(0.5) ? 0 : (w - wr) * rng.next();
      const rearDraw = w >= 5.5 ? rng.next() : 1;
      const wantRear = phase === "institutive" || phase === "climax" ? false : w >= 5.5 && rearDraw < (phase === "repletive" ? BURGAGE_REPL_REAR : rearP);
      let ok = false, tries = 0, u = cur, resSeen = false;
      while (!ok && tries < 8 && u < end - 3) {
        const m0 = pos(u + w / 2), st = pos(u);
        const dx = m0.p[0] - st.p[0], dy = m0.p[1] - st.p[1], dl = Math.sqrt(dx * dx + dy * dy);
        const tv: Pt = dl > 1 ? [dx / dl, dy / dl] : m0.t, nv: Pt = [-tv[1] * side, tv[0] * side];
        const nrm: Pt = [-m0.t[1] * side, m0.t[0] * side], off = hw + setback;
        const f: Frame = { o: [st.p[0] + nrm[0] * off, st.p[1] + nrm[1] * off], t: tv, n: nv };
        for (let d = dep; d >= 6.5 && w * d >= 36; d -= 1) {
          const fr = rank === 0, h1 = occ.hit(quad(f, 0, w, 0, d), fr), h2 = h1 === HIT_NONE ? occ.hit(quad(f, 0.4, w - 0.4, 0, d + BURGAGE_BACK_CLEAR_M), fr) : h1;
          if (h2 !== HIT_NONE) { if (h2 === HIT_RESERVED) resSeen = true; continue; }
          let id = `${run.edgeId}:${side > 0 ? "L" : "R"}:${Math.round(u * 10)}`;
          while (usedIds.has(id)) id += "'";
          usedIds.add(id);
          const prng = streams(id, "phase");
          let dTot = d, dB = d, ring: Pt[] = quad(f, 0, w, 0, d);
          if (phase === "institutive") {
            dB = Math.max(Math.min(4.5, d), d * (BURGAGE_INST_FRONT[0] + BURGAGE_INST_FRONT[1] * prng.next()));
            ring = quad(f, 0, w, 0, dB);
          } else if (phase === "climax") {
            const yd = BURGAGE_YARD_M[core ? 0 : 1] * (0.8 + 0.4 * prng.next());
            let tt = d + yd * (BURGAGE_CLIMAX_FILL[0] + BURGAGE_CLIMAX_FILL[1] * prng.next());
            for (; tt >= d + 4; tt -= 2) {
              if (occ.hit(quad(f, 0, w, d - 0.2, tt)) === HIT_NONE && occ.hit(quad(f, 0.4, w - 0.4, d - 0.2, tt + BURGAGE_BACK_CLEAR_M)) === HIT_NONE) { dB = tt; ring = quad(f, 0, w, 0, tt); break; }
            }
            if (dB > d) occ.addRect(grown(f, 0, w, d, tt, 0.3));
          } else if (wantRear && wr * dr >= 24) {
            const rr = quad(f, ou, ou + wr, d - 0.2, d + dr);
            if (occ.hit(rr) === HIT_NONE && occ.hit(quad(f, ou + 0.4, ou + wr - 0.4, d - 0.2, d + dr + BURGAGE_BACK_CLEAR_M)) === HIT_NONE) {
              dTot = d + dr;
              ring = [at(f, 0, 0), at(f, w, 0), at(f, w, d), at(f, ou + wr, d), at(f, ou + wr, d + dr), at(f, ou, d + dr), at(f, ou, d), at(f, 0, d)];
              occ.addRect(grown(f, ou, ou + wr, d - 0.2, d + dr, 0.3));
            }
          }
          occ.addRect(grown(f, 0, w, 0, d, 0.3));
          const plotD = Math.max(dTot, dB) + BURGAGE_YARD_M[core ? 0 : 1] * (0.8 + 0.4 * prng.next());
          plots.push({ id, edgeId: run.edgeId, rank, phase, area: { outer: ccw(quad(f, 0, w, 0, plotD)), holes: [] }, wide });
          buildings.push({ id: `${id}/f`, plotId: id, role: "front", footprint: ccw(ring) });
          if (amalg) amalgamated++;
          placed.push({ id, f, w, d: Math.max(dTot, dB), rank, phase, cls });
          ok = true;
          break;
        }
        if (!ok) { u += 1.8; tries++; }
      }
      if (!ok && resSeen) rejectedOnReserved++;
      cur = ok ? u + w + gapAfter : cur + 4 + rng.next() * 4;
    }
  }

  // ---- backland: detached buildings behind plots (yards, workshops), plot by plot
  const base = placed.length;
  for (let pi = 0; pi < base; pi++) {
    const p = placed[pi]!, rng = streams(p.id);
    const pr = p.phase === "institutive" ? 0 : BURGAGE_BACKLAND[(p.rank === 0 ? 1 : p.rank) - 1]!;
    let n = 0;
    for (let k = 0; k < BURGAGE_BACKLAND_TRIES; k++) {
      if (!rng.chance(pr)) continue;
      const side = rng.chance(0.5) ? 1 : -1, w = lognorm(rng, 7.5, 0.3, 5.5, 14), d = lognorm(rng, 8, 0.3, 6, 15);
      const back = p.d + 2.2 + rng.next() * 3, lat = side * rng.next() * p.w * 0.5;
      const c = at(p.f, p.w / 2 + lat, back);
      const f: Frame = { o: [c[0] - p.f.t[0] * w / 2, c[1] - p.f.t[1] * w / 2], t: p.f.t, n: p.f.n };
      if (occ.hit(grown(f, 0, w, 0, d, BURGAGE_BACK_CLEAR_M - 0.2)) !== HIT_NONE) continue;
      occ.addRect(grown(f, 0, w, 0, d, 0.3));
      buildings.push({ id: `${p.id}/b${n++}`, plotId: p.id, role: "backland", footprint: ccw(quad(f, 0, w, 0, d)) });
    }
  }
  return { plots, buildings, amalgamated, rejectedOnReserved };
}
