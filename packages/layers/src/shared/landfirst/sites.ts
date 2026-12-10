// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Land-first attractor sites (M2 §6.5.1 step 5b, Amendment 24; §6.5.4, §6.5.6, §6.8 `noxious`). After the mains and the
// quays and before the split, every attractor that is a site is fixed on a main, a quay or the plaza boundary (no other
// street exists yet):
//  - secondary markets reserve an irregular convex polygon of 600–1 500 m² fronting a main (the split excludes it);
//  - civic and noxious rules each get a site point (claimed after the partition, step 10);
//  - the quay head is the quay point where the main street nearest the market meets the quay.
// The cathedral rule's point is fixed once the step 7 reserves exist (`cathedralSite`).
import { streamFor } from "@burgwright/core";
import type { WaterBody } from "@burgwright/core";
import { qVec, qPolygon } from "@burgwright/core/geom";
import { areaCentroid, distPointSegment, pointInPolygon, polygonArea, polygonsOverlap, polylineIntersectsPolygonInterior } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import type { CultureProfile } from "../../culture/index.ts";
import { insetReserve } from "../markets.ts";
import { LF_WIDTH, MAINS_CITY_POPULATION, MARKET_AREA, MARKET_AREA_MEDIAN, MARKET_REACH_M, MARKET_SPACING, MARKET_SPACING_MIN, MARKET_WATER_REACH, extraMarkets } from "../../tuning.ts";
import { attractorSpec } from "../landvalue/index.ts";
import type { AttractorSource } from "../landvalue/index.ts";
import type { Site } from "../site.ts";
import type { Footprint } from "./footprint.ts";
import type { Main } from "./mains.ts";
import type { Reserves } from "./reserves.ts";

type CivicRule = CultureProfile["civic"][number];
type NoxRule = CultureProfile["noxious"][number];

export interface SiteMarket { goods: string; name: string; poly: Polygon; at: Vec }
export interface CivicSite { rule: CivicRule; at: Vec }
export interface NoxiousSite { rule: NoxRule; at: Vec }
export interface Sites {
  markets: SiteMarket[];
  civic: CivicSite[];
  noxious: NoxiousSite[];
  quayHead: Vec | null;
  /** Gate positions (approach main starts) and the dry banks either side of a water-crossing main. */
  gates: Vec[];
  bridgeHeads: Vec[];
  /** Rules/kinds with no place: logged at INFO by the caller. */
  skipped: { what: string; why: string }[];
  /** Civic rules that wait for the cathedral reserve (step 7). */
  pending: CivicRule[];
}

export interface SitesInput {
  site: Site;
  fp: Footprint;
  plaza: Polygon;
  market: Vec;
  citadel: Polygon | null;
  mains: readonly Main[];
  quays: readonly (readonly Vec[])[];
  quayW: number;
  lanes: readonly (readonly Vec[])[];
  culture: CultureProfile;
  population: number;
  port: boolean;
  mint: boolean;
  /** The layer's `era.to` (1800 if absent). */
  year: number;
  rCore: number;
  seed: string;
  layer: string;
}

const dst = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const SAMPLE_M = 6;
/** Site points are at least this far apart (civic 25 m, noxious 30 m: one limit for all). */
const SITE_GAP_M = 30;
const GATE_INSET_M = [18, 48, 78, 110, 150];

interface Sample { p: Vec; t: Vec; quay: boolean; main: number; halfW: number }

function sampleLine(pl: readonly Vec[], step: number): { p: Vec; t: Vec }[] {
  const out: { p: Vec; t: Vec }[] = [];
  let carry = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, L = dst(a, b);
    if (L < 1e-9) continue;
    const t: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (let s = carry; s < L; s += step) out.push({ p: [a[0] + t[0] * s, a[1] + t[1] * s], t });
    carry = ((carry - L) % step + step) % step;
  }
  return out;
}

/** The point `d` metres along `pl` from its start and its direction there. */
function along(pl: readonly Vec[], d: number): { p: Vec; t: Vec } | null {
  let acc = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, L = dst(a, b);
    if (L < 1e-9) continue;
    if (acc + L >= d) { const s = d - acc; const t: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { p: [a[0] + t[0] * s, a[1] + t[1] * s], t }; }
    acc += L;
  }
  return null;
}

function distToRing(p: Vec, polys: readonly Polygon[]): number {
  let d = Infinity;
  for (const q of polys) for (const r of [q.outer, ...(q.holes ?? [])]) for (let i = 0; i < r.length; i++) d = Math.min(d, distPointSegment(p, r[i]!, r[(i + 1) % r.length]!));
  return d;
}

/** A secondary market's target area (FR-35): 600–3 000 m², median MARKET_AREA_MEDIAN, from the market's own stream (keyed by its index). */
export function marketTarget(seed: string, layer: string, idx: number): number {
  const u = streamFor(seed, layer, `market-area:${idx}`).float(0, 1);
  const [lo, hi] = MARKET_AREA, mid = MARKET_AREA_MEDIAN;
  return u < 0.5 ? lo + (mid - lo) * (2 * u) : mid + (hi - mid) * (2 * u - 1) * Math.sqrt(2 * u - 1);
}

function distToPaths(p: Vec, paths: readonly (readonly Vec[])[]): number {
  let d = Infinity;
  for (const pl of paths) for (let k = 1; k < pl.length; k++) d = Math.min(d, distPointSegment(p, pl[k - 1]!, pl[k]!));
  return d;
}

export function placeSites(inp: SitesInput): Sites {
  const { site, fp, plaza, market, culture: cu, population: P } = inp;
  const rng = streamFor(inp.seed, inp.layer, "sites");
  const inFp = (p: Vec): boolean => fp.polygon.some((q) => pointInPolygon(p, q));
  const depth = (p: Vec): number => (inFp(p) ? distToRing(p, fp.polygon) : -distToRing(p, fp.polygon));
  const roadW = LF_WIDTH.main[P >= MAINS_CITY_POPULATION ? 1 : 0];
  const waterCut = site.waterCut();
  const out: Sites = { markets: [], civic: [], noxious: [], quayHead: null, gates: [], bridgeHeads: [], skipped: [], pending: [] };

  // Street samples on mains (dry, inside the footprint) and quays.
  const lines: { pl: readonly Vec[]; quay: boolean; main: number; halfW: number }[] = [
    ...inp.mains.map((m) => ({ pl: m.path, quay: false, main: m.id, halfW: roadW / 2 })),
    ...inp.quays.map((q, i) => ({ pl: q, quay: true, main: -1 - i, halfW: inp.quayW / 2 })),
  ];
  const samples: Sample[] = [];
  for (const l of lines) for (const s of sampleLine(l.pl, SAMPLE_M)) {
    if (l.quay ? depth(s.p) < -30 : depth(s.p) < 8 || site.waterDist(s.p, 12) < 6) continue;
    samples.push({ p: s.p, t: s.t, quay: l.quay, main: l.main, halfW: l.halfW });
  }
  const streetPaths = [...inp.mains.map((m) => m.path), ...inp.quays, ...inp.lanes];

  // Gates (approach mains start at the outline) and bridge heads (the dry sample either side of water on a crossing main).
  const gates = inp.mains.filter((m) => m.kind === "approach").map((m) => m.path);
  out.gates = gates.map((g) => g[0]!);
  for (const m of inp.mains) {
    if (!m.crossesWater) continue;
    const sm = sampleLine(m.path, 3);
    for (let i = 1; i < sm.length; i++) {
      const w0 = site.waterDist(sm[i - 1]!.p, 2) <= 0.5, w1 = site.waterDist(sm[i]!.p, 2) <= 0.5;
      if (w0 !== w1) out.bridgeHeads.push(w0 ? sm[i]!.p : sm[i - 1]!.p);
    }
  }

  // Quay head: the quay point nearest the market that lies within 12 m of a main (else the nearest to any main).
  if (inp.port && inp.quays.length > 0) {
    let best: { p: Vec; d: number; dm: number } | null = null;
    for (const q of inp.quays) for (const s of sampleLine(q, 4)) {
      const dm = distToPaths(s.p, inp.mains.map((m) => m.path));
      const dp = dst(s.p, market);
      const score = dm <= 12 ? dp : 1e6 + dm;
      if (best === null || score < best.d) best = { p: s.p, d: score, dm };
    }
    if (best !== null) out.quayHead = best.p;
  }

  // ---- secondary markets (§6.5.4)
  const nMarkets = extraMarkets(P);
  const reservedPolys: Polygon[] = [];
  const centres: Vec[] = [market];
  let target = MARKET_AREA_MEDIAN;
  // Aim: MARKET_SPACING apart and within MARKET_REACH_M of the main market; the second pass relaxes both to MARKET_SPACING_MIN, any distance.
  let relaxed = false;
  const tryReserve = (s: Sample): { poly: Polygon; at: Vec } | null => {
    for (const side of [1, -1]) {
      const n: Vec = [-s.t[1] * side, s.t[0] * side];
      const off = s.halfW + 0.35;
      const F = Math.sqrt(target * 1.6);
      const j1 = rng.float(0.82, 1), j2 = rng.float(0.82, 1);
      const corner = (u: number, v: number): Vec => [s.p[0] + s.t[0] * u + n[0] * v, s.p[1] + s.t[1] * u + n[1] * v];
      const build = (D: number): Polygon => ({ outer: [corner(-F / 2, off), corner(F / 2, off), corner((F / 2) * j1, off + D), corner((-F / 2) * j2, off + D)] });
      let D = target / F;
      let poly = build(D);
      D *= target / polygonArea(poly);
      poly = build(D);
      // Step 33i: the lot is the reserve inset by 0.2 m (wire.ts), about 5% under at 600 m2: the reserve is grown so the lot reaches the target (band floor + 8 m2 at least).
      D *= Math.max(target, MARKET_AREA[0] + 8) / polygonArea(insetReserve(poly));
      poly = build(D);
      const a = polygonArea(insetReserve(poly));
      if (a < MARKET_AREA[0] || a > MARKET_AREA[1]) continue;
      const c = areaCentroid(poly);
      const pts: Vec[] = [...poly.outer, c, ...poly.outer.map((v, i) => { const w = poly.outer[(i + 1) % 4]!; return [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2] as Vec; })];
      if (pts.some((q) => depth(q) < 8 || site.waterDist(q, 12) < 4)) continue;
      if (distToRing(c, [plaza]) < 40 || pointInPolygon(c, plaza)) continue;
      if (inp.citadel !== null && (pointInPolygon(c, inp.citadel) || distToRing(c, [inp.citadel]) < 12)) continue;
      if (centres.some((q) => dst(q, c) < (relaxed ? MARKET_SPACING_MIN : MARKET_SPACING))) continue;
      if (!relaxed && dst(market, c) > MARKET_REACH_M) continue;
      // The reserve must not cut a street (its own main runs beside it, 0.35 m off).
      if (streetPaths.some((pl) => polylineIntersectsPolygonInterior(pl, poly))) continue;
      if (waterCut.some((w) => polygonsOverlap(w, poly))) continue;
      // Step 33i: the market's source is where its landmark is emitted (the centroid of the inset lot), so the rebuilt field matches exactly.
      return { poly, at: areaCentroid(insetReserve(poly)) };
    }
    return null;
  };
  const byMarket = (a: Sample, b: Sample): number => dst(a.p, market) - dst(b.p, market);
  const place = (cands: readonly Sample[], g: { goods: string; name: string }): boolean => {
    // Within reach of the main market first (the given candidates, then any main sample nearest the market), then anywhere.
    target = marketTarget(inp.seed, inp.layer, out.markets.length);
    const nearest = [...samples].sort(byMarket);
    for (const [pass, list] of [[false, cands], [false, nearest], [true, cands], [true, nearest]] as const) {
      relaxed = pass;
      for (const s of list) {
        const r = tryReserve(s);
        if (r === null) continue;
        out.markets.push({ goods: g.goods, name: g.name, poly: r.poly, at: r.at });
        reservedPolys.push(r.poly);
        centres.push(r.at);
        return true;
      }
    }
    return false;
  };
  const fish = cu.marketGoods.find((x) => x.goods === "fish");
  const rest = cu.marketGoods.filter((x) => x.goods !== "fish");
  let remaining = nMarkets, cycle = 0;
  if (remaining > 0 && fish !== undefined && site.water.bodies.length > 0) {
    // The waterfront first (samples within reach, quay edges first, nearest the market); a town whose mains lie farther
    // from water than that still gets its fish market, at the sample nearest the water.
    const wd = new Map(samples.map((x) => [x, site.waterDist(x.p, 3000)] as const));
    const reach = (x: Sample): boolean => wd.get(x)! <= MARKET_WATER_REACH - 25;
    const wet = [...samples].sort((a, b) => Number(reach(b)) - Number(reach(a)) || (reach(a) ? Number(b.quay) - Number(a.quay) || byMarket(a, b) : wd.get(a)! - wd.get(b)!));
    if (place(wet, fish)) remaining--;
  }
  const gateUsed = new Set<number>();
  while (remaining > 0 && rest.length > 0) {
    let placed = false;
    for (let gi = 0; gi < gates.length && !placed; gi++) {
      if (gateUsed.has(gi)) continue;
      const gp = gates[gi]![0]!;
      const cands = samples.filter((s) => dst(s.p, gp) <= 140).sort((a, b) => dst(a.p, gp) - dst(b.p, gp));
      if (place(cands, rest[cycle % rest.length]!)) { gateUsed.add(gi); cycle++; remaining--; placed = true; }
    }
    if (!placed) break;
  }
  while (remaining > 0 && rest.length > 0) {
    if (!place([...samples].sort(byMarket), rest[cycle % rest.length]!)) break;
    cycle++;
    remaining--;
  }
  if (remaining > 0) out.skipped.push({ what: "market", why: `${remaining} of ${nMarkets} secondary markets found no site` });

  // ---- civic and noxious site points
  const chosen: Vec[] = [];
  const farFromChosen = (p: Vec): boolean => chosen.every((q) => dst(q, p) >= SITE_GAP_M);
  const clearOfMarkets = (p: Vec): boolean => reservedPolys.every((r) => !pointInPolygon(p, r) && distToRing(p, [r]) >= 12);
  const ok = (p: Vec): boolean => farFromChosen(p) && clearOfMarkets(p);
  const take = (cands: readonly Vec[]): Vec | null => {
    for (const p of cands) if (ok(p)) { chosen.push(p); return p; }
    return null;
  };
  const gatePoints = (): Vec[] => GATE_INSET_M.flatMap((d) => gates.flatMap((g) => { const a = along(g, d); return a !== null && depth(a.p) >= 6 && site.waterDist(a.p, 12) >= 6 ? [a.p] : []; }));
  const plazaRing = (): Vec[] => {
    const ring = plaza.outer, pts: Vec[] = [];
    for (let i = 0; i < ring.length; i++) for (const s of sampleLine([ring[i]!, ring[(i + 1) % ring.length]!], 4)) pts.push(s.p);
    const base = pts.filter((p) => distToPaths(p, inp.mains.map((m) => m.path)) >= 14 && site.waterDist(p, 12) >= 6);
    const k = base.length === 0 ? 0 : rng.int(0, base.length - 1);
    return [...base.slice(k), ...base.slice(0, k)];
  };
  const sites = (rule: CivicRule): Vec[] => {
    const sp = samples.filter((s) => !s.quay || rule.site === "quay");
    switch (rule.site) {
      case "market": return plazaRing();
      case "cathedral": return [];
      case "gate": return gatePoints();
      case "quay": {
        const h = out.quayHead;
        return samples.filter((s) => s.quay && (h === null || dst(s.p, h) >= 20)).sort((a, b) => (h === null ? 0 : dst(a.p, h) - dst(b.p, h))).map((s) => s.p);
      }
      case "main-street": return sp.filter((s) => { const d = distToRing(s.p, [plaza]); return d >= 60 && d <= 200; }).sort((a, b) => Math.abs(distToRing(a.p, [plaza]) - 110) - Math.abs(distToRing(b.p, [plaza]) - 110)).map((s) => s.p);
      case "edge": return sp.filter((s) => depth(s.p) <= 60).sort((a, b) => Math.abs(depth(a.p) - 35) - Math.abs(depth(b.p) - 35)).map((s) => s.p);
      case "core": return rng.shuffle(sp.filter((s) => dst(s.p, market) <= 0.4 * inp.rCore && distToRing(s.p, [plaza]) >= 20).map((s) => s.p));
    }
  };
  for (const rule of cu.civic) {
    if (P < rule.minPopulation) continue;
    if (rule.minYear !== undefined && inp.year < rule.minYear) continue;
    const req = rule.requires ?? [];
    if (req.includes("port") && !inp.port) continue;
    if (req.includes("mint") && !inp.mint) continue;
    if (rule.site === "cathedral") { out.pending.push(rule); continue; }
    const at = take(sites(rule));
    if (at === null) out.skipped.push({ what: rule.type, why: "no site point" });
    else out.civic.push({ rule, at });
  }

  // Noxious trades: downstream bank where the river leaves the outline, else just inside a gate.
  const rivers = site.water.bodies.filter((w): w is WaterBody & { centreline: Vec[] } => w.type === "river" && w.centreline !== undefined);
  let exit: Vec | null = null;
  {
    let bd = Infinity;
    for (const r of rivers) {
      const cl = r.centreline as Vec[];
      let last = -1;
      for (let i = 0; i < cl.length; i++) if (inFp(cl[i]!)) last = i;
      if (last < 0) continue;
      const d = dst(cl[last]!, market);
      if (d < bd) { bd = d; exit = cl[last]!; }
    }
  }
  const downstream = (): Vec[] => {
    if (exit === null) return [];
    const e = exit;
    return samples.filter((s) => depth(s.p) <= 80 && site.waterDist(s.p, 120) <= 120).sort((a, b) => dst(a.p, e) - dst(b.p, e)).slice(0, 60).map((s) => s.p);
  };
  for (const rule of cu.noxious) {
    if (P < rule.minPopulation) continue;
    let at = rule.site === "downstream" ? take(downstream()) : null;
    at ??= take(gatePoints());
    if (at === null) out.skipped.push({ what: rule.kind, why: "no site point" });
    else out.noxious.push({ rule, at });
  }
  return out;
}

/**
 * The cathedral rule's point (§6.5.6): the street point nearest the major worship's reserve (step 7), at least
 * SITE_GAP_M from the other points. Returns the sites with `pending` resolved.
 */
export function cathedralSite(sites: Sites, reserves: Reserves, streets: readonly { pl: readonly Vec[] }[]): void {
  const cat = reserves.blocks.find((b) => b.kind === "church" && b.church === "cathedral");
  const taken = [...sites.civic.map((c) => c.at), ...sites.noxious.map((n) => n.at)];
  for (const rule of sites.pending) {
    if (cat === undefined) continue;
    let best: { p: Vec; d: number } | null = null;
    for (const st of streets) for (const s of sampleLine(st.pl, 4)) {
      if (taken.some((q) => dst(q, s.p) < SITE_GAP_M)) continue;
      const d = distToRing(s.p, [cat.polygon]);
      if (best === null || d < best.d) best = { p: s.p, d };
    }
    if (best === null || best.d > 30) { sites.skipped.push({ what: rule.type, why: "no frontage by the cathedral reserve" }); continue; }
    sites.civic.push({ rule, at: best.p });
    taken.push(best.p);
  }
  sites.pending = [];
}

/** Land-value sources (§6.5.8) of the sites and what the pass has placed so far. */
function siteSourcesRaw(s: Sites, o: { market: Vec; citadel: Polygon | null; quays: readonly (readonly Vec[])[]; reserves: Reserves }): AttractorSource[] {
  const src: AttractorSource[] = [{ type: "market-main", id: "market", at: o.market }];
  if (o.citadel !== null) src.push({ type: "castle", id: "castle", at: areaCentroid(o.citadel) });
  s.gates.forEach((p, i) => src.push({ type: "gate", id: `g${i}`, at: p }));
  s.bridgeHeads.forEach((p, i) => src.push({ type: "bridgehead", id: `b${i}`, at: p }));
  o.quays.forEach((q, i) => src.push({ type: "quay", id: `q${i}`, line: [...q] }));
  if (s.quayHead !== null) src.push({ type: "quay-head", id: "qh", at: s.quayHead });
  s.markets.forEach((m, i) => src.push({ type: "market-secondary", id: `m${i}`, at: m.at, goods: m.goods }));
  for (const c of s.civic) if (attractorSpec(c.rule.type) !== undefined) src.push({ type: c.rule.type, id: `c:${c.rule.type}`, at: c.at });
  for (const n of s.noxious) if (attractorSpec(n.rule.kind) !== undefined) src.push({ type: n.rule.kind, id: `n:${n.rule.kind}`, at: n.at });
  for (const b of o.reserves.blocks) {
    if (b.kind === "park") src.push({ type: "park", id: `p:${b.id}`, area: b.polygon });
    if (b.kind === "church" && b.church === "cathedral") src.push({ type: "cathedral", id: `k:${b.id}`, at: areaCentroid(b.polygon) });
  }
  return src;
}

/** Every attractor source on the model grid (0.1 m), so generation and the emitted entities share coordinates (Step 30b3). */
export function siteSources(s: Sites, o: { market: Vec; citadel: Polygon | null; quays: readonly (readonly Vec[])[]; reserves: Reserves }): AttractorSource[] {
  return siteSourcesRaw(s, o).map((x) => {
    const r: AttractorSource = { ...x };
    if (x.at !== undefined) r.at = qVec(x.at);
    if (x.line !== undefined) r.line = x.line.map(qVec);
    if (x.area !== undefined) r.area = qPolygon(x.area);
    return r;
  });
}
