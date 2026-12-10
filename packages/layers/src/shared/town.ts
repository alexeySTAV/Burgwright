// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The shared second half of the organic strategies (M2 FR-31…FR-38): quays, walls and gates, extra
// bridges, blocks and lots, inside-out pruning to the size target, the shantytown, lot uses,
// landmarks (market, church or cathedral, parish churches, castle), districts, and the entities.
import type { District, Gate, Landmark, LayerContext, LayerOutput, Rng, StreetEdge, StreetNode, Wall } from "@burgwright/core";
import { streamFor } from "@burgwright/core";
import { areaCentroid, dist, distPolylineRing, isSimplePolygon, pointInPolygon, polygonArea, polygonsOverlap, polylineIntersectsPolygonInterior, qPolygon, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { difference, intersectionArea } from "../geom2/boolean.ts";
import { bufferPolyline, grow } from "../geom2/buffer.ts";
import { fail, phase, checkAbort } from "../robust.ts";
import type { AttemptFailure } from "../robust.ts";
import type { SizePlan } from "../size/model.ts";
import { LOT_DIMS, extraMarkets, PARISH_POPULATION, WEALTH_BONUS, SUBURB_ARM_RCORE, SPARSE_NEIGHBOURS, SUBURB_SHARE, STUB_LOT_SHARE, STUB_FLOOR, LOT_SELECT_BIAS, INFILL_OVER, CIVIC_COVER_CAP } from "../tuning.ts";
import { drawHousehold, hasShop } from "./households.ts";
import type { MarketPlacement } from "./markets.ts";
import { claimNoxious, placeCivic } from "./civic.ts";
import type { CivicPlacement } from "./civic.ts";
import { assemble } from "./assemble.ts";
import { dropOrphanCrossings, splitAtRadius } from "./approach.ts";
import { computeBlocks } from "./blocks.ts";
import type { CultureProfile } from "../culture/index.ts";
import { addDemandBridges, applyNavigation } from "./crossings.ts";
import { addSpines } from "./spines.ts";
import { districtsFromLots } from "./districts.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import { footprintIn } from "./landmarks.ts";
import { subdivide } from "./lots.ts";
import type { LotDims, LotOut } from "./lots.ts";
import type { Obstacles } from "./obstacles.ts";
import { pruneStreets } from "./prune.ts";
import { pruneUnserved } from "./served.ts";
import { infill } from "./infill.ts";
import { buildQuays } from "./quays.ts";
import type { Site } from "./site.ts";
import { tightWallRing, gatesAndCuts, removeIsland, wallLines, fieldMainStubs, dropStubs } from "./walls.ts";
import type { Envelope } from "./envelope.ts";
import type { WallLine } from "./walls.ts";
import { OUTLINE_CLOSE_M, chainWalls, outlineMaskOf, maskDepthFn } from "./outline.ts";
import { absorbOrphans, retagCorners, tidyLots, tidyPolys } from "./landfirst/wire.ts";
import { repairLandFirst } from "./landfirst/repair.ts";
import type { WiredLots } from "./landfirst/wire.ts";
import type { Sites } from "./landfirst/sites.ts";
import { attractorSpec, buildLandValueField } from "./landvalue/index.ts";
import type { AttractorSource, FieldContext } from "./landvalue/index.ts";
import type { LandValueField } from "./landvalue/index.ts";

/** Back-court plots (§6.5.5): minimum plot depth (m) and the era-scaled probability p(era.to) (Alexey 2026-12-09). */
export const BACKCOURT_MIN_DEPTH_M = 28;
export function backCourtP(year: number | undefined): number {
  const y = year ?? 1800;
  return y <= 1450 ? 0 : y <= 1600 ? (0.1 * (y - 1450)) / 150 : y <= 1750 ? 0.1 + (0.2 * (y - 1600)) / 150 : 0.3;
}
/** A lot's depth: the farthest vertex from its frontage street's kerb (m). */
function lotDepth(poly: Polygon, e: GEdge): number {
  let best = 0;
  for (const v of poly.outer) {
    let d = Infinity;
    for (let k = 1; k < e.path.length; k++) {
      const a = e.path[k - 1]!, b = e.path[k]!, dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const t = L2 > 0 ? Math.min(1, Math.max(0, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / L2)) : 0;
      d = Math.min(d, Math.sqrt((v[0] - a[0] - t * dx) ** 2 + (v[1] - a[1] - t * dy) ** 2));
    }
    best = Math.max(best, d - e.width / 2);
  }
  return best;
}

export interface TownPlan {
  size: SizePlan;
  population: number;
  market: Vec;
  marketNode: number;
  plaza: Polygon | null;
  temple: { poly: Polygon; type: "church" | "cathedral" } | null;
  /** The culture profile landmark types and names come from (§6.8). */
  culture: CultureProfile;
  citadel: { poly: Polygon; inside: boolean; central?: boolean } | null;
  coreRadius: number;
  /** Beyond this distance from the market, highways carry no lots (only the shantytown). */
  growthRadius: number;
  /** The compact envelope (amendment 1): core = inside, suburbs = along approaches just outside. */
  envelope: Envelope;
  walled: boolean;
  shanty: boolean;
  port: boolean;
  /** A capital (great rivers may be bridged). */
  capital?: boolean;
  /** The layer has a mint (default false; the planner sets it from capital). */
  mint?: boolean;
  reserved: Obstacles;
  /** Polygons reserved from blocks (plaza, temple, citadel), already grown as needed. */
  reservedPolys: Polygon[];
  rng(...path: (string | number)[]): Rng;
  /** Growth clearance from water (m), for extra bridges. */
  clearance: number;
  /** The wall ring to use instead of the convex ring round the kept lots. */
  wallRing?: Vec[];
  /** District use for a block, or null for the default rules. */
  blockUse?(centroid: Vec): string | null;
  /** Inside the town for the spines' far-bank continuation; default the core envelope. */
  inTown?(p: Vec): boolean;
  /** Land-first (§6.5.1, Amendment 20, Step 28e): the wired blocks and lots, the core test (footprint or wall ring)
   *  and the gate-market sites of an unwalled town. When set, quays, blocks, lots and selection come from here. */
  lf?: { wired: WiredLots; inCore(p: Vec): boolean; gateSites: Vec[]; fieldEnds?: { p: Vec; d: Vec; cut: boolean }[]; sites: Sites | null; field: LandValueField | null; fieldCtx?: FieldContext | null };
}

const STREET_NAMES = ["High Street", "Bridge Street", "Church Street", "Market Street", "Castle Street", "Mill Street", "Fore Street", "Broad Street",
  "Silver Street", "Sheep Street", "Tanners Row", "Fish Row", "Water Lane", "Friar Lane", "Pudding Lane", "Cheapside", "Shambles", "Goose Lane",
  "Cornhill", "Pepper Lane", "Smith Street", "Wool Street", "Gold Street", "Horse Fair", "Hay Lane", "Priory Lane", "Kings Street", "Queen Street"];

export function finishTown(ctx: LayerContext, site: Site, g: StreetGraph, plan: TownPlan): LayerOutput | AttemptFailure {
  const rng = plan.rng;
  const { size } = plan;
  // Quays first: lots behind them front the quay, and the wall stays open there.
  if (plan.port && plan.lf === undefined) {
    const q = buildQuays(g, site, plan.market, plan.population, plan.reserved, plan.marketNode);
    if (q.length === 0) return fail("port: no quayable bank near the market");
    phase(ctx, "quays", { edges: q.length, live: q.filter((id) => g.edges[id]!.alive).length });
  }
  dropOrphanCrossings(g);
  {
    const dbg = (m: string, f: Record<string, unknown>): void => ctx.log.debug(m, { layer: ctx.layer.id, ...f });
    const LFw = plan.lf?.wired;
    const d = addDemandBridges(g, site, { population: plan.population, capital: plan.capital === true, marketNode: plan.marketNode, market: plan.market, citadel: plan.citadel !== null ? plan.citadel.poly.outer[0] ?? null : null, radius: plan.growthRadius, clearance: plan.clearance, debug: dbg, ...(LFw !== undefined ? { stubOk: (st: readonly Vec[]) => !LFw.lots.some((l) => polylineIntersectsPolygonInterior(st, l.poly)) } : {}) });
    const nav = applyNavigation(g, site, plan.population, dbg);
    phase(ctx, "demand bridges", { ...d, navigation: nav });
  }
  phase(ctx, "bridges+quays", {});
  // Spines (§6.5.7) once the extra bridges are in.
  let castleNode: number | null = null;
  {
    const sp = addSpines(g, { market: plan.market, marketNode: plan.marketNode, culture: plan.culture, inTown: plan.inTown ?? ((p) => plan.envelope.rho(p) <= 1), citadel: plan.citadel?.poly ?? null, debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
    phase(ctx, "spines", { ...sp });
    castleNode = sp.citadelNode ?? null;
  }
  checkAbort(ctx.signal);
  const waterCut = site.waterCut();
  const coreDepth = LOT_DIMS.core.depth[1];
  const subDepth = LOT_DIMS.suburb.depth[1];
  // Walls from the core blocks of a provisional subdivision.
  const env = plan.envelope;
  const dropped = new Set<number>();
  // Suburb ribbons are kept to 60% of the nominal arm: long thin tails ruin overall compactness (city s15).
  const armM = 0.6 * SUBURB_ARM_RCORE * env.rCore;
  // Wealth (§6.5.5): a frontage point's wealth from its distance to the market plus bonuses; noise from a
  // stream keyed by the segment (edge, 20 m cell), never by draw order.
  const plazaR = plan.plaza !== null ? Math.max(...plan.plaza.outer.map((v) => dist(v, plan.market))) : 0;
  const noiseCache = new Map<string, number>();
  const wealthOf = (p: Vec, e: GEdge, cell: number): number => {
    // Land-first towns (§6.5.5, Amendment 24): W from the land-value field, noise from the edge's stream, suburb clamp.
    const fld = plan.lf?.field ?? null;
    if (fld !== null) {
      const fe = { class: e.cls, ...(e.role === "main" || e.role === "plaza" ? { tags: { role: e.role } } : {}) } as unknown as StreetEdge;
      const key = `${e.id}:${cell}`;
      let nz = noiseCache.get(key);
      if (nz === undefined) { nz = rng("wealth", e.id, cell).float(-0.05, 0.05); noiseCache.set(key, nz); }
      let w = Math.min(1, Math.max(0, fld.frontage(p, fe).W + nz));
      if (!plan.lf!.inCore(p)) w = Math.min(w * 0.6, 0.5);
      return Math.round(w * 100) / 100;
    }
    const base = Math.max(0, 1 - dist(p, plan.market) / plan.coreRadius);
    // base^1.5 as base·√base on purpose (IEEE-exact, engine-independent; det.ts `pow` is still a stub).
    let w = base * Math.sqrt(base);
    if (dist(p, plan.market) <= plazaR + 25) w += WEALTH_BONUS.market;
    if (e.role === "approach" || e.role === "main") w += WEALTH_BONUS.street;
    if (plan.port && e.role === "quay") w += WEALTH_BONUS.waterfront;
    const key = `${e.id}:${cell}`;
    let nz = noiseCache.get(key);
    if (nz === undefined) { nz = rng("wealth", e.id, cell).float(-0.05, 0.05); noiseCache.set(key, nz); }
    w = Math.min(1, Math.max(0, w + nz));
    if (plan.lf !== undefined ? !plan.lf.inCore(p) : env.rho(p) > 1) w = Math.min(w * 0.6, 0.5);
    return Math.round(w * 100) / 100;
  };
  const LF = plan.lf;
  let blocks: Polygon[];
  let lots: LotOut[];
  let kept: number[];
  let yards: number[];
  let shanty: LotOut[] = [];
  let walls: WallLine[] = [];
  let coreArea: Polygon[] = [];
  let maxD = 0;
  const nonResSlots = Math.max(0, size.nonResidential - (plan.temple !== null ? 1 : 0));
  const K = Math.round(LOT_SELECT_BIAS * size.residential) + nonResSlots;
  if (LF !== undefined) {
    // Land-first: blocks and lots come wired (§6.5.1 steps 3–9); the wall ring is drawn from the footprint (FR-33).
    blocks = [...LF.wired.blocks];
    lots = [...LF.wired.lots];
    if (plan.walled) {
      const ring = plan.wallRing ?? [];
      walls = wallLines(ring, site, g.live().filter((e) => e.crossing !== undefined).map((e) => e.path));
      if (walls.length === 0) return fail("walls: no wall line around the core");
      const stubs = fieldMainStubs(g, walls, LF.fieldEnds ?? []);
      gatesAndCuts(g, walls, plan.marketNode);
      dropStubs(g, stubs);
      coreArea = ring.length >= 3 ? [{ outer: ring }] : [];
    }
    // Spines, bridges and gates split edges: every lot is re-fronted on a live edge; a lot the wall crosses, or with no
    // street left, is dropped (logged).
    const wallPaths = walls.map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path));
    let lost = 0, refronted = 0, trimmed = 0;
    const orphans: LotOut[] = [];
    const wallBands = wallPaths.flatMap((wp) => bufferPolyline(wp, 3.5));
    lots = lots.filter((l) => {
      // The castle esplanade lies round its own wall: the town wall may run through it (an edge castle on the wall line).
      if (LF.wired.kind.get(l.poly) !== "esplanade" && wallPaths.some((wp) => polylineIntersectsPolygonInterior(wp, l.poly) || distPolylineRing(wp, l.poly.outer) < 3.5)) {
        // Block conservation (Amendment 22): a lot the wall corridor touches is trimmed to its largest piece clear of the wall,
        // not dropped (the whole block's land would otherwise end as gap yards in no district).
        const old = l.poly, A0 = polygonArea(old);
        let best: Polygon | null = null;
        for (const pc of difference(old, ...wallBands)) if (pc.holes === undefined || pc.holes.length === 0) if (isSimplePolygon(pc) && (best === null || polygonArea(pc) > polygonArea(best))) best = pc;
        if (best === null || polygonArea(best) < Math.max(40, 0.25 * A0)) { lost++; return false; }
        const kd = LF.wired.kind.get(old), ch = LF.wired.church.get(old);
        if (kd !== undefined) LF.wired.kind.set(best, kd);
        if (ch !== undefined) LF.wired.church.set(best, ch);
        const mk0 = LF.wired.markets.get(old);
        if (mk0 !== undefined) LF.wired.markets.set(best, mk0);
        l.poly = best;
        l.at = best.outer[0]!;
        trimmed++;
      }
      const e = g.edges[l.edge]!;
      if (e.alive && frontsOn(e, l.poly)) return true;
      let alt: GEdge | null = null;
      for (const v of [l.at, ...l.poly.outer]) {
        const ne = g.nearestEdge(v, 14, (x) => x.crossing === undefined && frontsOn(x, l.poly));
        if (ne !== null) { alt = ne.e; break; }
      }
      if (alt === null) {
        if (e.alive && distPolylineRing(e.path, l.poly.outer) <= e.width / 2 + 0.9) return true;
        // No street left within reach: the lot's land goes to a neighbour of its block (FR-32 freed land).
        orphans.push(l);
        return false;
      }
      l.edge = alt.id;
      refronted++;
      return true;
    });
    const absorbed = absorbOrphans(orphans, lots);
    phase(ctx, "land-first lots", { lots: lots.length, lost, trimmed, refronted, walls: walls.length, orphans: orphans.length, absorbed });
    const kindOf = (l: LotOut) => LF.wired.kind.get(l.poly);
    kept = lots.map((_, i) => i).filter((i) => lots[i]!.kind === "strip" && kindOf(lots[i]!) !== "shanty");
    yards = lots.map((_, i) => i).filter((i) => lots[i]!.kind === "yard");
    shanty = lots.filter((l) => kindOf(l) === "shanty");
    for (const l of shanty) l.wealth = Math.min(wealthOf(areaCentroid(l.poly), g.edges[l.edge]!, 0), 0.1);
  } else {
  splitAtRadius(g, plan.market, plan.growthRadius);
  // Highways beyond the growth radius only get blocks when a shantytown will line them.
  const farHighway = (e: GEdge): boolean => e.cls === "highway" && e.path.every((p) => dist(p, plan.market) > plan.growthRadius - 2);
  blocks = computeBlocks(g, { depthFor: (e) => (e.role === "plaza" || (farHighway(e) && !plan.shanty) ? 0 : Math.max(coreDepth, subDepth)), cuts: [...plan.reservedPolys], cutValid: waterCut, frame: ctx.frame });
  phase(ctx, "blocks", { blocks: blocks.length });
  checkAbort(ctx.signal);
  const dims = (e: GEdge, at: Vec): LotDims | null => {
    if (e.role === "plaza") return null;
    if (e.role === "quay") return { width: [8, 14], depth: [15, 30] };
    // Outside the envelope, lots only along approach roads, at most an arm's length (amendment 1).
    if (env.beyond(at) > 0 && (!(e.role === "approach" || e.role === "main") || env.beyond(at) > armM)) return null;
    return env.rho(at) <= 1 ? { width: LOT_DIMS.core.width, depth: LOT_DIMS.core.depth, fillTo: 60 } : { width: LOT_DIMS.suburb.width, depth: LOT_DIMS.suburb.depth };
  };
  lots = subdivide(g, blocks, dims, (i) => rng("lots", i), true);
  phase(ctx, "lots", { candidates: lots.length });
  // Inside-out selection of the strip lots up to the size target.
  // Prune by normalized Euclidean distance ρ = d / r(θ) plus noise ≤ 0.05 (never graph distance); a
  // port keeps its quay frontage first; suburb lots (outside the envelope) at most SUBURB_SHARE.
  const noise = rng("prune");
  const key = new Map(lots.map((l, i) => [i, env.rho(areaCentroid(l.poly)) + noise.float(0, 0.05)]));
  const onQuay = (i: number): boolean => g.edges[lots[i]!.edge]!.role === "quay";
  const select = (usable: (i: number) => boolean): number[] => {
    const strips = lots.map((l, i) => i).filter((i) => lots[i]!.kind === "strip" && usable(i));
    const order = strips.sort((x, y) => Number(onQuay(y)) - Number(onQuay(x)) || key.get(x)! - key.get(y)! || x - y);
    const suburbCap = Math.floor(SUBURB_SHARE * K);
    const out: number[] = [];
    let suburbs = 0;
    // Suburb lots must lie within one arm (SUBURB_ARM_RCORE · R_core) of a selected core lot (grid of 100 m cells).
    const coreGrid = new Map<string, Vec[]>();
    const reach = Math.ceil(armM / 100);
    const nearCore = (c: Vec): boolean => {
      const cx = Math.floor(c[0] / 100), cy = Math.floor(c[1] / 100);
      for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) for (const q of coreGrid.get(`${cx + dx},${cy + dy}`) ?? []) if (dist(q, c) <= armM) return true;
      return false;
    };
    for (const i of order) {
      if (out.length >= K) break;
      const c = areaCentroid(lots[i]!.poly);
      const sub = env.beyond(c) > 0 && !onQuay(i);
      if (sub && (suburbs >= suburbCap || !nearCore(c))) continue;
      if (sub) suburbs++;
      else { const k = `${Math.floor(c[0] / 100)},${Math.floor(c[1] / 100)}`; (coreGrid.get(k) ?? coreGrid.set(k, []).get(k)!).push(c); }
      out.push(i);
    }
    return out;
  };
  // Smoothing (amendment 1: compact cores): lots with fewer than SPARSE_NEIGHBOURS kept lots within 50 m
  // (comb tips, strays) are dropped and the selection re-run a few times, so the boundary stays tidy.
  const selectSmooth = (usable: (i: number) => boolean): number[] => {
    const banned = new Set<number>();
    let out = select(usable);
    const cent = lots.map((l) => areaCentroid(l.poly));
    for (let it = 0; it < 6; it++) {
      const cell = 50;
      const grid = new Map<string, number[]>();
      for (const i of out) { const k = `${Math.floor(cent[i]![0] / cell)},${Math.floor(cent[i]![1] / cell)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); }
      let dropped = 0;
      for (const i of out) {
        if (onQuay(i)) continue;
        const cx = Math.floor(cent[i]![0] / cell), cy = Math.floor(cent[i]![1] / cell);
        let n = 0;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of grid.get(`${cx + dx},${cy + dy}`) ?? []) if (j !== i && dist(cent[i]!, cent[j]!) <= cell) n++;
        if (n < SPARSE_NEIGHBOURS) { banned.add(i); dropped++; }
      }
      if (dropped === 0) break;
      out = select((i) => usable(i) && !banned.has(i));
    }
    return out;
  };
  kept = selectSmooth(() => true);
  if (kept.length < K) return fail(`only ${kept.length} of ${K} lots fit (grow further)`);
  // Walls (FR-33, Amendments 1, 19): a ring 15 m outside the closed outline of the kept core lots (plus a
  // citadel at the edge), never following suburb arms. Streets crossing it get gates, lanes are cut back;
  // lots that the wall crosses or whose street was cut are dropped and the selection re-run.
  if (plan.walled) {
    // Tight round the core (FR-33, Amendment 19): the town outline of the core lots, grown by 15 m.
    const core = kept.filter((i) => env.beyond(areaCentroid(lots[i]!.poly)) <= 0).map((i) => lots[i]!.poly);
    if (plan.citadel !== null && !plan.citadel.inside) core.push(plan.citadel.poly);
    const ring = plan.wallRing ?? tightWallRing(core, plan.market, 15, OUTLINE_CLOSE_M, rng("wall"));
    walls = wallLines(ring, site, g.live().filter((e) => e.crossing !== undefined).map((e) => e.path));
    if (walls.length === 0) return fail("walls: no wall line around the core");
    gatesAndCuts(g, walls, plan.marketNode);
    coreArea = ring.length >= 3 ? [{ outer: ring }] : [];
    const wallPaths = walls.map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path));
    const ok = new Map<number, boolean>();
    lots.forEach((l, i) => {
      // Re-front the lot on a live edge (splits changed ids); drop it if none or if the wall is near.
      let e = g.edges[l.edge]!;
      if (!e.alive || !frontsOn(e, l.poly)) {
        let alt: GEdge | null = null;
        for (const v of l.poly.outer) {
          const ne = g.nearestEdge(v, 12, (x) => x.crossing === undefined && x.role !== "plaza");
          if (ne !== null && frontsOn(ne.e, l.poly)) { alt = ne.e; break; }
        }
        if (alt === null) { ok.set(i, false); return; }
        l.edge = alt.id;
        e = alt;
      }
      ok.set(i, !wallPaths.some((wp) => polylineIntersectsPolygonInterior(wp, l.poly) || distPolylineRing(wp, l.poly.outer) < 3.5));
    });
    kept = selectSmooth((i) => ok.get(i) === true);
    if (kept.length < Math.ceil(0.9 * K)) return fail(`only ${kept.length} of ${K} lots fit inside and around the wall`);
    for (const [i, v] of ok) if (!v) dropped.add(i);
    phase(ctx, "walls", { lines: walls.length, kept: kept.length });
  }
  maxD = Math.max(...kept.map((i) => dist(areaCentroid(lots[i]!.poly), plan.market)));
  const keptEdges = new Set(kept.map((i) => lots[i]!.edge));
  yards = lots.map((l, i) => i).filter((i) => lots[i]!.kind === "yard" && !dropped.has(i) && g.edges[lots[i]!.edge]!.alive && (plan.lf?.wired.kind.get(lots[i]!.poly) === "esplanade" || (keptEdges.has(lots[i]!.edge) && dist(areaCentroid(lots[i]!.poly), plan.market) <= maxD)));
  // Shantytown: small lots along the approach roads beyond the kept town.
  if (plan.shanty && size.shanty > 0) {
    const taken = [...kept, ...yards].map((i) => lots[i]!);
    // By block: the filter below only compares lots of one block (same result, no all-pairs scan).
    const takenBy = new Map<number, LotOut[]>();
    for (const t of taken) (takenBy.get(t.block) ?? takenBy.set(t.block, []).get(t.block)!).push(t);
    const sub = subdivide(g, blocks, (e, at) => ((e.role === "approach" || e.role === "main") && e.crossing === undefined && env.beyond(at) > 0
      ? { width: LOT_DIMS.shanty.width, depth: LOT_DIMS.shanty.depth } : null), (i) => rng("shanty", i), false)
      .filter((l) => !(takenBy.get(l.block) ?? []).some((t) => polygonsOverlap(t.poly, l.poly) && intersectionArea(t.poly, l.poly) > 0.2));
    const sorder = sub.map((l, i) => i).sort((x, y) => dist(areaCentroid(sub[x]!.poly), plan.market) - dist(areaCentroid(sub[y]!.poly), plan.market) || x - y);
    shanty = sorder.slice(0, size.shanty).map((i) => sub[i]!);
    phase(ctx, "shanty", { candidates: sub.length, wanted: size.shanty, maxD: Math.round(maxD) });
    if (shanty.length < Math.ceil(0.9 * size.shanty)) return fail(`only ${shanty.length} of ${size.shanty} shantytown lots fit`);
  }
  // Prune streets that carry no lots and have no through role.
  for (const l of shanty) l.wealth = Math.min(wealthOf(areaCentroid(l.poly), g.edges[l.edge]!, 0), 0.1);
  }
  const isCore = (p: Vec): boolean => (plan.walled ? coreArea.some((c) => pointInPolygon(p, c)) : LF !== undefined ? LF.inCore(p) : env.rho(p) <= 1);
  let allLots: LotOut[] = [...kept.map((i) => lots[i]!), ...yards.map((i) => lots[i]!), ...shanty];
  const used = new Set(allLots.map((l) => l.edge));
  // Plaza, temple and castle: their own blocks (and lots for plaza and temple).
  const extraBlocks: Polygon[] = [];
  const special: { kind: "plaza" | "temple" | "castle"; block: number; edge: number | null }[] = [];
  const frontEdge = (p: Polygon): GEdge | null => {
    let best: { e: GEdge; d: number } | null = null;
    for (const e of g.live()) {
      if (e.crossing !== undefined) continue;
      const d = distRing(e.path, p) - e.width / 2;
      if (best === null || d < best.d - 1e-9) best = { e, d };
    }
    return best !== null && best.d <= 0.9 ? best.e : null;
  };
  if (plan.plaza !== null) {
    const e = frontEdge(plan.plaza);
    if (e === null) return fail("the plaza has no frontage");
    extraBlocks.push(plan.plaza);
    special.push({ kind: "plaza", block: blocks.length + extraBlocks.length - 1, edge: e.id });
    used.add(e.id);
  }
  if (plan.temple !== null) {
    const e = frontEdge(plan.temple.poly);
    if (e === null) return fail("the church site has no frontage");
    extraBlocks.push(plan.temple.poly);
    special.push({ kind: "temple", block: blocks.length + extraBlocks.length - 1, edge: e.id });
    used.add(e.id);
  }
  if (plan.citadel !== null) {
    extraBlocks.push(plan.citadel.poly);
    special.push({ kind: "castle", block: blocks.length + extraBlocks.length - 1, edge: null });
  }
  // Streets beyond the kept town that carry no lots go, then dead ends (streets-first only: land-first relies on the
  // served pass, §6.5.1 step 9).
  if (LF === undefined) {
  const rhoMax = Math.max(...allLots.map((l) => env.rho(areaCentroid(l.poly))));
  const before = new Set(g.live().map((e) => e.id));
  for (const e of g.live()) {
    if (used.has(e.id) || ["approach", "main", "crossing", "quay", "plaza"].includes(e.role)) continue;
    if (env.rho(e.path[Math.floor(e.path.length / 2)]!) > rhoMax + 0.03) g.kill(e.id);
  }
  removeIsland(g, plan.marketNode);
  // If that cut off a street that carries lots, undo it.
  if ([...used].some((id) => !g.edges[id]!.alive)) {
    for (const id of before) g.revive(id);
    // A street that carries lots but cannot reach the town (e.g. a quay piece whose link was blocked)
    // is removed together with its lots, never left as a disconnected component (INV-07).
    const live0 = new Set(g.live().map((e) => e.id));
    removeIsland(g, plan.marketNode);
    const dead = new Set([...live0].filter((id) => !g.edges[id]!.alive));
    if (dead.size > 0) {
      kept = kept.filter((i) => !dead.has(lots[i]!.edge));
      allLots = allLots.filter((l) => !dead.has(l.edge));
      shanty = shanty.filter((l) => !dead.has(l.edge));
      for (const id of dead) used.delete(id);
    }
  }
  pruneStreets(g, used, new Set(["approach", "main", "crossing", "quay", "plaza"]));
  }
  dropOrphanCrossings(g);
  // Wealth (§6.5.5): plots of the series walk carry their slot's wealth and household; ribbons, infill and the rest take
  // their wealth from the field at the lot's frontage (replot.ts is retired, Step 29c2).
  const keptLots0 = kept.map((i) => lots[i]!);
  for (const l of keptLots0) if (l.wealth === undefined) l.wealth = wealthOf(areaCentroid(l.poly), g.edges[l.edge]!, 0);
  let keptLots = keptLots0;
  const keptSet = new Set(kept.map((i) => lots[i]!));
  allLots = [...keptLots, ...allLots.filter((l) => !keptSet.has(l))];
  let infillBlocks: Polygon[] = [];
  const eqOf = (l: LotOut): number => l.frontM / ((isCore(areaCentroid(l.poly)) ? LOT_DIMS.core.width : LOT_DIMS.suburb.width).reduce((a, b) => a + b, 0) / 2);
  const sumEq = (ls: readonly LotOut[]): number => ls.reduce((a, l) => a + eqOf(l), 0);
  // Served streets and bridges (§6.5.1 step 9, §6.4; amendment 7): no street or town bridge through empty land.
  {
    // The castle is the special site at the end of its spine (§6.5.7): the spine's edge at the castle is served
    // by it, so pruning the lots along it does not take the spine away (city s13, Step 23k).
    const castleEdges = castleNode === null ? [] : g.live().filter((e) => (e.a === castleNode || e.b === castleNode) && e.role === "main").map((e) => e.id);
    const siteEdges = [...special.flatMap((s) => (s.edge === null ? [] : [s.edge])), ...castleEdges];
    const carry = new Set<number>([...allLots.map((l) => l.edge), ...siteEdges]);
    const servedLots = allLots.filter((l) => l.kind !== "yard").map((l) => ({ at: areaCentroid(l.poly), edge: l.edge, poly: l.poly }));
    const stubBudget = Math.max(0, Math.min(STUB_LOT_SHARE * servedLots.length, servedLots.length - STUB_FLOOR * size.target));
    const r = pruneUnserved(g, { marketNode: plan.marketNode, lotPoints: servedLots, stubBudget, carry, fixed: new Set(siteEdges), citadelAnchor: castleNode, debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
    phase(ctx, "served", { streets: r.streets, bridges: r.bridges, exceptions: r.exceptions, citadelGuarded: r.guardedEdges.length });
    // Infill (amendment 10): a house-less street the connectivity guard kept gets lots along it, before uses are assigned.
    const wantEdges = r.exceptionEdges.map((id) => g.edges[id]!).filter((e) => e.alive && e.crossing === undefined);
    let filled: number[] = [];
    if (wantEdges.length > 0) {
      const inf = infill({
        g, edges: wantEdges, blocks: [...blocks, ...extraBlocks],
        dimsAt: (p) => (isCore(p) ? LOT_DIMS.core : LOT_DIMS.suburb), wealthAt: wealthOf,
        rankAt: (p, e) => (!isCore(p) ? 4 : e.cls === "lane" || e.cls === "path" ? 3 : 2),
        seed: ctx.below.seed, layer: ctx.layer.id, ...(plan.lf?.sites?.gates !== undefined ? { gates: plan.lf.sites.gates } : {}),
        blockers: [...grow(waterCut, 2.7), ...extraBlocks, ...plan.reservedPolys],
        walls: walls.map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path)),
        existing: allLots.map((l) => l.poly), rngFor: (id) => rng("infill", id),
        budget: Math.max(0, Math.floor(K + INFILL_OVER * size.target - sumEq(allLots.filter((l) => l.kind === "strip" && !shanty.includes(l))))),
      });
      infillBlocks = inf.newBlocks;
      allLots = [...allLots, ...inf.lots];
      keptLots = [...keptLots, ...inf.lots];
      filled = inf.edges;
      ctx.log.debug("served: infill", { layer: ctx.layer.id, wanted: wantEdges.length, edges: inf.edges.length, lots: inf.lots.length });
    }
    const bare = [...new Set(r.guardedEdges)].filter((id) => g.edges[id]!.alive && !filled.includes(id));
    if (r.guardedEdges.length > 0) ctx.log.debug("served: citadel-spine guard", { layer: ctx.layer.id, guarded: new Set(r.guardedEdges).size, noInfill: bare.length });
    // A dead-end street whose last vertex lies in the water (a spine stub the bank cuts, kept now that wall-trimmed lots front it)
    // is cut back to the bank (INV-05, river-town s19).
    {
      const wet = (p: Vec): boolean => waterCut.some((w) => pointInPolygon(p, w));
      const deg = g.degrees();
      for (const e of g.live()) {
        if (e.crossing !== undefined || e.path.length < 2) continue;
        for (const end of [0, 1]) {
          const nodeIdx = end === 0 ? e.a : e.b;
          if (deg.get(nodeIdx) !== 1) continue;
          const path = end === 0 ? [...e.path] : [...e.path].reverse();
          if (!wet(path[0]!)) continue;
          let k = 0;
          while (k < path.length && wet(path[k]!)) k++;
          if (k >= path.length) continue;
          let wp = path[k - 1]!, dp = path[k]!;
          for (let it = 0; it < 14; it++) { const mid: Vec = [(wp[0] + dp[0]) / 2, (wp[1] + dp[1]) / 2]; if (wet(mid)) wp = mid; else dp = mid; }
          // Step 0.2 m onto the dry side: the bank point is within 1e-4 m of the water, and the model's 0.1 m rounding can put it back in (city s5).
          const nxt = path[k]!, gap = dist(dp, nxt);
          const dry: Vec = gap > 0.6 ? [dp[0] + ((nxt[0] - dp[0]) * 0.2) / gap, dp[1] + ((nxt[1] - dp[1]) * 0.2) / gap] : dp;
          const head = wet(dry) ? dp : dry;
          // A bank point within 0.5 m of the next vertex: drop that vertex instead of keeping the wet stub.
          const np = [head, ...path.slice(dist(head, nxt) < 0.5 ? k + 1 : k)];
          if (np.length < 2 || dist(np[0]!, np[1]!) < 0.5) continue;
          const out = end === 0 ? np : np.reverse();
          e.path = out;
          g.nodes[nodeIdx]!.at = np[0]!;
        }
      }
    }
    // The castle esplanade follows the nearest live street when its own was pruned.
    for (const l of allLots) if (!g.edges[l.edge]!.alive && plan.lf?.wired.kind.get(l.poly) === "esplanade") {
      let best: { e: GEdge; d: number } | null = null;
      for (const p of l.poly.outer) { const h = g.nearestEdge(p, 120, (x) => x.crossing === undefined); if (h !== null && (best === null || h.d < best.d)) best = { e: h.e, d: h.d }; }
      if (best !== null) l.edge = best.e.id;
    }
    // A bridge removed with its district leaves lots on dead edges: drop them.
    if (allLots.some((l) => !g.edges[l.edge]!.alive)) {
      allLots = allLots.filter((l) => g.edges[l.edge]!.alive);
      keptLots = keptLots.filter((l) => g.edges[l.edge]!.alive);
      shanty = shanty.filter((l) => g.edges[l.edge]!.alive);
    }
  }
  g.tagApproach = true;
  // Uses: parish churches, civic, commercial from the non-residential slots; the rest residential.
  // Non-residential lots are budgeted in base-plot equivalents (FR-21): a re-plotted rich lot spans several
  // base plots, so counting lots would take more residential frontage than the size model reserved.
  let eqLeft = (nonResSlots * sumEq(keptLots)) / Math.max(1e-9, sumEq(kept.map((i) => lots[i]!)));
  const nonResNow = Math.round((nonResSlots * keptLots.length) / Math.max(1, kept.length));
  const lotUse = new Map<LotOut, string>();
  const parishCount = Math.min(nonResSlots, Math.max(0, Math.floor(plan.population / PARISH_POPULATION) - 1));
  const parishFoot = new Map<LotOut, Polygon>();
  const churchPts: Vec[] = [plan.temple !== null ? areaCentroid(plan.temple.poly) : plan.market];
  const cand = rng("parish").shuffle(keptLots.filter((l) => l.courtyard !== true && l.frontM >= 8 && polygonArea(l.poly) >= 260));
  // Land-first: the churchyards of §6.5.1 step 7 are the parish churches; no lot is picked for one.
  if (LF !== undefined) for (const l of keptLots) {
    if (!LF.wired.church.has(l.poly)) continue;
    const fp = footprintIn(l.poly, g.edges[l.edge]!.path, [8, 18], 2);
    lotUse.set(l, "religious");
    eqLeft -= eqOf(l);
    if (fp !== null) parishFoot.set(l, fp);
    churchPts.push(areaCentroid(l.poly));
  }
  for (let k = 0; k < (LF !== undefined ? 0 : parishCount); k++) {
    let best: LotOut | null = null;
    let bestD = -1;
    for (const l of cand) {
      if (lotUse.has(l)) continue;
      const d = Math.min(...churchPts.map((c) => dist(c, areaCentroid(l.poly))));
      if (d > bestD) { bestD = d; best = l; }
    }
    if (best === null) break;
    const fp = footprintIn(best.poly, g.edges[best.edge]!.path, [8, 18], 2);
    lotUse.set(best, "religious");
    eqLeft -= eqOf(best);
    if (fp !== null) parishFoot.set(best, fp);
    churchPts.push(areaCentroid(best.poly));
  }
  const byMarket = keptLots.filter((l) => LF?.wired.kind.get(l.poly) !== "market").sort((a, b) => dist(areaCentroid(a.poly), plan.market) - dist(areaCentroid(b.poly), plan.market));
  let slots = nonResNow - lotUse.size;
  let civicLeft = Math.min(slots, Math.max(1, Math.round(nonResNow * 0.15)));
  for (const l of byMarket) {
    if (civicLeft <= 0 || slots <= 0 || eqLeft <= eqOf(l) / 2) break;
    if (l.courtyard !== true && !lotUse.has(l)) { lotUse.set(l, "civic"); civicLeft--; slots--; eqLeft -= eqOf(l); }
  }
  // Secondary markets (§6.5.4, Amendment 24): the reserves of step 5b are already lots (wired); find the ones that survived.
  const marketLot = new Map<LotOut, MarketPlacement>();
  const gateSites: Vec[] = LF!.sites?.gates ?? [];
  for (const l of allLots) {
    const m = LF!.wired.markets.get(l.poly);
    if (m !== undefined) marketLot.set(l, { goods: m.goods, name: m.name, at: m.at });
  }
  phase(ctx, "markets", { wanted: extraMarkets(plan.population), placed: marketLot.size });
  // Civic buildings (§6.5.6, step 10): each site point claims the 1–3 plots whose frontage is within 15 m of it.
  const civicLot = new Map<LotOut, CivicPlacement>();
  const noxLot = new Map<LotOut, string>();
  const noxMark: { lot: LotOut; kind: string; name: string; at: Vec }[] = [];
  const isMarketLot = (l: LotOut): boolean => LF!.wired.kind.get(l.poly) === "market";
  {
    const inAll = new Set(allLots);
    const free = keptLots.filter((l) => inAll.has(l) && l.kind === "strip" && !isMarketLot(l) && (lotUse.get(l) === undefined || lotUse.get(l) === "civic"));
    const freeSet = new Set(free);
    const placed = placeCivic({
      g, site, culture: plan.culture, sites: LF!.sites?.civic ?? [], free, blocks: [...blocks, ...extraBlocks], rng: rng("civic"),
      others: [...allLots.filter((l) => !freeSet.has(l)).map((l) => l.poly), ...plan.reservedPolys],
      skip: (rule, why) => ctx.log.info(`civic ${rule.type} skipped: ${why}`, { layer: ctx.layer.id, tag: `civic-skipped=${rule.type}` }),
    });
    for (const pl of placed) {
      const base = pl.from[0]!;
      const merged: LotOut = pl.from.length === 1 && pl.rest === undefined ? base : { poly: pl.poly, block: pl.block, edge: pl.edge, kind: "strip", frontM: pl.from.reduce((a, l) => a + l.frontM, 0), at: base.at, wealth: Math.max(...pl.from.map((l) => l.wealth ?? 0)) };
      // The cover pass keeps it within the size the rule allows (civic lot area, §6.5.6).
      merged.maxM2 = pl.rule.areaM2[1] * CIVIC_COVER_CAP;
      const gone = new Set(pl.from);
      allLots = [...allLots.filter((l) => !gone.has(l)), merged, ...(pl.rest ?? []).map((p): LotOut => ({ poly: p, block: pl.block, edge: pl.edge, kind: "yard", frontM: 0, at: p.outer[0]! }))];
      civicLot.set(merged, pl);
    }
    for (const sk of LF!.sites?.skipped ?? []) ctx.log.info(`site ${sk.what} skipped: ${sk.why}`, { layer: ctx.layer.id, tag: `site-skipped=${sk.what}` });
    phase(ctx, "civic", { placed: placed.length });
    // Noxious trades (§6.8): 2–6 plots of the site become workshops with a `trade=` tag; the landmark sits at the site point.
    const inAll2 = new Set(allLots);
    const free2 = keptLots.filter((l) => inAll2.has(l) && l.kind === "strip" && !isMarketLot(l) && !civicLot.has(l) && lotUse.get(l) !== "religious");
    const nox = claimNoxious(g, LF!.sites?.noxious ?? [], free2, (kind, why) => ctx.log.info(`noxious ${kind} skipped: ${why}`, { layer: ctx.layer.id, tag: `noxious-skipped=${kind}` }));
    for (const n of nox) {
      for (const l of n.lots) noxLot.set(l, n.rule.kind);
      noxMark.push({ lot: n.lots[0]!, kind: n.rule.kind, name: n.rule.name, at: n.at });
    }
    phase(ctx, "noxious", { placed: nox.length });
  }
  // Assemble.
  const allBlocks = [...blocks, ...extraBlocks, ...infillBlocks];
  const lotsOut: LotOut[] = [...allLots];
  const specialLot = new Map<number, "plaza" | "temple">();
  for (const s of special) {
    if (s.edge === null) continue;
    // A plaza or churchyard whose street the served pass removed with an island fronts the nearest live street (Step 32b3,
    // cityparams fx6: a temple lot on a pruned lane).
    if (!g.edges[s.edge]!.alive) {
      let best: { e: GEdge; d: number } | null = null;
      for (const p of allBlocks[s.block]!.outer) { const h = g.nearestEdge(p, 120, (x) => x.crossing === undefined && x.role !== "plaza"); if (h !== null && (best === null || h.d < best.d)) best = { e: h.e, d: h.d }; }
      if (best !== null) s.edge = best.e.id;
    }
    specialLot.set(lotsOut.length, s.kind as "plaza" | "temple");
    lotsOut.push({ poly: allBlocks[s.block]!, block: s.block, edge: s.edge, kind: "yard", frontM: 0, at: allBlocks[s.block]!.outer[0]! });
  }
  if (LF !== undefined) phase(ctx, "land-first tidy", { lots: tidyLots(lotsOut), blocks: tidyPolys(allBlocks) });
  const shantySet = new Set(shanty);
  const wealthTag = (w: number): string => w.toFixed(2);
  const storeyRng = rng("storeys");
  const hhCount = new Map<number, number>();
  // The castle site holds no lot, so it is no block (FR-32, INV-L3); its district comes from the citadel polygon.
  const keep = new Set(special.filter((s) => s.edge !== null).map((s) => s.block));
  const a = assemble(ctx.ids, ctx.layer.id, g, allBlocks, lotsOut, (l, i) => {
    const sp = specialLot.get(i);
    if (sp === "plaza") return { use: "open", density: 0, name: plan.culture.names.market };
    if (sp === "temple") return { use: "religious", density: 0.3, storeys: 1, tags: { wealth: wealthTag(wealthOf(areaCentroid(l.poly), g.edges[l.edge]!, 0)) } };
    if (l.kind === "yard") {
      const lk = LF?.wired.kind.get(l.poly);
      if (lk === "park") return { use: "open", density: 0, tags: { park: "1", attractor: "park" } };
      if (lk === "esplanade") return { use: "yard", density: 0, tags: { esplanade: "1" } };
      return lk === "unbuildable" ? { use: "yard", density: 0, tags: { garden: "1", unbuildable: "1" } } : lk === "garden" ? { use: "yard", density: 0, tags: { garden: "1" } } : { use: "yard", density: 0 };
    }
    const mk = marketLot.get(l);
    if (mk !== undefined) return { use: "open", density: 0, name: mk.name, tags: { wealth: wealthTag(l.wealth ?? 0) } };
    const cv = civicLot.get(l);
    if (cv !== undefined) return { use: cv.rule.use, density: 0.3, storeys: 2, name: cv.name, tags: { wealth: wealthTag(l.wealth ?? 0) } };
    const wl = l.wealth ?? 0;
    if (shantySet.has(l)) return { use: "residential", density: 0.6, storeys: 1, tags: { informal: "1", wealth: wealthTag(wl), household: "cottage", rank: "4" } };
    const core = isCore(areaCentroid(l.poly));
    // Storeys by wealth band (§6.5.5): core < 0.3 → 2, 0.3–0.7 → 2–3, ≥ 0.7 → 3–4; suburbs 1–2.
    const st = core || wl > 0.5 ? (wl < 0.3 ? 2 : wl < 0.7 ? storeyRng.int(2, 3) : storeyRng.int(3, 4)) : storeyRng.int(size.storeys.suburb[0], size.storeys.suburb[1]);
    const u = lotUse.get(l) ?? "residential";
    const nx = noxLot.get(l);
    if (u !== "residential") return { use: u, density: core ? 0.8 : 0.5, storeys: u === "religious" ? 1 : st, tags: { wealth: wealthTag(wl) } };
    // Household (§6.5.5): drawn per slot by the series walk; ribbon and infill lots draw here (stream keyed by the edge id and the lot's order on it).
    let hh = l.household, rk = l.rank;
    if (hh === undefined) {
      const k = hhCount.get(l.edge) ?? 0;
      hhCount.set(l.edge, k + 1);
      const e = g.edges[l.edge]!;
      rk = e.role === "quay" ? 2 : !core ? 4 : e.cls === "lane" || e.cls === "path" ? 3 : 2;
      hh = drawHousehold(rng("household", l.edge, k).float(0, 1), rk, wl, { corner: false, nearGate: false, planned: false, rich: false });
    }
    if (nx !== undefined) hh = "workshop";
    // Back court (§6.5.5, Amendment 25): a rank 1-3 household plot at least BACKCOURT_MIN_DEPTH_M deep, drawn with p(era.to).
    let bcTag = false;
    if (rk !== undefined && rk <= 3 && l.back === undefined && hh !== "merchant" && hh !== "inn" && hh !== "warehouse") {
      const pb = backCourtP(ctx.layer.era?.to);
      if (pb > 0 && lotDepth(l.poly, g.edges[l.edge]!) >= BACKCOURT_MIN_DEPTH_M) bcTag = streamFor(ctx.below.seed, ctx.layer.id, "backcourt", String(i)).float(0, 1) < pb;
    }
    const backId = l.back !== undefined ? String(l.back) : undefined; // the graph edge id; assemble maps it to the model id
    const cornerId = l.corner !== undefined ? String(l.corner) : undefined;
    return { use: hh === "warehouse" ? "commercial" : u, density: core ? 0.8 : 0.5, storeys: st, tags: { wealth: wealthTag(wl), household: hh, rank: String(rk ?? 4), ...(hasShop(hh) ? { shop: "1" } : {}), ...(bcTag ? { backcourt: "1" } : {}), ...(backId !== undefined ? { back: backId } : {}), ...(cornerId !== undefined ? { corner: cornerId } : {}), ...(nx !== undefined ? { trade: nx } : {}) } };
  }, keep, plan.walled && coreArea.length > 0 ? { area: coreArea[0]!, exclude: [...extraBlocks, ...plan.reservedPolys, ...waterCut] } : null);
  // Source lot of each emitted lot (by id: the repair pass may drop lots, so indices no longer line up).
  const srcOf = new Map([...a.lotId].map(([i, id]) => [id, lotsOut[i]!]));
  if (LF !== undefined) {
    // Final lot/block repair (Step 28e3c): INV-L1/L2/L3 by construction, after every pass that edits blocks or lots.
    const keepIds = new Set([...keep].map((i) => a.blockId.get(i)).filter((x): x is string => x !== undefined));
    // The castle esplanade's block wins an overlap with a neighbour (FR-34, Step 32b4: its block cut to a piece away from its street lost its lot).
    for (const l of a.lots) if (l.tags?.["esplanade"] === "1") keepIds.add(l.block);
    const rep = repairLandFirst({ blocks: a.blocks, lots: a.lots, edges: a.edges, keep: keepIds, newBlockId: () => ctx.ids.next("blocks"), newLotId: () => ctx.ids.next("lots") });
    const live = new Set(a.lots.map((l) => l.id));
    for (const [i, id] of [...a.lotId]) if (!live.has(id)) a.lotId.delete(i);
    phase(ctx, "land-first repair", { ...rep, residual: rep.residual.length });
    const [cTagged, cDropped, cAdded] = retagCorners(a.lots as never, a.edges as never);
    phase(ctx, "land-first corner tags", { tagged: cTagged, dropped: cDropped, added: cAdded });
    for (const r of rep.residual) ctx.log.info(`land-first repair left ${r}`, { layer: ctx.layer.id, tag: "repair-residual" });
  }
  // Names: main streets by route, the rest from the list.
  const nameRng = rng("names");
  const pool = nameRng.shuffle(STREET_NAMES);
  let pi = 0;
  const byRoute = new Map<number, string>();
  const graphOf = new Map([...a.edgeId].map(([gid, id]) => [id, g.edges[gid]!]));
  for (const e of a.edges) {
    const ge = graphOf.get(e.id)!;
    if (ge.name !== undefined) { e.name = ge.name; continue; }
    if (ge.role === "plaza") { e.name = plan.culture.names.market; continue; }
    if (ge.crossing !== undefined) { if (ge.crossing.type === "bridge") e.name = `${pool[0]!.split(" ")[0]} Bridge`; continue; }
    if (ge.route !== undefined) {
      if (!byRoute.has(ge.route)) byRoute.set(ge.route, pool[pi++ % pool.length]!);
      e.name = byRoute.get(ge.route)!;
    } else if (ge.cls === "street") e.name = pool[(pi++) % pool.length]!;
  }
  // Landmarks.
  const landmarks: Landmark[] = [];
  const L = ctx.layer.id;
  for (const s of special) {
    const lotIdx = [...specialLot].find(([, k]) => k === s.kind)?.[0];
    const lotId = lotIdx !== undefined ? a.lotId.get(lotIdx) ?? null : null;
    if (s.kind === "plaza") landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: "market", name: plan.culture.names.marketCross, at: qVec(areaCentroid(plan.plaza!)), lot: lotId, tags: { attractor: "market-main" } });
    if (s.kind === "temple") {
      const t = plan.temple!;
      const w = t.type === "cathedral" ? plan.culture.worship.major : plan.culture.worship.principal;
      // A land-first churchyard may be a whole (non-convex) block: the radial shrink can self-intersect there.
      let fp = shrinkRect(t.poly, 3);
      if (fp !== null && !isSimplePolygon(fp) && s.edge !== null) fp = footprintIn(t.poly, g.edges[s.edge]!.path, t.type === "cathedral" ? [30, 60] : [14, 30], 2);
      if (fp !== null && !isSimplePolygon(fp)) fp = null;
      landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: w.type, protected: true, name: t.type === "cathedral" ? w.names[0]! : nameRng.pick(w.names), at: qVec(areaCentroid(fp ?? t.poly)), ...(fp !== null ? { footprint: fp } : {}), lot: lotId, tags: { rank: t.type === "cathedral" ? "cathedral" : "parish", ...(t.type === "cathedral" ? { attractor: "cathedral" } : {}) } });
    }
    if (s.kind === "castle") landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: "castle", protected: true, name: plan.culture.names.castle, at: qVec(areaCentroid(plan.citadel!.poly)), footprint: plan.citadel!.poly, lot: null, tags: { attractor: "castle", site: plan.citadel!.central === true ? "central" : "edge" } });
  }
  allLots.forEach((l, i) => {
    const mk = marketLot.get(l);
    if (mk === undefined) return;
    landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: "market", name: mk.name, at: qVec(mk.at), lot: a.lotId.get(i) ?? null, tags: { goods: mk.goods, attractor: "market-secondary" } });
  });
  allLots.forEach((l, i) => {
    const cv = civicLot.get(l);
    if (cv === undefined) return;
    landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: cv.rule.type, name: cv.name, at: qVec(cv.at), footprint: cv.footprint, lot: a.lotId.get(i) ?? null, ...(attractorSpec(cv.rule.type) !== undefined ? { tags: { attractor: cv.rule.type } } : {}) });
  });
  for (const nm of noxMark) {
    const i = allLots.indexOf(nm.lot);
    landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: nm.kind, name: nm.name, at: qVec(nm.at), lot: i >= 0 ? a.lotId.get(i) ?? null : null, tags: { attractor: nm.kind, trade: nm.kind } });
  }
  const parishNames = nameRng.shuffle(plan.culture.worship.minor.names);
  let pn = 0;
  allLots.forEach((l, i) => {
    if (lotUse.get(l) !== "religious") return;
    const fp = parishFoot.get(l);
    landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: plan.culture.worship.minor.type, protected: true, name: parishNames[pn++ % parishNames.length]!, at: qVec(areaCentroid(fp ?? l.poly)), ...(fp !== undefined ? { footprint: fp } : {}), lot: a.lotId.get(i) ?? null, tags: { rank: "parish" } });
  });
  // Attractor tags on street nodes (§6.5.8): the approach entries of an unwalled town and the quay head.
  {
    const tagNearest = (p: Vec, type: string, r: number): void => {
      let best: StreetNode | null = null, bd = r;
      for (const n of a.nodes) { const d = dist(n.at, p); if (d <= bd && n.tags?.["attractor"] === undefined) { bd = d; best = n; } }
      if (best !== null) best.tags = { ...(best.tags ?? {}), attractor: type };
    };
    if (walls.length === 0) for (const p of gateSites) tagNearest(p, "gate", 15);
    if (LF?.sites?.quayHead != null) tagNearest(LF.sites.quayHead, "quay-head", 40);
  }
  // Walls and gates.
  const wallEnts: Wall[] = [];
  const gateEnts: Gate[] = [];
  const wallType = plan.population < 3000 ? "palisade" : "wall";
  const wallIds: string[] = [];
  for (const w of walls) {
    const id = ctx.ids.next("walls");
    wallIds.push(id);
    wallEnts.push({ id, layer: L, origin: "generated", path: w.path, closed: w.closed, type: wallType, tags: { role: "town" } });
  }
  const gates = walls.length > 0 ? collectGates(g, walls) : [];
  for (const gt of gates) {
    const street = [...a.edgeId].find(([gid]) => g.edges[gid]!.alive && (g.edges[gid]!.a === gt.node || g.edges[gid]!.b === gt.node));
    gateEnts.push({ id: ctx.ids.next("gates"), layer: L, origin: "generated", wall: wallIds[gt.wall]!, at: g.nodes[gt.node]!.at, ...(street !== undefined ? { street: street[1] } : {}), tags: { attractor: "gate" } });
  }
  // The field is re-issued once the entities that carry gate, quay-head and bridgehead tags exist (a gate is a wall x street
  // crossing, a tag goes to the nearest street node, quay edges get cut back or removed), with their stored positions and, in a walled town, the wall interior
  // as the outline, so it equals `landValueFromModel` (Step 30b3). The 7b field stands for the choices made before.
  if (LF?.fieldCtx != null) {
    const ctx0 = LF.fieldCtx, ring = plan.wallRing ?? [];
    const own: AttractorSource[] = [];
    a.nodes.forEach((n) => { const t = n.tags?.["attractor"]; if (t === "gate" || t === "quay-head" || t === "bridgehead") own.push({ type: t, id: `node:${n.id}`, at: [n.at[0], n.at[1]] }); });
    a.edges.forEach((e) => { if (e.tags?.["attractor"] === "quay") own.push({ type: "quay", id: `edge:${e.id}`, line: e.path.map((v): Vec => [v[0], v[1]]) }); });
    gateEnts.forEach((ge, i) => own.push({ type: "gate", id: `gate:${i}`, at: [ge.at[0], ge.at[1]] }));
    // The main market is where the (inset) plaza landmark is emitted, not the 7b plaza centroid (Step 30h).
    landmarks.forEach((lm) => { if (lm.tags?.["attractor"] === "market-main") own.push({ type: "market-main", id: "market", at: [lm.at[0], lm.at[1]] }); });
    // Parks are the final park lots (the assemble cover pass grows them over freed land, Step 30d), not the reserve blocks.
    a.lots.forEach((lot) => { if (lot.tags?.["attractor"] === "park") own.push({ type: "park", id: `lot:${lot.id}`, area: lot.area }); });
    // The outline is the wall interior as the model chains the stored wall paths (INV: equals landValueFromModel).
    const wallsIn = chainWalls(wallEnts.filter((w) => w.tags?.["role"] === "town").map((w) => ({ id: w.id, closed: w.closed, path: w.path.map((v): Vec => qVec(v)) })));
    const rest = ctx0.sources.filter((s) => s.type !== "gate" && s.type !== "quay-head" && s.type !== "bridgehead" && s.type !== "quay" && s.type !== "park" && s.type !== "market-main");
    const walledOutline = wallsIn !== null || (walls.length > 0 && ring.length >= 3);
    // An unwalled town's outline is the model's: the raster closing of the core lots minus water, as `modelOutline` builds it (Step 31a2).
    const core = walledOutline ? [] : a.lots.filter((l) => l.use !== "agricultural" && l.use !== "yard" && l.tags?.["informal"] !== "1" && (l.density >= 0.75 || l.use === "civic" || l.use === "open" || l.use === "religious")).map((l) => qPolygon(l.area));
    const raster = walledOutline ? null : outlineMaskOf(core, false, site.water.bodies.flatMap((w) => w.area.map((p) => qPolygon(p))), 4);
    LF.fieldCtx = { ...ctx0, sources: [...rest, ...own], outline: wallsIn !== null ? [wallsIn] : walls.length > 0 && ring.length >= 3 ? [{ outer: ring }] : raster !== null ? [] : ctx0.outline, ...(raster !== null ? { outlineDepth: maskDepthFn(raster) } : {}) };
    LF.field = buildLandValueField(LF.fieldCtx);
  }
  if (plan.citadel !== null) {
    wallEnts.push({ id: ctx.ids.next("walls"), layer: L, origin: "generated", path: plan.citadel.poly.outer, closed: true, type: "wall", tags: { role: "citadel" } });
  }
  // Districts.
  const blockKind = new Map<string, string>();
  for (const s of special) {
    const bid = a.blockId.get(s.block);
    if (bid !== undefined) blockKind.set(bid, s.kind === "plaza" ? "market" : s.kind === "temple" ? "religious" : "castle");
  }
  // District use per lot (a block may hold core and suburb lots on either side of the wall).
  const lotsByUse = new Map<string, { poly: Polygon; block: string }[]>();
  const firstLot = new Map<string, Polygon>();
  const addUse = (use: string, p: Polygon, block: string): void => void (lotsByUse.get(use) ?? lotsByUse.set(use, []).get(use)!).push({ poly: p, block });
  a.lots.forEach((lot) => {
    if (!firstLot.has(lot.block)) firstLot.set(lot.block, lot.area);
    // Yards (gardens, orchards, back land) form `green` districts where no built use covers them (INV-T3, Amendment 22).
    if (lot.use === "yard") { addUse("green", lot.area, lot.block); return; }
    const src = srcOf.get(lot.id);
    if (src === undefined) return;
    const c = areaCentroid(lot.area);
    const use = blockKind.get(lot.block) ?? (shantySet.has(src) ? "shanty" : g.edges[src.edge]!.role === "quay" ? "waterfront" : plan.blockUse?.(c) ?? (isCore(c) ? "core" : "suburb"));
    addUse(use, lot.area, lot.block);
  });
  if (plan.citadel !== null) addUse("castle", plan.citadel.poly, "castle");
  phase(ctx, "assembled", { lots: a.lots.length });
  const districts: District[] = districtsFromLots(ctx.ids, L, a.blocks, lotsByUse, firstLot, ["market", "castle", "religious", "waterfront", "shanty", "core", "suburb", "green"], ctx.frame);
  // District wealth = mean of its lots' wealth (FR-41); lots belong to the district of their block.
  {
    const blockDistrict = new Map(a.blocks.map((b) => [b.id, b.district]));
    const acc = new Map<string, { s: number; n: number }>();
    for (const lot of a.lots) {
      const wv = lot.tags?.["wealth"];
      const did = blockDistrict.get(lot.block);
      if (wv === undefined || did === undefined) continue;
      const c = acc.get(did) ?? acc.set(did, { s: 0, n: 0 }).get(did)!;
      c.s += Number(wv);
      c.n++;
    }
    for (const d of districts) {
      const c = acc.get(d.id);
      if (c !== undefined && c.n > 0) d.wealth = Math.round((c.s / c.n) * 100) / 100;
    }
  }
  phase(ctx, "districts", { districts: districts.length });
  return {
    entities: { streetNodes: a.nodes, streetEdges: a.edges, blocks: a.blocks, lots: a.lots, landmarks, walls: wallEnts, gates: gateEnts, districts },
    demolish: [],
  };
}

function collectGates(g: StreetGraph, walls: readonly WallLine[]): { wall: number; node: number }[] {
  const out: { wall: number; node: number }[] = [];
  const deg = g.degrees();
  for (const n of g.nodes) {
    if (n.type !== "gate" || (deg.get(n.id) ?? 0) === 0) continue;
    let best = -1, bd = Infinity;
    walls.forEach((w, i) => {
      const path = w.closed ? [...w.path, w.path[0]!] : w.path;
      for (let k = 1; k < path.length; k++) {
        const d = segDist(n.at, path[k - 1]!, path[k]!);
        if (d < bd) { bd = d; best = i; }
      }
    });
    if (best >= 0 && bd <= 0.5) out.push({ wall: best, node: n.id });
  }
  return out;
}

function segDist(p: Vec, a: Vec, b: Vec): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.sqrt((a[0] + dx * t - p[0]) ** 2 + (a[1] + dy * t - p[1]) ** 2);
}

function distRing(pl: readonly Vec[], p: Polygon): number {
  let best = Infinity;
  const r = p.outer;
  for (let i = 1; i < pl.length; i++) for (let k = 0; k < r.length; k++) {
    const a = r[k]!, b = r[(k + 1) % r.length]!;
    best = Math.min(best, segDist(a, pl[i - 1]!, pl[i]!), segDist(b, pl[i - 1]!, pl[i]!), segDist(pl[i - 1]!, a, b), segDist(pl[i]!, a, b));
  }
  return best;
}

/** A convex polygon pulled in toward its centroid by `by` metres (approximately), quantized. */
function shrinkRect(p: Polygon, by: number): Polygon | null {
  const c = areaCentroid(p);
  const out = p.outer.map((v) => {
    const d = dist(v, c);
    const k = Math.max(0, (d - by * 1.414) / d);
    return qVec([c[0] + (v[0] - c[0]) * k, c[1] + (v[1] - c[1]) * k]);
  });
  const poly: Polygon = { outer: out };
  return polygonArea(poly) > 20 ? poly : null;
}

/** The lot's boundary comes within the edge's half width + 0.9 m of its path (INV-06 with margin). */
function frontsOn(e: GEdge, p: Polygon): boolean {
  return distPolylineRing(e.path, p.outer) <= e.width / 2 + 0.9;
}
