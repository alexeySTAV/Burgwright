// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Wealth re-plotting (M2 §6.5.5, amendment 6). Lots are cut and selected at the base width; after
// selection each frontage run (adjacent kept lots of one block, frontage edge and zone) is re-cut
// at the wealth width, so rich frontage becomes wide burgage plots and poor frontage narrow ones,
// while the selected land (and the run's frontage) stays the same. A run whose re-cut fails any
// geometry check keeps its base lots.
import type { Rng } from "@burgwright/core";
import { areaCentroid, dist, distSegmentSegment, isSimplePolygon, polygonArea, polygonsOverlap, qPolygon } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { contained, despike, difference, intersectConvex, intersection } from "../geom2/boolean.ts";
import { grow } from "../geom2/buffer.ts";
import { add, perp } from "../geom2/util.ts";
import type { GEdge } from "./graph.ts";
import { fitInside, touches, wealthWidth } from "./lots.ts";
import type { LotOut } from "./lots.ts";

export const REPLOT_MIN_WIDTH = 5.5;

export interface ReplotCtx {
  edges: readonly GEdge[];
  blocks: readonly Polygon[];
  /** Zone key of a lot centroid (runs never cross zones). */
  zone(p: Vec): string;
  /** Wealth at a frontage point on edge `e`, in a 20 m `cell` along the run. */
  wealthAt(p: Vec, e: GEdge, cell: number): number;
  market: Vec;
  /** Stream for a run, keyed by the index of its first base lot. */
  rngFor(firstBase: number): Rng;
  /** Every lot of the town that is not being re-cut (yards, shanty), for overlap checks. */
  fixed: readonly LotOut[];
}

const EPS = 1e-6;
/** Largest hull area, relative to the area of the band-clipped base strips, still taken as their union. */
const HULL_SLACK = 2;

/** Re-plots the kept strip lots `idx` (indices into `lots`); returns the new lot list in frontage order. */
export function replot(lots: readonly LotOut[], idx: readonly number[], c: ReplotCtx): LotOut[] {
  // Group into runs.
  const groups = new Map<string, number[]>();
  for (const i of idx) {
    const l = lots[i]!;
    if (l.chord === undefined) continue;
    const k = `${l.block}:${l.chord.run}:${l.edge}:${c.zone(areaCentroid(l.poly))}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(i);
  }
  const runs: number[][] = [];
  for (const m of groups.values()) {
    m.sort((a, b) => lots[a]!.chord!.x0 - lots[b]!.chord!.x0);
    let cur: number[] = [];
    for (const i of m) {
      if (cur.length > 0 && Math.abs(lots[i]!.chord!.x0 - lots[cur[cur.length - 1]!]!.chord!.x1) > EPS) { runs.push(cur); cur = []; }
      cur.push(i);
    }
    if (cur.length > 0) runs.push(cur);
  }
  const byBlock = new Map<number, LotOut[]>();
  for (const i of idx) (byBlock.get(lots[i]!.block) ?? byBlock.set(lots[i]!.block, []).get(lots[i]!.block)!).push(lots[i]!);
  for (const l of c.fixed) (byBlock.get(l.block) ?? byBlock.set(l.block, []).get(l.block)!).push(l);

  const replaced = new Map<number, LotOut[]>(); // first base index of a run -> its new lots
  const skipped = new Set<number>();
  for (const run of runs) {
    const out = replotRun(lots, run, c, byBlock);
    for (const i of run) skipped.add(i);
    replaced.set(run[0]!, out);
    // Later runs of the block see the new lots, not the base ones.
    const blk = lots[run[0]!]!.block;
    const mine = new Set(run.map((i) => lots[i]!));
    byBlock.set(blk, [...(byBlock.get(blk) ?? []).filter((l) => !mine.has(l)), ...out]);
  }
  const res: LotOut[] = [];
  for (const i of idx) {
    const r = replaced.get(i);
    if (r !== undefined) res.push(...r);
    else if (!skipped.has(i)) {
      const l = lots[i]!;
      res.push({ ...l, wealth: c.wealthAt(areaCentroid(l.poly), c.edges[l.edge]!, 0) });
    }
  }
  return res;
}

function replotRun(lots: readonly LotOut[], run: number[], c: ReplotCtx, byBlock: Map<number, LotOut[]>): LotOut[] {
  const base = run.map((i) => lots[i]!);
  const e = c.edges[base[0]!.edge]!;
  const ch = base[0]!.chord!;
  const { o, u } = ch;
  const xa = ch.x0, xb = base[base.length - 1]!.chord!.x1;
  const L = xb - xa;
  const at = (x: number): Vec => add(o, u, x);
  const keep = (): LotOut[] => base.map((l) => {
    const mid = (l.chord!.x0 + l.chord!.x1) / 2;
    return { ...l, wealth: c.wealthAt(at(mid), e, Math.floor(mid / 20)) };
  });
  if (L < REPLOT_MIN_WIDTH) return keep();
  // Walk from the end nearer the market.
  const forward = dist(at(xa), c.market) <= dist(at(xb), c.market);
  const rng = c.rngFor(run[0]!);
  const ranges: [number, number][] = [];
  let s = 0;
  for (let guard = 0; guard < 10_000 && s < L - EPS; guard++) {
    const x = forward ? xa + s : xb - s;
    const w = wealthWidth(c.wealthAt(at(x), e, Math.floor(s / 20))) + rng.float(-1, 1);
    let take = Math.max(REPLOT_MIN_WIDTH, w);
    if (L - (s + take) < REPLOT_MIN_WIDTH) take = L - s;
    ranges.push(forward ? [xa + s, xa + s + take] : [xb - s - take, xb - s]);
    s += take;
  }
  ranges.sort((p, q) => p[0] - q[0]);
  const n = perp(u);
  const blockPoly = c.blocks[base[0]!.block]!;
  const rb0 = runBox(base);
  // Only lots near the run can matter (new lots stay within the base lots' bbox plus the 0.15 m shifts and gaps).
  const others = (byBlock.get(base[0]!.block) ?? []).filter((l) => !base.includes(l) && near(rb0, lotBox(l)));
  // Lots the base cut already left touching (corner lots) keep that relation; the rest must stay clear.
  const closeTo = new Set(others.filter((o2) => base.some((b) => clash(b.poly, o2, 0.1))));
  // The block clipped to the run's neighbourhood (convex window cut), so boolean ops do not walk the whole block ring.
  let winCache: Polygon[] | undefined;
  const win = (): Polygon[] => {
    if (winCache === undefined) {
      const m = 3;
      winCache = intersectConvex(blockPoly, [[rb0[0] - m, rb0[1] - m], [rb0[2] + m, rb0[1] - m], [rb0[2] + m, rb0[3] + m], [rb0[0] - m, rb0[3] + m]]);
      if (winCache.length === 0) winCache = [blockPoly];
    }
    return winCache;
  };
  const out: LotOut[] = [];
  for (const [ra, rb] of ranges) {
    const covered = base.filter((l) => l.chord!.x1 > ra + EPS && l.chord!.x0 < rb - EPS);
    let poly: Polygon | undefined;
    if (covered.length === 1 && Math.abs(covered[0]!.chord!.x0 - ra) < EPS && Math.abs(covered[0]!.chord!.x1 - rb) < EPS) poly = covered[0]!.poly;
    else {
      const band: Vec[] = [add(add(o, u, ra + 0.1), n, -500), add(add(o, u, rb - 0.1), n, -500), add(add(o, u, rb - 0.1), n, 500), add(add(o, u, ra + 0.1), n, 500)];
    const cut = (strict: boolean): Polygon | undefined => {
      let region: Polygon[] = covered.map((l) => l.poly);
      if (covered.length > 1) {
        // Band-clip each base strip with convex half-plane cuts and take the convex hull of the pieces. Adjacent strips of a run
        // are near-parallel quadrilaterals with sub-metre gaps, which makes polygon-clipping's sweep loop spin forever (city s14),
        // so no union is run here: a hull that is not about the pieces' own area (a bend in the run) keeps the base lots.
        const parts = covered.flatMap((l) => intersectConvex(l.poly, band));
        const hull = hullOf(parts.flatMap((p) => p.outer));
        const sum = parts.reduce((a, p) => a + polygonArea(p), 0);
        if (hull.length < 3 || polygonArea({ outer: hull }) > HULL_SLACK * sum) return undefined;
        region = [{ outer: hull }];
        if (strict) region = region.flatMap((p) => (contained(p, blockPoly) ? [p] : win().flatMap((w) => intersection(p, w))));
        if (strict) for (const o2 of others) { if (region.length === 0) break; if (region.some((p) => polygonsOverlap(p, o2.poly))) region = difference(region, o2.poly); }
      }
      const pieces = (covered.length > 1 ? region : region.flatMap((p) => intersectConvex(p, band))).filter((p) => touches(e, p)).sort((p, q) => polygonArea(q) - polygonArea(p));
      let best = pieces[0];
      const clear = (q: Polygon | undefined): Polygon | undefined => {
        for (const o2 of others) {
          if (q === undefined) break;
          if (closeTo.has(o2) ? polygonsOverlap(q, o2.poly) : clash(q, o2, 0.1)) q = difference(q, grownOf(o2, 0.15)).filter((p) => touches(e, p)).sort((p, q2) => polygonArea(q2) - polygonArea(p))[0];
        }
        return q;
      };
      if (best !== undefined) best = clear(best);
      if (best === undefined) return undefined;
      const ring = despike(best.outer, 0.05) as Vec[];
      let cand: Polygon | undefined = best.holes !== undefined ? { outer: ring, holes: best.holes } : { outer: ring };
      // Re-quantize onto the model grid last, as the base cut does, so rounding cannot make neighbours overlap (INV-L1).
      cand = cand.outer.length >= 3 ? fitInside(cand, blockPoly, e) : undefined;
      if (cand === undefined || cand.outer.length < 3 || !isSimplePolygon(cand) || !touches(e, cand) || !contained(cand, blockPoly)) return undefined;
      // The cheap pass skipped the block and neighbour clipping: it must come out clear of both anyway.
      if (!strict && others.some((o2) => (closeTo.has(o2) ? polygonsOverlap(cand!, o2.poly) : clash(cand!, o2, 0.1)))) return undefined;
      return cand;
    };
    const cut1 = cut(false) ?? cut(true);
    if (cut1 === undefined) return keep();
    poly = cut1;
  }
    const mid = (ra + rb) / 2;
    out.push({ poly, block: base[0]!.block, edge: base[0]!.edge, kind: "strip", frontM: rb - ra, at: at(ra + 0.1), wealth: c.wealthAt(at(mid), e, Math.floor(mid / 20)), chord: { run: ch.run, o, u, x0: ra, x1: rb } });
  }
  // Checks: no overlaps among the new lots or with the block's other lots; land conserved.
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) if (polygonsOverlap(out[i]!.poly, out[j]!.poly)) return keep();
    for (const o2 of others) if (closeTo.has(o2) ? polygonsOverlap(out[i]!.poly, o2.poly) : clash(out[i]!.poly, o2, 0.05)) return keep();
  }
  // As the model will hold them (coordinates rounded): still no overlap (INV-L1)?
  const qOut = out.map((l) => qPolygon(l.poly));
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) if (polygonsOverlap(qOut[i]!, qOut[j]!)) return keep();
    for (const o2 of others) if (polygonsOverlap(qOut[i]!, qPolygon(o2.poly))) return keep();
  }
  const area = (ls: readonly LotOut[]): number => ls.reduce((a, l) => a + polygonArea(l.poly), 0);
  if (area(out) < 0.8 * area(base)) return keep();
  return out;
}

type Box = [number, number, number, number];
const boxCache = new WeakMap<LotOut, Box>();
function lotBox(l: LotOut): Box {
  let b = boxCache.get(l);
  if (b === undefined) {
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const v of l.poly.outer) { if (v[0] < b[0]) b[0] = v[0]; if (v[1] < b[1]) b[1] = v[1]; if (v[0] > b[2]) b[2] = v[0]; if (v[1] > b[3]) b[3] = v[1]; }
    boxCache.set(l, b);
  }
  return b;
}
function runBox(base: readonly LotOut[]): Box {
  const r: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of base) { const b = lotBox(l); r[0] = Math.min(r[0], b[0]); r[1] = Math.min(r[1], b[1]); r[2] = Math.max(r[2], b[2]); r[3] = Math.max(r[3], b[3]); }
  return r;
}
const NEAR = 2;
function near(a: Box, b: Box): boolean {
  return b[0] <= a[2] + NEAR && b[2] >= a[0] - NEAR && b[1] <= a[3] + NEAR && b[3] >= a[1] - NEAR;
}

const grownCache = new WeakMap<LotOut, Map<number, Polygon[]>>();
/** The polygon comes within `r` m of (or overlaps) lot `o`. */
function grownOf(o: LotOut, r: number): Polygon[] {
  const m = grownCache.get(o) ?? grownCache.set(o, new Map()).get(o)!;
  return m.get(r) ?? m.set(r, grow([o.poly], r)).get(r)!;
}
function clash(p: Polygon, o: LotOut, r: number): boolean {
  // The grown outline stays within r (round joins) of the lot's bbox: a polygon clear of that box cannot clash.
  const ob = lotBox(o);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of p.outer) { if (v[0] < x0) x0 = v[0]; if (v[1] < y0) y0 = v[1]; if (v[0] > x1) x1 = v[0]; if (v[1] > y1) y1 = v[1]; }
  const pad = r + 0.5;
  if (x0 > ob[2] + pad || x1 < ob[0] - pad || y0 > ob[3] + pad || y1 < ob[1] - pad) return false;
  if (polygonsOverlap(p, o.poly)) return true;
  return ringsWithin(p.outer, o.poly.outer, r);
}
/** Some pair of edges of the two rings comes within r (bbox-pruned per edge). */
function ringsWithin(a: readonly Vec[], b: readonly Vec[], r: number): boolean {
  for (let i = 0; i < a.length; i++) {
    const p0 = a[i]!, p1 = a[(i + 1) % a.length]!;
    const lx = Math.min(p0[0], p1[0]) - r, hx = Math.max(p0[0], p1[0]) + r, ly = Math.min(p0[1], p1[1]) - r, hy = Math.max(p0[1], p1[1]) + r;
    for (let j = 0; j < b.length; j++) {
      const q0 = b[j]!, q1 = b[(j + 1) % b.length]!;
      if (Math.max(q0[0], q1[0]) < lx || Math.min(q0[0], q1[0]) > hx || Math.max(q0[1], q1[1]) < ly || Math.min(q0[1], q1[1]) > hy) continue;
      if (distSegmentSegment(p0, p1, q0, q1) <= r) return true;
    }
  }
  return false;
}
/** Convex hull (counter-clockwise, monotone chain). */
function hullOf(pts: readonly Vec[]): Vec[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: Vec, a: Vec, b: Vec): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Vec[] = [], up: Vec[] = [];
  for (const v of p) { while (lo.length >= 2 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, v) <= 0) lo.pop(); lo.push(v); }
  for (let i = p.length - 1; i >= 0; i--) { const v = p[i]!; while (up.length >= 2 && cr(up[up.length - 2]!, up[up.length - 1]!, v) <= 0) up.pop(); up.push(v); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
