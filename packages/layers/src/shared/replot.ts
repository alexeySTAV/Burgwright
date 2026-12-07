// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Wealth re-plotting (M2 §6.5.5, amendment 6). Lots are cut and selected at the base width; after
// selection each frontage run (adjacent kept lots of one block, frontage edge and zone) is re-cut
// at the wealth width, so rich frontage becomes wide burgage plots and poor frontage narrow ones,
// while the selected land (and the run's frontage) stays the same. A run whose re-cut fails any
// geometry check keeps its base lots.
import type { Rng } from "@burgwright/core";
import { areaCentroid, dist, isSimplePolygon, polygonArea, polygonsOverlap, qPolygon } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { contained, despike, difference, intersectConvex, intersection, intersectionArea, union } from "../geom2/boolean.ts";
import { add, perp } from "../geom2/util.ts";
import type { GEdge } from "./graph.ts";
import { REPLOT_MIN_SHARE, REPLOT_RICH_WIDEN, WEALTH_MERCHANT } from "../tuning.ts";
import { clashesConformed as clashes, conformLots, fitInside, snapInside, touches, wealthWidth } from "./lots.ts";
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
  /** Land-first lots (§6.5.1 step 8): back land and corner wedges joined to a strip reach past its chord range, so a
   *  new lot is cut from every base lot its band crosses, and the run's end bands reach past the run's ends. */
  wholeRun?: boolean;
}

const EPS = 1e-6;
/** Overlap (m²) of two conformed lots above which a re-cut is refused (INV-L1 allows 0.5). */
const CLASH_M2 = 0.1;
const clashNow = (a: Polygon, b: Polygon): boolean => polygonsOverlap(a, b) && intersectionArea(a, b) > CLASH_M2;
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
    const wl = c.wealthAt(at(x), e, Math.floor(s / 20));
    const w = wealthWidth(wl) * (wl >= WEALTH_MERCHANT ? REPLOT_RICH_WIDEN : 1) + rng.float(-1, 1);
    let take = Math.max(REPLOT_MIN_WIDTH, w);
    if (L - (s + take) < REPLOT_MIN_WIDTH) take = L - s;
    ranges.push(forward ? [xa + s, xa + s + take] : [xb - s - take, xb - s]);
    s += take;
  }
  ranges.sort((p, q) => p[0] - q[0]);
  const n = perp(u);
  const blockPoly = c.blocks[base[0]!.block]!;
  const box0 = runBox(base);
  // Only lots near the run can matter (new lots stay within the base lots' bbox). They share the run's
  // boundary vertices (FR-32): a new lot may touch them but not overlap them beyond re-quantization noise.
  const others = (byBlock.get(base[0]!.block) ?? []).filter((l) => !base.includes(l) && near(box0, lotBox(l)));
  // The block clipped to the run's neighbourhood (convex window cut), so boolean ops do not walk the whole block ring.
  let winCache: Polygon[] | undefined;
  const win = (): Polygon[] => {
    if (winCache === undefined) {
      const m = 3;
      winCache = intersectConvex(blockPoly, [[box0[0] - m, box0[1] - m], [box0[2] + m, box0[1] - m], [box0[2] + m, box0[3] + m], [box0[0] - m, box0[3] + m]]);
      if (winCache.length === 0) winCache = [blockPoly];
    }
    return winCache;
  };
  const out: LotOut[] = [];
  // Each base lot's extent along the frontage (land-first: its polygon's, which may reach past its chord range).
  const ext = base.map((l): [number, number] => {
    if (c.wholeRun !== true) return [l.chord!.x0, l.chord!.x1];
    let lo = Infinity, hi = -Infinity;
    for (const v of l.poly.outer) { const t = (v[0] - o[0]) * u[0] + (v[1] - o[1]) * u[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
    return [lo, hi];
  });
  const EXT_TOL = c.wholeRun === true ? 0.05 : EPS;
  for (const [ra0, rb0] of ranges) {
    // Land-first: the end bands reach past the run's ends, so the run's union is kept whole.
    const ra = c.wholeRun === true && ra0 <= xa + EPS ? xa - 500 : ra0, rb = c.wholeRun === true && rb0 >= xb - EPS ? xb + 500 : rb0;
    const covered = base.filter((_, k) => ext[k]![1] > ra + EXT_TOL && ext[k]![0] < rb - EXT_TOL);
    let poly: Polygon | undefined;
    if (covered.length === 1 && Math.abs(covered[0]!.chord!.x0 - ra0) < EPS && Math.abs(covered[0]!.chord!.x1 - rb0) < EPS) poly = covered[0]!.poly;
    else {
      // Cut exactly at ra and rb: neighbouring new lots share the cut line (FR-32, no band inset).
      const band: Vec[] = [add(add(o, u, ra), n, -500), add(add(o, u, rb), n, -500), add(add(o, u, rb), n, 500), add(add(o, u, ra), n, 500)];
    const cut = (strict: boolean): Polygon | undefined => {
      let region: Polygon[] = covered.map((l) => l.poly);
      if (covered.length > 1) {
        // Band-clip each base strip with convex half-plane cuts and take the convex hull of the pieces. Adjacent strips of a run
        // are near-parallel quadrilaterals with sub-metre gaps, which makes polygon-clipping's sweep loop spin forever (city s14),
        // so no union is run here: a hull that is not about the pieces' own area (a bend in the run) keeps the base lots.
        const parts = covered.flatMap((l) => intersectConvex(l.poly, band));
        // Base strips share their cut lines exactly (FR-32), so their union is exact and keeps every
        // boundary they share with the block's other lots (a yard behind them); the hull is the fallback.
        const un = parts.length > 1 ? union(...parts) : [];
        if (un.length === 1 && un[0]!.holes === undefined) region = un;
        else {
        const hull = hullOf(parts.flatMap((p) => p.outer));
        const sum = parts.reduce((a, p) => a + polygonArea(p), 0);
        if (hull.length < 3 || polygonArea({ outer: hull }) > HULL_SLACK * sum) return undefined;
        region = [{ outer: hull }];
        if (strict) region = region.flatMap((p) => (contained(p, blockPoly) ? [p] : win().flatMap((w) => intersection(p, w))));
        if (strict) for (const o2 of others) { if (region.length === 0) break; if (region.some((p) => polygonsOverlap(p, o2.poly))) region = difference(region, o2.poly); }
        }
      }
      const pieces = (covered.length > 1 ? region : region.flatMap((p) => intersectConvex(p, band))).filter((p) => touches(e, p)).sort((p, q) => polygonArea(q) - polygonArea(p));
      let best = pieces[0];
      const clear = (q: Polygon | undefined): Polygon | undefined => {
        for (const o2 of others) {
          if (q === undefined) break;
          if (clashes(q, o2.poly)) q = difference(q, o2.poly).filter((p) => touches(e, p)).sort((p, q2) => polygonArea(q2) - polygonArea(p))[0];
        }
        return q;
      };
      if (best !== undefined) best = clear(best);
      if (best === undefined) return undefined;
      const ring = despike(best.outer, 0.05) as Vec[];
      let cand: Polygon | undefined = best.holes !== undefined ? { outer: ring, holes: best.holes } : { outer: ring };
      // Re-quantize onto the model grid last, as the base cut does, so rounding cannot make neighbours overlap (INV-L1).
      // The cheap pass only snaps: a hull that leaves the block goes to the strict pass (clipped to the
      // block) rather than being shrunk off its neighbours (FR-32: lots tile their block).
      cand = cand.outer.length < 3 ? undefined : strict ? fitInside(cand, blockPoly, e) : snapInside(cand, blockPoly);
      if (cand === undefined || cand.outer.length < 3 || !isSimplePolygon(cand) || !touches(e, cand) || !contained(cand, blockPoly)) return undefined;
      // The cheap pass skipped the block and neighbour clipping: it must come out clear of both anyway.
      if (!strict && others.some((o2) => clashes(cand!, o2.poly))) return undefined;
      return cand;
    };
    const cut1 = cut(false) ?? cut(true);
    if (cut1 === undefined) return keep();
    poly = cut1;
  }
    const mid = (ra0 + rb0) / 2;
    out.push({ poly, block: base[0]!.block, edge: base[0]!.edge, kind: "strip", frontM: rb0 - ra0, at: at(ra0 + 0.1), wealth: c.wealthAt(at(mid), e, Math.floor(mid / 20)), chord: { run: ch.run, o, u, x0: ra0, x1: rb0 } });
  }
  // The new lots take their neighbours' cut vertices (and each other's), as the base cut does (FR-32);
  // a neighbour takes the new lots' vertices lying on its edges. Neighbours change only if the run is kept.
  const basePolys = new Set(base.map((b) => b.poly));
  const pend = new Map<LotOut, Polygon>();
  if (out.some((l) => !basePolys.has(l.poly))) {
    const ps = [...others.map((l) => l.poly), ...out.map((l) => l.poly)];
    conformLots(ps);
    others.forEach((l, k) => { if (ps[k] !== l.poly && contained(ps[k]!, blockPoly)) pend.set(l, ps[k]!); });
    out.forEach((l, k) => {
      const p = ps[others.length + k]!;
      if (p !== l.poly && contained(p, blockPoly)) out[k] = { ...l, poly: p };
    });
  }
  // A vertex inserted into a neighbour must not push it into a third lot (it sat just across that lot's edge).
  // Any lot of the block near it counts, not only the run's neighbours (haussmann-city s0).
  if (pend.size > 0) {
    const blockLots = byBlock.get(base[0]!.block) ?? [];
    for (const [l, p] of [...pend]) {
      const lb = lotBox(l);
      if (blockLots.some((o2) => o2 !== l && !base.includes(o2) && near(lb, lotBox(o2)) && clashNow(p, o2.poly) && !clashNow(l.poly, o2.poly))) pend.delete(l);
    }
  }
  const polyOf = (l: LotOut): Polygon => pend.get(l) ?? l.poly;
  // Checks: no overlaps among the new lots or with the block's other lots; land conserved.
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) if (clashNow(out[i]!.poly, out[j]!.poly)) return keep();
    for (const o2 of others) if (clashNow(out[i]!.poly, polyOf(o2))) return keep();
  }
  // As the model will hold them (coordinates rounded): still no overlap (INV-L1)?
  const qOut = out.map((l) => qPolygon(l.poly));
  const qOthers = others.map((o2) => qPolygon(polyOf(o2)));
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) if (clashNow(qOut[i]!, qOut[j]!)) return keep();
    for (const q2 of qOthers) if (clashNow(qOut[i]!, q2)) return keep();
  }
  const area = (ls: readonly LotOut[]): number => ls.reduce((a, l) => a + polygonArea(l.poly), 0);
  const A = area(base);
  if (area(out) < 0.8 * A) return keep();
  // Each new lot holds at least REPLOT_MIN_SHARE of its frontage's share of the run's land: a cut that
  // leaves a sliver (the run's end lot is a wedge, city s5: 0.5 m² of a 7 m front) keeps the base lots.
  if (out.some((l) => polygonArea(l.poly) < REPLOT_MIN_SHARE * A * (l.chord!.x1 - l.chord!.x0) / L)) return keep();
  // Kept: the neighbours take the shared vertices in place (they are the same objects the caller holds).
  for (const [l, p] of pend) l.poly = p;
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

/** Convex hull (counter-clockwise, monotone chain). */
function hullOf(pts: readonly Vec[]): Vec[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: Vec, a: Vec, b: Vec): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Vec[] = [], up: Vec[] = [];
  for (const v of p) { while (lo.length >= 2 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, v) <= 0) lo.pop(); lo.push(v); }
  for (let i = p.length - 1; i >= 0; i--) { const v = p[i]!; while (up.length >= 2 && cr(up[up.length - 2]!, up[up.length - 1]!, v) <= 0) up.pop(); up.push(v); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
