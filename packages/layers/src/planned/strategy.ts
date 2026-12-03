// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Strategy "planned.extension" (M3a §7.5). Step 4: the ring boulevard, the gate junctions and the
// avenues, plus the demolitions that make room (§6.2 step 4, §6.3). Step 6: the tensor-field street
// network over E (§6.4, network.ts), split into the ring and avenue edges it meets. No lots yet.
import { deriveBuildings } from "@burgwright/core";
import type { Block, EntityKind, Id, LayerContext, LayerOutput, Landmark, Lot, Settlement, StreetClass, StreetEdge, StreetNode } from "@burgwright/core";
import { SpatialGrid, distPointSegment, pointInPolygon, polygonArea, polygonsOverlap, qVec } from "@burgwright/core/geom";
import type { Polygon, Polyline, Vec } from "@burgwright/core/geom";
import { capsules, grow } from "../geom2/buffer.ts";
import { polyIndex } from "../geom2/polyindex.ts";
import { SegmentIndex } from "../geom2/segindex.ts";
import { contained, difference, differenceKeepingHoles, intersection, intersectionArea, totalArea, union } from "../geom2/boolean.ts";
import { LotIndex, lotsInCorridor } from "./corridor.ts";
import { growExtension, oldBuiltArea, provisionalRing, treeUnion } from "./area.ts";
import type { ExtensionOpts, RingLine } from "./area.ts";
import { buildRing, indexRun, nearestOnRuns, subPath } from "./ring.ts";
import type { RunIndex } from "./ring.ts";
import { blockSeparation, buildPlannedNetwork } from "./network.ts";
import type { Anchor, PlannedStyle } from "./network.ts";
import { plannedSize } from "./size.ts";
import { FORECOURT_M, PolyTest, axisLine, chooseSites, planFan, wallEnclosed } from "./baroque.ts";
import type { BaroqueSite, Fan } from "./baroque.ts";
import { fillBlocks } from "./lots.ts";
import { plannedProfile } from "./profile.ts";
import { ringCoverage } from "./invariants.ts";
import { nameStreets, placeTownscape } from "./townscape.ts";
import { cultureProfile } from "../culture/index.ts";
import { applyPlannedCrossings } from "./crossings.ts";
import { cutPercees, distPolylineRing } from "./percees.ts";
import type { PerceeLot, PerceeStart } from "./percees.ts";
import type { BlockOut, LaneOut, LotOut, LotStreet } from "./lots.ts";
import { closestOnPolyline, segIntersect } from "../geom2/util.ts";
import { probeCount, probeMark } from "../probe.ts";
import {
  LOT_TARGET_BAND, LOT_ACCEPT, LOT_ACCEPT_OVER, LOT_WARN_SHARE, PRUNE_STOP, REGROW_SHARE, REGROW_AIM, REGROW_MAX,
  AVENUE_MIN_PIECE_M, AVENUE_WIDTH_M, GATE_JUNCTION_MAX_M, FORECOURT_WIDTH_M, PERCEES_MAX, PLANNED_MAJOR_STREET_M, RING_OPEN_MIN_POPULATION, RING_WATER_STOP_M, RING_WIDTH_M, STRICT_M2,
  isGateLink,
  BAROQUE_FAN_SIDES, BAROQUE_GROW_COS,
  PLANNED_LOT_D_MAX,
} from "./tuning.ts";

export const PLANNED_PARAMS = {
  population: { type: "number", integer: true, min: 1, doc: "Inhabitants of the planned extension." },
  style: { type: "enum", values: ["grid", "radial", "mixed", "baroque"], doc: "Street plan style." },
  percees: { type: "number", integer: true, min: 0, max: PERCEES_MAX, doc: "Percée avenues cut through the old town (0..3)." },
  patchwork: { type: "boolean", optional: true, doc: "§6.4 parcels: differently oriented small grids joined by seams (default false; never baroque)." },
  capital: { type: "boolean", doc: "A capital (palace, wider avenues)." },
  port: { type: "boolean", doc: "A port city." },
  culture: { type: "string", minLength: 1, maxLength: 64, doc: "Culture id; must have a plannedProfile." },
  townPopulation: { type: "number", integer: true, min: 1, doc: "Total city population, for landmark thresholds." },
} as const;

// ---- small geometry helpers ----------------------------------------------------------------------

interface BoxPoly { poly: Polygon; minX: number; minY: number; maxX: number; maxY: number }
const boxed = (polys: readonly Polygon[]): BoxPoly[] => polys.map((poly) => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly.outer) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  return { poly, minX, minY, maxX, maxY };
});
class PolySet {
  private readonly b: BoxPoly[];
  constructor(polys: readonly Polygon[]) { this.b = boxed(polys); }
  has(p: Vec): boolean {
    for (const o of this.b) if (p[0] >= o.minX && p[0] <= o.maxX && p[1] >= o.minY && p[1] <= o.maxY && (polyIndex(o.poly)?.inPolygon(p) ?? pointInPolygon(p, o.poly))) return true;
    return false;
  }
  overlaps(r: { minX: number; minY: number; maxX: number; maxY: number }): boolean {
    return this.b.some((o) => o.minX <= r.maxX && o.maxX >= r.minX && o.minY <= r.maxY && o.maxY >= r.minY);
  }
}

/** Distance a baroque fan ray ends short of a kept wall it would cross, m (Step 19h). */
const FAN_WALL_CLEAR_M = 10;
const d2 = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const pathLen = (pts: readonly Vec[]): number => { let s = 0; for (let i = 1; i < pts.length; i++) s += d2(pts[i - 1]!, pts[i]!); return s; };
const lerp = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Samples of a polyline about `step` m apart. */
function sample(path: readonly Vec[], step: number): Vec[] {
  const out: Vec[] = [path[0]!];
  for (let i = 1; i < path.length; i++) {
    const n = Math.max(1, Math.ceil(d2(path[i - 1]!, path[i]!) / step));
    for (let k = 1; k <= n; k++) out.push(lerp(path[i - 1]!, path[i]!, k / n));
  }
  return out;
}

type Zone = 0 | 1 | 2; // 0 beyond the extension, 1 inside it (avenue), 2 inside the ring
interface Piece { zone: Zone; pts: Vec[] }

function splitZones(path: readonly Vec[], zoneOf: (p: Vec) => Zone): Piece[] {
  const pieces: Piece[] = [];
  let cur: Piece = { zone: zoneOf(path[0]!), pts: [path[0]!] };
  let prevZ = cur.zone;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    const n = Math.max(1, Math.ceil(d2(a, b) / 4));
    let prevT = 0;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const z = zoneOf(lerp(a, b, t));
      if (z !== prevZ) {
        let lo = prevT, hi = t;
        for (let it = 0; it < 6; it++) {
          const mid = (lo + hi) / 2;
          if (zoneOf(lerp(a, b, mid)) === prevZ) lo = mid; else hi = mid;
        }
        const X = qVec(lerp(a, b, (lo + hi) / 2));
        cur.pts.push(X);
        pieces.push(cur);
        cur = { zone: z, pts: [X] };
        prevZ = z;
      }
      prevT = t;
    }
    cur.pts.push(b);
  }
  pieces.push(cur);
  // Short pieces take a neighbour's zone (preferring the avenue), equal neighbours merge.
  for (let guard = 0; guard < 50 && pieces.length > 1; guard++) {
    const k = pieces.findIndex((p) => pathLen(p.pts) < AVENUE_MIN_PIECE_M);
    if (k < 0) break;
    const prev = pieces[k - 1], next = pieces[k + 1];
    const into = prev !== undefined && next !== undefined ? (next.zone === 1 && prev.zone !== 1 ? next : prev) : (prev ?? next)!;
    if (into === prev) { prev!.pts.push(...pieces[k]!.pts.slice(1)); pieces.splice(k, 1); } else { next!.pts.unshift(...pieces[k]!.pts.slice(0, -1)); pieces.splice(k, 1); }
  }
  for (let k = pieces.length - 1; k > 0; k--) {
    if (pieces[k]!.zone === pieces[k - 1]!.zone) { pieces[k - 1]!.pts.push(...pieces[k]!.pts.slice(1)); pieces.splice(k, 1); }
  }
  return pieces;
}

// ---- the strategy ---------------------------------------------------------------------------------

interface NewEdge { crossing?: { type: "bridge" | "ford" | "ferry"; over: Id }; id?: Id; from: Id; to: Id; path: Vec[]; cls: StreetClass; widthM: number; name?: string; tags?: Record<string, string> }

/** A baroque capital's attempt found no site for the palace fan (§6.10): the side tried and E's depth along its gate road. */
interface NoFan { gate: string | null; dir: Vec; depthM: number; /** Sites (in rank order) tried so far. */ sites: number }
interface Attempt { out: LayerOutput; lots: number; /** Perimeter lots the block fill kept minus the final count (parks, squares, landmarks, removed streets). */ loss: number; target: number; /** E's area, m². */ areaM2: number }

/** One piece of a path between consecutive hits (each hit lies on segment `seg`, `f` along it). */
interface PathHit { seg: number; f: number; pt: Vec; node: Id }
function splitPath(path: readonly Vec[], from: Id, to: Id, hits: readonly PathHit[]): { from: Id; to: Id; path: Vec[] }[] {
  const sorted = [...hits].sort((a, b) => a.seg - b.seg || a.f - b.f);
  const out: { from: Id; to: Id; path: Vec[] }[] = [];
  let cur: Vec[] = [path[0]!], vi = 1, a = from;
  for (const h of sorted) {
    while (vi <= h.seg) cur.push(path[vi++]!);
    cur.push(h.pt);
    out.push({ from: a, to: h.node, path: cur });
    cur = [h.pt];
    a = h.node;
  }
  while (vi < path.length) cur.push(path[vi++]!);
  out.push({ from: a, to, path: cur });
  return out;
}

function generateExtension(ctx: LayerContext): LayerOutput | { refuse: { message: string } } {
  let best: Attempt | null = null;
  let scale = 1;
  const inv: Invariant = {};
  const seen: { area: number; lots: number; scale: number }[] = [];
  let siteFrom = 0;
  const noFans: NoFan[] = [];
  for (let k = 0; k < 4; k++) {
    const r = attempt(ctx, scale, inv, siteFrom);
    if ("refuse" in r) return r;
    if ("keepWalls" in r) { k--; continue; }
    if ("noFan" in r) {
      // §6.10, §9b (Amendment 3): a baroque capital without a fan site tries the next side (at most
      // BAROQUE_FAN_SIDES), then refuses, naming each side and E's depth there.
      noFans.push(r.noFan);
      const dir = `${r.noFan.dir[0].toFixed(2)},${r.noFan.dir[1].toFixed(2)}`;
      if (r.noFan.depthM > 0) ctx.log.warn("planned.extension: baroque: no site for the palace fan, trying the next side", { attempt: noFans.length - 1, gate: r.noFan.gate, dir, depthM: r.noFan.depthM });
      if (r.noFan.depthM === 0 || r.noFan.sites >= BAROQUE_FAN_SIDES) {
        const sides = noFans.filter((x) => x.depthM > 0).map((x) => `gate ${x.gate ?? "none"} dir (${x.dir[0].toFixed(2)}, ${x.dir[1].toFixed(2)}) E depth ${x.depthM} m`);
        return { refuse: { message: `planned.extension: baroque: no site for the palace fan on any side (${sides.join("; ")})` } };
      }
      siteFrom = r.noFan.sites;
      k--;
      continue;
    }
    if (best === null || Math.abs(r.lots - r.target) < Math.abs(best.lots - best.target)) best = r;
    if ((r.lots >= r.target * (1 - LOT_ACCEPT) && r.lots <= r.target * (1 + LOT_ACCEPT_OVER)) || r.target === 0) { best = r; break; }
    inv.loss = r.loss; // the next attempt prunes to the target plus what townscape and street removal will take
    if (r.lots > r.target * (1 + LOT_ACCEPT_OVER)) {
      // Over after the loss (the loss varies between attempts): same E, pruned to the loss just measured.
      ctx.log.warn("planned.extension: lots above the target after townscape, pruning to the measured loss", { attempt: k, lots: r.lots, target: Math.round(r.target), loss: r.loss });
      continue;
    }
    const prev = seen[seen.length - 1];
    seen.push({ area: r.areaM2, lots: r.lots, scale });
    // E could not grow any further (land, water, frame): another attempt would only repeat this one.
    if (prev !== undefined && r.areaM2 <= prev.area * 1.01) break;
    scale = regrowScale(seen, r.target * (1 + REGROW_AIM));
    ctx.log.warn("planned.extension: lots short of the target, growing the extension", { attempt: k, lots: r.lots, target: Math.round(r.target), areaM2: Math.round(r.areaM2), nextScale: Math.round(scale * 1000) / 1000 });
  }
  // §6.5 (Amendment 2): a planned layer far below its target says so.
  if (best!.lots < best!.target * LOT_WARN_SHARE) ctx.log.warn("planned.extension: planned lots below half the target", { target: Math.round(best!.target), lots: best!.lots, areaM2: Math.round(best!.areaM2) });
  return best!.out;
}

const vertexMean = (r: readonly (readonly number[])[]): Vec => { let x = 0, y = 0; for (const v of r) { x += v[0]!; y += v[1]!; } return [x / r.length, y / r.length]; };

/**
 * `p` grown by r, as one polygon; if the union fails (a big lower block with holes on baroque-residenz s15 came out
 * empty), `p` plus capsules of width r along its rings, so a cut by the result still keeps r clear (INV-L2, Step 21a).
 */
function grownOr(p: Polygon, r: number): Polygon[] {
  const g = grow([p], r)[0];
  if (g !== undefined) return [g];
  const out: Polygon[] = [p];
  for (const ring of [p.outer, ...(p.holes ?? [])]) out.push(...capsules([...ring, ring[0]!], r, 0.05));
  return out;
}

function polyBox(p: Polygon): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of p.outer) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
}

/**
 * The next re-grow's A_t scale (§6.5): E's area that should yield `aim` lots, from the lots each earlier
 * attempt measured on its area. One attempt: lots taken proportional to area (the measured net yield).
 * Two or more: the secant through the last two, which also accounts for the fixed share (ring corridor,
 * cut-outs round kept blocks) that does not grow with E. At least REGROW_SHARE more area, at most ×REGROW_MAX.
 */
function regrowScale(seen: readonly { area: number; lots: number; scale: number }[], aim: number): number {
  const b = seen[seen.length - 1]!, a = seen[seen.length - 2];
  let area = (b.area * aim) / Math.max(1, b.lots);
  if (a !== undefined && b.area > a.area && b.lots > a.lots) area = b.area + ((aim - b.lots) * (b.area - a.area)) / (b.lots - a.lots);
  const ratio = Math.min(REGROW_MAX, Math.max(1 + REGROW_SHARE, area / Math.max(1, b.area)));
  // Scale A_t by the area ratio wanted (E's achieved area tracks A_t, so the ratio carries over).
  return b.scale * ratio;
}

/** Work whose inputs and random stream are the same on every re-grow attempt; computed once, cloned per attempt. */
interface Invariant { loss?: number; old?: Polygon[]; provisional?: RingLine; geo?: ReturnType<typeof buildRing>; keep?: Set<string> }

function attempt(ctx: LayerContext, scale: number, inv: Invariant, siteFrom = 0): Attempt | { refuse: { message: string } } | { keepWalls: true } | { noFan: NoFan } {
  probeCount("planned.attempts");
  const m = ctx.below as unknown as Settlement;
  const L = ctx.layer.id;
  const P = ctx.layer.params as { population: number; style: string; culture?: string; capital?: boolean; townPopulation?: number };
  const culture = P.culture ?? ctx.layer.culture ?? "western-european";
  const profile = plannedProfile(culture);
  if (profile === undefined) return { refuse: { message: `invalid-params: planned.extension has no plannedProfile for culture "${culture}"` } };
  const demolish: { kind: EntityKind; id: Id; reason: string }[] = [];
  const gone = new Set<string>();
  const dem = (kind: EntityKind, id: Id, reason: string): void => {
    if (gone.has(id)) return;
    gone.add(id);
    demolish.push({ kind, id, reason });
  };

  inv.old ??= oldBuiltArea(m, (msg, d) => ctx.log.warn(msg, d));
  const old = structuredClone(inv.old);
  if (old.length === 0) return { refuse: { message: "planned.extension: the lower layers have no built area to extend" } };
  ctx.signal?.throwIfAborted();

  probeMark(ctx, "setup/old area");
  // --- lower-layer facts
  const landmarkLots = new Set<string>();
  for (const l of Object.values(m.landmarks)) if (l.lot !== null && m.lots[l.lot] !== undefined) landmarkLots.add(l.lot);
  const landmarkPolys: Polygon[] = [...landmarkLots].sort().map((id) => m.lots[id]!.area);
  for (const l of Object.values(m.landmarks)) if (l.lot === null && l.footprint !== undefined) landmarkPolys.push(l.footprint);
  const liveLots = Object.values(m.lots).filter((l) => l.demolishedBy === undefined).sort((a, b) => (a.id < b.id ? -1 : 1));
  const liveEdges = Object.values(m.streetEdges).filter((e) => e.demolishedBy === undefined).sort((a, b) => (a.id < b.id ? -1 : 1));
  const townWalls = Object.values(m.walls).filter((w) => w.demolishedBy === undefined && w.tags?.["role"] === "town").sort((a, b) => (a.id < b.id ? -1 : 1));

  probeMark(ctx, "lower facts");
  // --- baroque (§6.10): the gate road the Neustadt hangs on; walls stay, there is no ring
  const baroque = P.style === "baroque";
  const sizeOpts = { year: ctx.layer.era?.to ?? ctx.layer.era?.from ?? 1850, baroque };
  let site: BaroqueSite | null = null;
  let barEnclosed: Polygon[] = [];
  let sites: BaroqueSite[] = [];
  let barMarket: Vec | null = null;
  if (baroque) {
    barEnclosed = wallEnclosed(townWalls, old);
    const mk = Object.values(m.landmarks).filter((l) => l.type === "market" && l.demolishedBy === undefined).sort((a, b) => Number(a.tags?.["goods"] !== undefined) - Number(b.tags?.["goods"] !== undefined) || (a.id < b.id ? -1 : 1))[0];
    const op = old.flatMap((o) => o.outer);
    const market: Vec = mk !== undefined ? (mk.at as Vec) : [op.reduce((s, p) => s + p[0], 0) / op.length, op.reduce((s, p) => s + p[1], 0) / op.length];
    sites = chooseSites(m, { old, enclosed: barEnclosed, market, walls: townWalls, edges: liveEdges });
    if (sites.length === 0) return { refuse: { message: "planned.extension: baroque: no gate road to attach a new town to" } };
    sites = sites.slice(siteFrom);
    if (sites.length === 0) return { noFan: { gate: null, dir: [0, 0], depthM: 0, sites: siteFrom } };
    site = sites[0]!;
    barMarket = market;
  }
  /** §6.10 (Amendment 3): E stays on the gate road's side of the town. */
  const sideOf = (s: BaroqueSite): NonNullable<ExtensionOpts["side"]> => ({ from: barMarket!, dir: s.dir, cosMin: BAROQUE_GROW_COS });

  probeMark(ctx, "baroque sites");
  // --- the ring (§6.3)
  const ringStyle = P.style !== "baroque";
  const ringWanted = ringStyle && (townWalls.length > 0 || P.population >= RING_OPEN_MIN_POPULATION);
  let runs: RunIndex[] = [];
  inv.provisional ??= provisionalRing(old);
  const provisional = structuredClone(inv.provisional);
  let ringLine: RingLine = baroque ? { lines: [axisLine(site!, plannedSize(P.population, sizeOpts).targetAreaM2 * scale)], enclosed: barEnclosed } : provisional;
  if (ringWanted) {
    inv.geo ??= buildRing({
      walls: townWalls.length > 0 ? townWalls.map((w) => ({ path: w.path as Vec[], closed: w.closed })) : null,
      old, landmarks: landmarkPolys, wetGrown: grow(Object.values(m.water).flatMap((w) => w.area), RING_WATER_STOP_M), frame: m.frame,
      pins: Object.values(m.gates).filter((g) => g.demolishedBy === undefined && townWalls.some((w) => w.id === g.wall)).map((g) => qVec(g.at)), rng: ctx.rng("planned", "ring"),
    });
    const geo = structuredClone(inv.geo);
    runs = geo.runs.map(indexRun);
    let enclosed: Polygon[] = provisional.enclosed;
    try { enclosed = union(enclosed, geo.outlines.map((o): Polygon => ({ outer: o.outer }))); } catch { /* keep the provisional area */ }
    ringLine = { lines: runs.map((r) => r.pl), enclosed };
  }
  ctx.signal?.throwIfAborted();

  probeMark(ctx, "ring");
  // --- approach routes (lower edges tagged role=approach) feed the area's avenue preference
  const approach = liveEdges.filter((e) => e.tags?.["role"] === "approach" && e.crossing === undefined);
  let ext = growExtension(m, { targetAreaM2: plannedSize(P.population, sizeOpts).targetAreaM2 * scale, ring: ringLine, avenues: baroque ? [] : approach.map((e) => e.path as Polyline), old, ...(baroque ? { side: sideOf(site!) } : {}), ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}) });
  // §6.10: a side with no room (water, slope, the frame) hands over to the next best gate.
  let siteK = 0;
  for (let k = 1; baroque && ext.extension.length === 0 && k < Math.min(sites.length, 4); k++) {
    site = sites[k]!;
    siteK = k;
    ringLine = { lines: [axisLine(site, plannedSize(P.population, sizeOpts).targetAreaM2 * scale)], enclosed: barEnclosed };
    ext = growExtension(m, { targetAreaM2: plannedSize(P.population, sizeOpts).targetAreaM2 * scale, ring: ringLine, avenues: [], old, side: sideOf(site), ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}) });
  }
  // Infill (§6.2 step 4, Amendment 2): blocks whose empty interior joined E are demolished; their lots are re-emitted.
  const infillBlocks = new Map(ext.infill.map((x) => [x.block, x.pieces] as const));
  if (ext.overlapDropped > 0) ctx.log.warn("planned.extension: pieces of E dropped: their overlap with another piece could not be cut away", { pieces: ext.overlapDropped });
  if (ext.infill.length > 0 || ext.infillKeptLandmark.length > 0) ctx.log.info("planned.extension: infill of empty lower blocks", { blocks: ext.infill.length, areaM2: Math.round(ext.infill.reduce((a, x) => a + totalArea(x.pieces), 0)), keptForLandmark: ext.infillKeptLandmark });
  const E = new PolySet(ext.extension);
  const inner = new PolySet(ringWanted ? ringLine.enclosed : []);
  const zoneOf = (p: Vec): Zone => (inner.has(p) ? 2 : E.has(p) ? 1 : 0);

  probeMark(ctx, "planned area");
  // --- output builders
  const posOf = new Map<Id, Vec>();
  for (const n of Object.values(m.streetNodes)) posOf.set(n.id, qVec(n.at));
  const nodes: StreetNode[] = [];
  const nodeKey = new Map<string, Id>();
  const newNode = (p: Vec, type?: StreetNode["type"]): Id => {
    const at = qVec(p), k = `${at[0]},${at[1]}`;
    const f = nodeKey.get(k);
    if (f !== undefined) return f;
    const id = ctx.ids.next("streetNodes");
    nodes.push({ id, layer: L, origin: "generated", at, ...(type !== undefined ? { type } : {}) });
    posOf.set(id, at);
    nodeKey.set(k, id);
    return id;
  };
  const edges: NewEdge[] = [];
  const addEdge = (e: NewEdge): void => { if (e.from !== e.to) edges.push(e); };

  // Ring junction nodes per run: {s, id}.
  const ringNodes: { s: number; id: Id }[][] = runs.map(() => []);
  const ringNodeAt = (hit: { run: number; s: number; pt: Vec }, type: StreetNode["type"] = "junction"): Id => {
    const list = ringNodes[hit.run]!;
    const f = list.find((x) => Math.abs(x.s - hit.s) < 1.5);
    if (f !== undefined) return f.id;
    const id = newNode(hit.pt, type);
    list.push({ s: hit.s, id });
    return id;
  };

  // --- gates: demolish the town wall and its gates, join each gate to the ring
  const gateLink = new Map<Id, { ring: Id; at: Vec }>();
  const gateNodes = Object.values(m.streetNodes).filter((n) => n.type === "gate" && n.demolishedBy === undefined);
  const demolishedGates: string[] = [];
  const perceeStarts: PerceeStart[] = [];
  if (ringWanted) {
    // A town wall the ring cannot follow (INV-P2's own measure below 80%: e.g. a short harbour stub between a
    // landmark and the water, where every offset run is cut away) stays standing, with its gates. DECISIONS.md.
    const cover = runs.length > 0 ? ringCoverage(runs.map((r) => r.pl), grow(Object.values(m.water).flatMap((w) => w.area), 30)) : null;
    for (const w of townWalls) {
      const c = cover === null ? null : cover(w.path as Vec[], w.closed);
      if (inv.keep?.has(w.id) === true) { ctx.log.warn("planned.extension: the final ring does not follow a town wall; it stays", { wall: w.id }); continue; }
      if (c !== null && c < 0.8) { ctx.log.warn("planned.extension: the ring cannot follow a town wall; it stays", { wall: w.id, cover: Math.round(100 * c) }); continue; }
      dem("walls", w.id, "ring");
      for (const g of Object.values(m.gates).filter((x) => x.wall === w.id && x.demolishedBy === undefined).sort((a, b) => (a.id < b.id ? -1 : 1))) {
        dem("gates", g.id, "ring");
        demolishedGates.push(g.id);
        const hit = nearestOnRuns(runs, g.at as Vec);
        const gn = gateNodes.filter((n) => d2(n.at as Vec, g.at as Vec) < 1.5).sort((a, b) => d2(a.at as Vec, g.at as Vec) - d2(b.at as Vec, g.at as Vec))[0];
        if (hit === null || gn === undefined) continue;
        const rid = ringNodeAt(hit);
        gateLink.set(gn.id, { ring: rid, at: posOf.get(rid)! });
        if (!perceeStarts.some((x) => x.node === rid)) perceeStarts.push({ gate: g.id, node: rid, at: posOf.get(rid)! });
        const se = g.street !== undefined ? m.streetEdges[g.street] : undefined;
        addEdge({ from: gn.id, to: rid, path: [qVec(gn.at), posOf.get(rid)!], cls: se?.class ?? "street", widthM: se?.widthM ?? 8,
          // Where a landmark bends the ring away from the gate, the link itself is the junction (INV-P3).
          tags: hit.d > GATE_JUNCTION_MAX_M - 1 ? { role: "ring", link: "gate" } : { role: "gate-link" } });
      }
    }
  }

  probeMark(ctx, "gates");
  // --- lots index and lots to demolish
  const lotIndex = new LotIndex(liveLots.map((l) => ({ id: l.id, area: l.area })));
  const lotWhy = new Map<string, string>();
  const demLot = (id: string, why: string): void => { if (!landmarkLots.has(id) && !lotWhy.has(id)) lotWhy.set(id, why); };
  const frontOf = new Map<string, string[]>();
  for (const l of liveLots) { const a = frontOf.get(l.frontage) ?? []; a.push(l.id); frontOf.set(l.frontage, a); }
  const servedByLandmark = new Set<string>();
  for (const id of landmarkLots) servedByLandmark.add(m.lots[id]!.frontage);

  // --- approach re-emission: avenue inside the extension, the old class elsewhere
  const reemitted = new Set<string>();
  const avenueEdges: NewEdge[] = [];
  /** Links from a detached planned network to the nearest kept lower street (no ring, no avenue to anchor on). */
  const linkEdges: NewEdge[] = [];
  const linkJoins: { ne: NewEdge; low: StreetEdge; seg: number; f: number; pt: Vec }[] = [];
  for (const e of approach) {
    if (servedByLandmark.has(e.id)) continue;
    let from: Id = e.from, to: Id = e.to, path = e.path as Vec[];
    if (gateLink.has(to) && !gateLink.has(from)) { [from, to] = [to, from]; path = [...path].reverse(); }
    const pieces = splitZones(path, zoneOf);
    const aveLen = pieces.filter((p) => p.zone === 1).reduce((s, p) => s + pathLen(p.pts), 0);
    if (aveLen < 10 || pieces.every((p) => p.zone === 2)) continue;
    // Piece end nodes.
    const link = gateLink.get(from);
    let startNode: Id = from;
    if (link !== undefined) {
      // The ring junction replaces the stretch from the gate to the ring.
      while (pieces.length > 1 && pieces[0]!.zone === 2) pieces.shift();
      pieces[0]!.pts[0] = link.at;
      startNode = link.ring;
    }
    const out: NewEdge[] = [];
    let ok = true;
    for (let k = 0; k < pieces.length; k++) {
      const pc = pieces[k]!;
      const a = k === 0 ? startNode : out[k - 1]!.to;
      let b: Id;
      if (k === pieces.length - 1) b = to;
      else {
        const X = pc.pts[pc.pts.length - 1]!;
        const next = pieces[k + 1]!;
        if (ringWanted && ((pc.zone === 2 && next.zone === 1) || (pc.zone === 1 && next.zone === 2))) {
          const hit = nearestOnRuns(runs, X);
          if (hit !== null && hit.d < 6) { b = ringNodeAt(hit); pc.pts[pc.pts.length - 1] = posOf.get(b)!; next.pts[0] = posOf.get(b)!; } else b = newNode(X, "junction");
        } else b = newNode(X, "junction");
      }
      const avenue = pc.zone === 1;
      out.push({ from: a, to: b, path: pc.pts, cls: avenue ? "avenue" : e.class, widthM: avenue ? AVENUE_WIDTH_M : e.widthM, ...(e.name !== undefined ? { name: e.name } : {}), ...(e.tags !== undefined ? { tags: { ...e.tags } } : {}) });
    }
    // A landmark lot in an avenue's corridor would block it: keep the old edge instead.
    for (const ne of out) {
      if (ne.cls !== "avenue") continue;
      if (lotsInCorridor(ne.path, ne.widthM, lotIndex).some((id) => landmarkLots.has(id))) ok = false;
    }
    if (!ok) continue;
    reemitted.add(e.id);
    avenueEdges.push(...out.filter((o) => o.cls === "avenue"));
    for (const ne of out) addEdge(ne);
  }

  probeMark(ctx, "approaches");
  // --- ring edges (one per stretch between junctions)
  const ringEdges: NewEdge[] = [];
  runs.forEach((r, k) => {
    const list = [...ringNodes[k]!].sort((a, b) => a.s - b.s);
    // A run with no junction (a wall without a gate on it, or one whose gate found no link) still gets its edges, so a
    // demolished wall stays covered (INV-P2); the link step below joins the piece to the nearest lower street (INV-07).
    const total = r.cum[r.cum.length - 1]!;
    if (r.run.closed) {
      if (list.length === 0) list.push({ s: 0, id: newNode(subPath(r, 0, 0)[0]!, "junction") });
      if (list.length === 1) { const s = (list[0]!.s + total / 2) % total; list.push({ s, id: newNode(subPath(r, s, s)[0]!, "junction") }); list.sort((a, b) => a.s - b.s); }
      for (let i = 0; i < list.length; i++) {
        const a = list[i]!, b = list[(i + 1) % list.length]!;
        ringEdges.push({ from: a.id, to: b.id, path: subPath(r, a.s, b.s), cls: "boulevard", widthM: RING_WIDTH_M, name: "Ring Boulevard", tags: { role: "ring" } });
      }
    } else {
      const startId = newNode(r.pl[0]!, "end"), endId = newNode(r.pl[r.pl.length - 1]!, "end");
      const chain = [{ s: 0, id: startId }, ...list.filter((x) => x.s > 0.5 && x.s < total - 0.5), { s: total, id: endId }];
      // Junctions at the very ends reuse the end nodes.
      for (let i = 0; i + 1 < chain.length; i++) ringEdges.push({ from: chain[i]!.id, to: chain[i + 1]!.id, path: subPath(r, chain[i]!.s, chain[i + 1]!.s), cls: "boulevard", widthM: RING_WIDTH_M, name: "Ring Boulevard", tags: { role: "ring" } });
      for (const x of list) if (x.s <= 0.5 || x.s >= total - 0.5) { const tgt = x.s <= 0.5 ? startId : endId; if (tgt !== x.id) addEdge({ from: x.id, to: tgt, path: [posOf.get(x.id)!, posOf.get(tgt)!], cls: "boulevard", widthM: RING_WIDTH_M, tags: { role: "ring" } }); }
    }
  });
  for (const re of ringEdges) addEdge(re);

  probeMark(ctx, "ring edges");
  // --- percées through the old core (§6.8)
  const perceeLots: PerceeLot[] = [];
  const keepBlocks = new Set<string>();
  const perceeStats: Record<string, number> = {};
  const perceeCount = (ctx.layer.params as { percees?: number }).percees ?? 0;
  if (perceeCount > 0 && ringWanted) {
    ctx.signal?.throwIfAborted();
    // The ring's lots go first: a lot re-emitted by a percée must not sit in the ring corridor.
    for (const re of ringEdges) for (const id of lotsInCorridor(re.path, re.widthM, lotIndex, STRICT_M2)) demLot(id, "ring");
    const pr = cutPercees({
      m, count: perceeCount, starts: perceeStarts,
      lowerEdges: liveEdges.filter((e) => !reemitted.has(e.id) && !gone.has(e.id)), newEdges: [...edges],
      landmarkPolys, servedByLandmark, lots: liveLots, lotIndex, skipLots: new Set(lotWhy.keys()), posOf,
      newNode: (p, t) => newNode(p, t), rng: (k) => ctx.rng("percee", k), info: (msg, fl) => ctx.log.info(msg, fl),
    });
    for (const id of pr.cutEdges) dem("streetEdges", id, "percee");
    for (const id of pr.demolishLots) demLot(id, "percee");
    if (pr.dropNew.size > 0) { const keep = edges.filter((e) => !pr.dropNew.has(e)); edges.length = 0; edges.push(...keep); }
    for (const e of pr.edges) addEdge(e);
    perceeLots.push(...pr.lots);
    for (const [k, v] of Object.entries(pr.stats)) perceeStats[`percee_${k}`] = v;
  }

  probeMark(ctx, "percees");
  // --- baroque palace and fan (§6.10): a capital gets a palace at the far end and 3 or 5 avenues from its forecourt
  let fan: Fan | null = null;
  let fanApex: Id | null = null, gateEntry: Id | null = null;
  const netStats: Record<string, number> = {};
  if (baroque && site !== null && P.capital === true && ext.extension.length === 0) return { noFan: { gate: site.gate, dir: site.dir, depthM: 1, sites: siteFrom + siteK + 1 } };
  if (baroque && site !== null && P.capital === true && ext.extension.length > 0) {
    let extent = 0;
    for (const p of ext.extension) for (const q of p.outer) extent = Math.max(extent, (q[0] - site.at[0]) * site.dir[0] + (q[1] - site.at[1]) * site.dir[1]);
    const eTest = new PolyTest(ext.extension);
    // Lower blocks that will stay (cut out of the planned blocks below): any block with no lots, a landmark lot, a
    // lot kept by a percée, or a lot whose centroid is outside E (such a lot may stay). The palace block must not
    // overlap one (INV-L2): E reaches into a big kept block whose empty part is not infill (baroque-residenz s8, Step 21a).
    const lotsOfLower = new Map<string, Lot[]>();
    for (const l of liveLots) { const a = lotsOfLower.get(l.block); if (a === undefined) lotsOfLower.set(l.block, [l]); else a.push(l); }
    const ePieces = boxed(ext.extension);
    const keptLower: { p: Polygon; bb: [number, number, number, number] }[] = [];
    for (const b of Object.values(m.blocks).filter((x) => x.demolishedBy === undefined && !infillBlocks.has(x.id)).sort((a, c) => (a.id < c.id ? -1 : 1))) {
      const bb = polyBox(b.area);
      if (!ePieces.some((o) => o.minX <= bb[2] && o.maxX >= bb[0] && o.minY <= bb[3] && o.maxY >= bb[1])) continue;
      const ls = lotsOfLower.get(b.id) ?? [];
      const goes = ls.length > 0 && !keepBlocks.has(b.id) && ls.every((l) => lotWhy.has(l.id) || (!landmarkLots.has(l.id) && E.has(vertexMean(l.area.outer))));
      if (!goes) keptLower.push({ p: b.area as Polygon, bb });
    }
    const palaceOk = (pal: Polygon): boolean => {
      const [x0, y0, x1, y1] = polyBox(pal);
      return !keptLower.some((k) => k.bb[0] <= x1 + 1 && k.bb[2] >= x0 - 1 && k.bb[1] <= y1 + 1 && k.bb[3] >= y0 - 1 && polygonsOverlap(pal, k.p) && intersectionArea(grow([pal], 1)[0] ?? pal, k.p) > 0.05);
    };
    fan = planFan({ site, inE: (p) => eTest.has(p), extent, roads: avenueEdges.map((e) => e.path), palaceOk });
    // §6.10 (Amendment 3): a capital never ships without its palace; the caller tries the next side, then refuses.
    if (fan === null) return { noFan: { gate: site.gate, dir: site.dir, depthM: Math.max(1, Math.round(extent)), sites: siteFrom + siteK + 1 } };
    else {
      fanApex = newNode(fan.apex, "junction");
      const front = newNode(fan.front, "end");
      addEdge({ from: fanApex, to: front, path: [posOf.get(fanApex)!, posOf.get(front)!], cls: "street", widthM: FORECOURT_WIDTH_M, tags: { role: "forecourt" } });
      // planFan samples the corridor along the ray only: its round end cap (13 m past the end) can reach a landmark
      // lot, which is never demolished (INV-P4, baroque-residenz s7). Such a ray is shortened 5 m at a time.
      // Nor does it see a kept wall: with infill, E lies on both sides of one, and a ray crossed it away from its
      // gates (INV-C1, baroque-residenz s6). Such a ray ends FAN_WALL_CLEAR_M before the wall.
      const lmIdx = new LotIndex(landmarkPolys.map((p, i) => ({ id: String(i), area: p })));
      const wallPaths = Object.values(m.walls).filter((w) => w.demolishedBy === undefined && !gone.has(w.id)).sort((x, y) => (x.id < y.id ? -1 : 1)).map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path) as Vec[]);
      fan.rays.forEach((r, k) => {
        const a = r[0]!, len0 = d2(a, r[1]!);
        let tw = Infinity;
        for (const wp of wallPaths) for (let i = 0; i < wp.length - 1; i++) { const x = segIntersect(a, r[1]!, wp[i]!, wp[i + 1]!); if (x !== null && x.t < tw) tw = x.t; }
        let lenW = len0;
        if (tw !== Infinity) lenW = Math.max(5, Math.floor((tw * len0 - FAN_WALL_CLEAR_M) / 5) * 5);
        let end = lenW < len0 ? lerp(a, r[1]!, lenW / len0) : r[1]!;
        for (let len = lenW; len > 5 && lotsInCorridor([a, end], AVENUE_WIDTH_M, lmIdx, 0.5).length > 0; ) {
          len -= 5;
          end = lerp(a, r[1]!, len / len0);
        }
        const e = newNode(end, "end");
        const ne: NewEdge = { from: fanApex!, to: e, path: [posOf.get(fanApex!)!, posOf.get(e)!], cls: "avenue", widthM: AVENUE_WIDTH_M, tags: { role: "fan", ray: String(k) } };
        addEdge(ne);
        avenueEdges.push(ne);
      });
      netStats["fanRays"] = fan.rays.length;
    }
    // The square at the gate: the node where the gate road's avenue enters E.
    let bd = Infinity;
    for (const ae of avenueEdges) {
      if (ae.tags?.["role"] !== "approach") continue;
      for (const n of [ae.from, ae.to]) { const d = d2(posOf.get(n)!, site.at); if (d < bd) { bd = d; gateEntry = n; } }
    }
  }

  probeMark(ctx, "baroque fan");
  // --- the planned street network (§6.4)
  if (ext.extension.length > 0) {
    ctx.signal?.throwIfAborted();
    const anchorEdges = [...ringEdges, ...avenueEdges].filter((e) => e.from !== e.to && edges.includes(e));
    const anchorList: Anchor[] = anchorEdges.map((e) => {
      const path = e.path.map((p) => qVec(p));
      path[0] = posOf.get(e.from)!;
      path[path.length - 1] = posOf.get(e.to)!;
      return { path, widthM: e.widthM, ring: e.tags?.["role"] === "ring", from: e.from, to: e.to };
    });
    // With no ring and no avenue in E the streets would reach nothing: kept lower streets that run through E
    // serve as anchors instead (not re-emitted here; the planarizing below joins them).
    if (anchorList.length === 0) {
      const nearE = new SegmentIndex(50);
      for (const p of ext.extension) nearE.addPolygon(p);
      const through = liveEdges.filter((e) => !reemitted.has(e.id) && e.crossing === undefined && e.class !== "path" && e.class !== "quay" && (() => { const sm = sample(e.path as Vec[], 10); return sm.filter((p) => E.has(p) || nearE.nearest(p, 120) !== Infinity).length >= 1; })()).slice(0, 12);
      for (const e of through) anchorList.push({ path: e.path.map((p) => qVec(p)), widthM: e.widthM, ring: false, from: e.from, to: e.to });
    }
    const market = Object.values(m.landmarks).filter((l) => l.type === "market" && l.demolishedBy === undefined).sort((a, b) => Number(a.tags?.["goods"] !== undefined) - Number(b.tags?.["goods"] !== undefined) || (a.id < b.id ? -1 : 1))[0];
    const oldPts = old.flatMap((o) => o.outer);
    const centre: Vec = market !== undefined ? (market.at as Vec) : [oldPts.reduce((s, p) => s + p[0], 0) / oldPts.length, oldPts.reduce((s, p) => s + p[1], 0) / oldPts.length];
    const water = Object.values(m.water).sort((a, b) => (a.id < b.id ? -1 : 1)).flatMap((w) => w.area);
    // Kept lower streets: parcel cut lines (§6.4 patchwork) and corridors the streamlines keep clear of [Amendment 5].
    const keptStreets = liveEdges.filter((e) => !reemitted.has(e.id) && !gone.has(e.id) && e.crossing === undefined && e.class !== "path" && e.class !== "quay");
    // §6.4 "kept lower street edge": kept paths are corridors too (Step 25b3), but no parcel cut lines.
    const keptPaths = liveEdges.filter((e) => !reemitted.has(e.id) && !gone.has(e.id) && e.crossing === undefined && e.class === "path");
    const net = buildPlannedNetwork({
      regions: ext.extension,
      obstacles: [...water, ...landmarkPolys, ...(fan !== null ? grow([fan.palace], FORECOURT_M + 6) : [])],
      barriers: Object.values(m.walls).filter((w) => w.demolishedBy === undefined && !gone.has(w.id)).sort((a, b) => (a.id < b.id ? -1 : 1)).map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path) as Vec[]),
      waterLines: water.flatMap((p) => [{ pl: p.outer, closed: true }, ...(p.holes ?? []).map((h) => ({ pl: h, closed: true }))]),
      ringLines: runs.map((r) => ({ pl: r.pl, closed: r.run.closed })),
      anchors: anchorList,
      market: centre,
      style: P.style as PlannedStyle,
      ...(baroque && site !== null ? { gridDir: site.dir } : {}),
      globalRng: ctx.rng("field", "global"),
      seedsRng: ctx.rng("field", "seeds"),
      dsep: blockSeparation(baroque, ctx.rng("blocks", "sep")),
      old,
      keptStreets: [...keptStreets, ...keptPaths].map((e) => ({ path: e.path as Vec[], widthM: e.widthM })),
      ...((P as { patchwork?: boolean }).patchwork === true && !baroque ? { patchwork: {
        // §6.4: parcels split first along the ring, avenues and kept lower streets that run through E.
        cutLines: [...anchorList.map((a) => a.path), ...keptStreets.map((e) => e.path as Vec[])],
        rng: (k: string | number) => ctx.rng("parcel", k),
      } } : {}),
      ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}),
    });
    const deg = net.nodes.map(() => 0);
    for (const e of net.edges) { deg[e.a]!++; deg[e.b]!++; }
    const ids = new Map<number, Id>();
    const idOf = (i: number): Id => { let id = ids.get(i); if (id === undefined) { const n = net.nodes[i]!; id = n.id ?? newNode(n.at, deg[i]! > 1 ? "junction" : "end"); ids.set(i, id); } return id; };
    // Anchors are replaced by their pieces, in order along them.
    const pieces = new Map<number, typeof net.edges>();
    for (const e of net.edges) if (e.anchor !== null) { const l = pieces.get(e.anchor) ?? []; l.push(e); pieces.set(e.anchor, l); }
    anchorEdges.forEach((ae, k) => {
      const list = (pieces.get(k) ?? []).sort((a, b) => a.s - b.s);
      if (list.length <= 1) return;
      const at = edges.indexOf(ae);
      edges.splice(at, 1, ...list.map((pc): NewEdge => ({ ...ae, from: idOf(pc.a), to: idOf(pc.b), path: pc.path, ...(ae.tags !== undefined ? { tags: { ...ae.tags } } : {}) })));
    });
    let planned = 0, plannedAvenues = 0;
    for (const e of net.edges) {
      if (e.anchor !== null) continue;
      let cls = e.cls!, widthM = e.widthM;
      // A planned avenue whose corridor would take a landmark lot stays a street.
      if (cls === "avenue" && lotsInCorridor(e.path, widthM, lotIndex).some((id) => landmarkLots.has(id))) { cls = "street"; widthM = PLANNED_MAJOR_STREET_M; }
      const ne: NewEdge = { from: idOf(e.a), to: idOf(e.b), path: e.path, cls, widthM, tags: { role: e.role ?? "planned", family: e.family! } };
      addEdge(ne);
      planned++;
      if (cls === "avenue") { avenueEdges.push(ne); plannedAvenues++; }
    }
    if (net.edges.length > 0) {
      // Each connected piece of the new network that reaches no kept lower street (and not the frame) gets one
      // straight link to the nearest kept lower street. (A fan or ring with no approach avenue is such a piece.)
      const lows = liveEdges.filter((e) => !reemitted.has(e.id) && !gone.has(e.id)).filter((e) => e.crossing === undefined && e.class !== "path" && e.class !== "quay");
      const par = new Map<Id, Id>();
      const find = (x: Id): Id => { let r = x; while ((par.get(r) ?? r) !== r) r = par.get(r)!; return r; };
      const union = (a: Id, b: Id): void => { const ra = find(a), rb = find(b); if (ra !== rb) par.set(ra < rb ? rb : ra, ra < rb ? ra : rb); };
      const lowerNodes = new Set<Id>();
      for (const e of liveEdges) if (!reemitted.has(e.id) && !gone.has(e.id)) { union(e.from, e.to); lowerNodes.add(e.from); lowerNodes.add(e.to); }
      const newIds = new Set<Id>();
      for (const e of edges) { union(e.from, e.to); newIds.add(e.from); newIds.add(e.to); }
      const comps = new Map<Id, Id[]>();
      for (const id of [...newIds].sort()) { const r = find(id); const l = comps.get(r) ?? []; l.push(id); comps.set(r, l); }
      const compAttached = new Set<Id>();
      for (const id of lowerNodes) compAttached.add(find(id));
      // A link never crosses a kept wall (INV-C1): the walls here stay (baroque) or are those of lower layers.
      const wallPls = Object.values(m.walls).filter((w) => w.demolishedBy === undefined && !gone.has(w.id)).map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path) as Vec[]);
      const crossesWall = (a: Vec, b: Vec): boolean => wallPls.some((pl) => { for (let k = 0; k < pl.length - 1; k++) if (segIntersect(a, b, pl[k]!, pl[k + 1]!) !== null) return true; return false; });
      const fr = m.frame;
      const onFrameP = (p: Vec): boolean => p[0] <= fr.minX || p[0] >= fr.maxX || p[1] <= fr.minY || p[1] >= fr.maxY;
      for (const [root, list] of [...comps].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        if (compAttached.has(root) || list.some((id) => onFrameP(posOf.get(id)!))) continue;
        let best: { i: Id; q: Vec; d: number; low: StreetEdge; seg: number } | null = null;
        for (const i of list) for (const e of lows) { const c = closestOnPolyline(posOf.get(i)!, e.path as Vec[]); if ((best === null || c.d < best.d) && !crossesWall(posOf.get(i)!, c.pt)) best = { i, q: c.pt, d: c.d, low: e, seg: c.seg }; }
        if (best === null || best.d < 1) continue;
        const lp = best.low.path as Vec[], q = qVec(best.q);
        const atEnd = d2(q, lp[0]!) < 1 ? best.low.from : d2(q, lp[lp.length - 1]!) < 1 ? best.low.to : null;
        const toId = atEnd ?? newNode(q, "junction");
        const ne: NewEdge = { from: best.i, to: toId, path: [posOf.get(best.i)!, atEnd !== null ? posOf.get(atEnd)! : q], cls: "street", widthM: PLANNED_MAJOR_STREET_M, tags: { role: "planned-link", family: "major" } };
        if (lotsInCorridor(ne.path, ne.widthM, lotIndex).some((id) => landmarkLots.has(id))) continue;
        // A link that meets water is a bridge over that water (when it crosses exactly one body).
        const wet = Object.values(m.water).filter((w) => w.demolishedBy === undefined && w.area.some((pg) => { const a = ne.path[0]!, b = ne.path[1]!; for (let k = 0; k <= 40; k++) if (pointInPolygon([a[0] + ((b[0] - a[0]) * k) / 40, a[1] + ((b[1] - a[1]) * k) / 40], pg)) return true; return false; }));
        if (wet.length > 1) continue;
        if (wet.length === 1) ne.crossing = { type: "bridge", over: wet[0]!.id };
        addEdge(ne);
        linkEdges.push(ne);
        if (atEnd === null) { const a = lp[best.seg]!, b = lp[best.seg + 1]!; linkJoins.push({ ne, low: best.low, seg: best.seg, f: d2(a, q) / (d2(a, b) || 1), pt: q }); }
      }
    }
    Object.assign(netStats, { majors: net.stats.major, minors: net.stats.minor, planned, plannedAvenues, ...(net.stats.parcels !== undefined ? { parcels: net.stats.parcels, seams: net.stats.seams ?? 0 } : {}), ...(net.stats.diagonals !== undefined ? { diagonals: net.stats.diagonals } : {}) });
  }

  probeMark(ctx, "network/streamlines");
  // --- demolition of lots
  // A lot clear of E's boundary is wholly inside or outside E: one point test decides; others are clipped.
  const eLots = new PolySet(ext.extension);
  const eBoxes = boxed(ext.extension);
  const eBoundary = new SegmentIndex(50);
  for (const p of ext.extension) eBoundary.addPolygon(p);
  for (const l of liveLots) {
    if (landmarkLots.has(l.id) || lotWhy.has(l.id)) continue;
    let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
    for (const [x, y] of l.area.outer) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
    const near = eBoxes.filter((o) => o.minX <= xe && o.maxX >= xs && o.minY <= ye && o.maxY >= ys);
    if (near.length === 0) continue;
    const c: Vec = [(xs + xe) / 2, (ys + ye) / 2];
    const r = Math.sqrt((xe - xs) ** 2 + (ye - ys) ** 2) / 2 + 0.01;
    if (eBoundary.nearest(c, r) === Infinity) { if (eLots.has(l.area.outer[0]!)) demLot(l.id, "planned-extension"); continue; }
    if (intersectionArea(l.area, near.map((o) => o.poly)) > 1) demLot(l.id, "planned-extension");
  }
  for (const re of ringEdges) for (const id of lotsInCorridor(re.path, re.widthM, lotIndex, STRICT_M2)) demLot(id, "ring");
  for (const ae of [...avenueEdges, ...linkEdges]) for (const id of lotsInCorridor(ae.path, ae.widthM, lotIndex, STRICT_M2)) demLot(id, "planned-extension");
  for (const id of reemitted) { dem("streetEdges", id, "planned-extension"); for (const lid of frontOf.get(id) ?? []) demLot(lid, "planned-extension"); }
  // Percée lots in the extension or in a ring / avenue corridor are not re-emitted (those would take them anyway).
  if (perceeLots.length > 0) {
    const idx = new LotIndex(perceeLots.map((pl, i) => ({ id: String(i), area: pl.area })));
    const drop = new Set<string>();
    for (const re of [...ringEdges, ...avenueEdges, ...linkEdges]) for (const id of lotsInCorridor(re.path, re.widthM, idx, STRICT_M2)) drop.add(id);
    perceeLots.forEach((pl, i) => {
      if (drop.has(String(i))) return;
      let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
      for (const [x, y] of pl.area.outer) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
      const near = eBoxes.filter((o) => o.minX <= xe && o.maxX >= xs && o.minY <= ye && o.maxY >= ys);
      if (near.length > 0 && intersectionArea(pl.area, near.map((o) => o.poly)) > 1) drop.add(String(i));
    });
    const keep = perceeLots.filter((_, i) => !drop.has(String(i)));
    perceeStats["percee_lotsInExtension"] = perceeLots.length - keep.length;
    perceeLots.length = 0;
    perceeLots.push(...keep);
    for (const l of perceeLots) keepBlocks.add(l.src.block);
  }

  probeMark(ctx, "lot demolition");
  // --- street edges inside E that serve nothing
  const served = new Set<string>(servedByLandmark);
  for (const l of liveLots) if (!lotWhy.has(l.id)) served.add(l.frontage);
  const candidates = liveEdges.filter((e) => !reemitted.has(e.id) && e.crossing === undefined && e.class !== "quay" && e.tags?.["role"] !== "approach" && !served.has(e.id)
    && (() => { const s = sample(e.path as Vec[], 10); return s.filter((p) => E.has(p)).length >= 0.9 * s.length; })());
  const f = m.frame;
  const onFrame = (p: Vec): boolean => p[0] <= f.minX || p[0] >= f.maxX || p[1] <= f.minY || p[1] >= f.maxY;
  const alive = new Map<string, { a: Id; b: Id }>();
  for (const e of liveEdges) if (!reemitted.has(e.id) && !gone.has(e.id)) alive.set(e.id, { a: e.from, b: e.to });
  newEdgeKeys(edges).forEach((ne, i) => alive.set(`new${i}`, ne));
  const connected = (): boolean => {
    const parent = new Map<Id, Id>();
    const find = (x: Id): Id => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; let c = x; while (parent.get(c) !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; } return r; };
    for (const { a, b } of alive.values()) { if (!parent.has(a)) parent.set(a, a); if (!parent.has(b)) parent.set(b, b); }
    for (const { a, b } of alive.values()) { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); }
    const comps = new Map<Id, { n: number; frame: boolean; fc: number }>();
    compOf.clear();
    for (const id of parent.keys()) { const r = find(id); const c = comps.get(r) ?? { n: 0, frame: false, fc: 0 }; c.n++; if (onFrame(posOf.get(id)!)) { c.frame = true; c.fc++; } comps.set(r, c); compOf.set(id, c); }
    summary = [...comps.values()];
    if (comps.size <= 1) return true;
    const big = [...comps.entries()].sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1))[0]![0];
    return [...comps.entries()].every(([r, c]) => r === big || c.frame);
  };
  // The components of the last connected() count, updated when a removal only drops end nodes.
  const compOf = new Map<Id, { n: number; fc: number }>();
  let summary: { n: number; fc: number }[] = [];
  const deg = new Map<Id, number>();
  for (const { a, b } of alive.values()) { deg.set(a, (deg.get(a) ?? 0) + 1); deg.set(b, (deg.get(b) ?? 0) + 1); }
  /** connected() after removing an edge whose end(s) `gone` lost their last edge (the rest of each component unchanged); null if unsure (a tie for the largest component). */
  /** connected() on the summary; null on a tie for the largest component (the full count breaks ties by root id). */
  const valid = (): boolean | null => {
    let max = -1, ties = 0;
    for (const c of summary) { if (c.n > max) { max = c.n; ties = 1; } else if (c.n === max) ties++; }
    const live = summary.filter((c) => c.n > 0);
    return live.length <= 1 ? true : ties > 1 ? null : live.every((c) => c.n === max || c.fc > 0);
  };
  /** connected() after removing an edge whose end(s) `goneNodes` lost their last edge (the rest of each component unchanged). */
  const afterDrop = (goneNodes: readonly Id[]): boolean | null => {
    for (const x of goneNodes) { const c = compOf.get(x)!; c.n--; if (onFrame(posOf.get(x)!)) c.fc--; }
    const ok = valid();
    if (ok !== true) for (const x of goneNodes) { const c = compOf.get(x)!; c.n++; if (onFrame(posOf.get(x)!)) c.fc++; }
    else for (const x of goneNodes) compOf.delete(x);
    return ok;
  };
  /** connected() after removing a bridge that cut `side` (a whole component now) off the rest of its component. */
  const afterSplit = (side: ReadonlySet<Id>): boolean | null => {
    let first: Id | undefined, fc = 0;
    for (const x of side) { first ??= x; if (onFrame(posOf.get(x)!)) fc++; }
    const c = compOf.get(first!)!, ns = { n: side.size, fc };
    c.n -= ns.n; c.fc -= fc;
    summary.push(ns);
    const ok = valid();
    if (ok === true) for (const x of side) compOf.set(x, ns);
    else { summary.pop(); c.n += ns.n; c.fc += fc; }
    return ok;
  };
  // Speed-up (same answers as connected() alone): while connected() holds, removing an edge whose ends stay
  // joined by another path leaves every component as it was, so connected() still holds. A bidirectional
  // search answers that locally; only a bridge needs the full count.
  const adj = new Map<Id, string[]>();
  for (const [k, { a, b }] of alive) { for (const n of [a, b]) { const l = adj.get(n); if (l === undefined) adj.set(n, [k]); else l.push(k); } }
  /** true if a and b are still joined, else the (closed) component found on one side. */
  const stillJoined = (a: Id, b: Id): true | Set<Id> => {
    if (a === b) return true;
    const seen = [new Set<Id>([a]), new Set<Id>([b])], front: Id[][] = [[a], [b]];
    for (;;) {
      const s = front[0]!.length <= front[1]!.length ? 0 : 1;
      if (front[s]!.length === 0) return seen[s]!;
      const next: Id[] = [];
      for (const x of front[s]!) for (const k of adj.get(x) ?? []) {
        const r = alive.get(k);
        if (r === undefined) continue;
        const y = r.a === x ? r.b : r.a;
        if (seen[1 - s]!.has(y)) return true;
        if (!seen[s]!.has(y)) { seen[s]!.add(y); next.push(y); }
      }
      front[s] = next;
    }
  };
  if (candidates.length > 0 && connected()) {
    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      for (const e of candidates) {
        const rec = alive.get(e.id);
        if (rec === undefined) continue;
        alive.delete(e.id);
        const da = deg.get(rec.a)! - 1, db = rec.a === rec.b ? da - 1 : deg.get(rec.b)! - 1;
        const goneNodes = rec.a === rec.b ? (db === 0 ? [rec.a] : []) : [...(da === 0 ? [rec.a] : []), ...(db === 0 ? [rec.b] : [])];
        const sj = goneNodes.length > 0 ? null : stillJoined(rec.a, rec.b);
        let ok: boolean | null = goneNodes.length > 0 ? afterDrop(goneNodes) : sj === true ? true : afterSplit(sj!);
        if (ok === null) {
          ok = connected();
          // Refused: the summary describes the graph without the edge; put the edge back into it.
          if (!ok) {
            const ca = compOf.get(rec.a), cb = compOf.get(rec.b), fa = onFrame(posOf.get(rec.a)!) ? 1 : 0, fb = onFrame(posOf.get(rec.b)!) ? 1 : 0;
            if (ca === undefined && cb === undefined) { const c = { n: rec.a === rec.b ? 1 : 2, fc: rec.a === rec.b ? fa : fa + fb }; summary.push(c); compOf.set(rec.a, c); compOf.set(rec.b, c); }
            else if (ca === undefined) { cb!.n++; cb!.fc += fa; compOf.set(rec.a, cb!); }
            else if (cb === undefined) { ca.n++; ca.fc += fb; compOf.set(rec.b, ca); }
            else if (ca !== cb) {
              ca.n += cb.n; ca.fc += cb.fc;
              summary.splice(summary.indexOf(cb), 1);
              for (const [k, c] of compOf) if (c === cb) compOf.set(k, ca);
            }
          }
        }
        if (ok) { dem("streetEdges", e.id, "planned-extension"); changed = true; deg.set(rec.a, deg.get(rec.a)! - 1); if (rec.b !== rec.a) deg.set(rec.b, deg.get(rec.b)! - 1); else deg.set(rec.a, deg.get(rec.a)! - 1); }
        else alive.set(e.id, rec);
      }
      if (!changed) break;
    }
  }
  const lowerKept = (): StreetEdge[] => liveEdges.filter((e) => !reemitted.has(e.id) && !gone.has(e.id));

  probeMark(ctx, "unserving edges");
  // --- planarize (§6.5): a kept lower street that a new edge crosses is re-emitted split at a new junction.
  // A re-emitted piece of a lower street is a planned edge too: where it crosses another kept lower street (a crossing
  // the lower layer left, ring-city s10: a town approach street looping across its neighbour 1.3 m short of its end,
  // Step 21k), the next pass splits both at a junction. Later passes see only the pieces the pass before re-emitted.
  let fresh: Set<NewEdge> | null = null;
  for (let pass = 0; pass < 4 && (fresh === null || fresh.size > 0); pass++) {
    const lowSeg: { e: StreetEdge; i: number }[] = [];
    const grid = new SpatialGrid(60);
    for (const e of lowerKept()) {
      if (e.crossing !== undefined) continue;
      for (let i = 0; i < e.path.length - 1; i++) {
        const a = e.path[i]!, b = e.path[i + 1]!;
        grid.insert(String(lowSeg.length), { minX: Math.min(a[0], b[0]), minY: Math.min(a[1], b[1]), maxX: Math.max(a[0], b[0]), maxY: Math.max(a[1], b[1]) });
        lowSeg.push({ e, i });
      }
    }
    interface Cross { tNode?: Id; /** The crossing is at this end node of the lower edge: only the new edge is split. */ lNode?: Id; ne: NewEdge; nSeg: number; nf: number; low: StreetEdge; lSeg: number; lf: number; pt: Vec }
    const found: Cross[] = [];
    for (const ne of edges) {
      if (fresh !== null && !fresh.has(ne)) continue;
      const n = ne.path.length - 1;
      for (let i = 0; i < n; i++) {
        const a = ne.path[i]!, b = ne.path[i + 1]!;
        const la = d2(a, b);
        for (const k of grid.query({ minX: Math.min(a[0], b[0]), minY: Math.min(a[1], b[1]), maxX: Math.max(a[0], b[0]), maxY: Math.max(a[1], b[1]) })) {
          const { e, i: j } = lowSeg[Number(k)]!;
          const c = e.path[j]!, d = e.path[j + 1]!;
          const h = segIntersect(a, b, c, d);
          if (h === null) continue;
          const lc = d2(c, d);
          // At the lower edge's own end: the new edge is split at that end node (unless it already ends there).
          const lowStart = j === 0 && h.u * lc < 0.6, lowEnd = j === e.path.length - 2 && (1 - h.u) * lc < 0.6;
          if (lowStart || lowEnd) {
            const nd = lowStart ? e.from : e.to;
            if (nd === ne.from || nd === ne.to || (i === 0 && h.t * la < 0.6) || (i === n - 1 && (1 - h.t) * la < 0.6)) continue;
            if (found.some((f) => f.ne === ne && f.lNode === nd)) continue;
            found.push({ ne, nSeg: i, nf: h.t, low: e, lSeg: j, lf: h.u, pt: posOf.get(nd)!, lNode: nd });
            continue;
          }
          // An end of the new edge on the lower edge's side (a T): the lower edge is split at that end node.
          const atStart = i === 0 && h.t * la < 0.6, atEnd = i === n - 1 && (1 - h.t) * la < 0.6;
          if (atStart || atEnd) {
            const nd = atStart ? ne.from : ne.to;
            if (nd === e.from || nd === e.to || found.some((f) => f.tNode === nd && f.low === e)) continue;
            found.push({ ne, nSeg: i, nf: h.t, low: e, lSeg: j, lf: h.u, pt: posOf.get(nd)!, tNode: nd });
            continue;
          }
          if (found.some((f) => f.ne === ne && f.low === e && d2(f.pt, h.pt) < 0.6)) continue;
          found.push({ ne, nSeg: i, nf: h.t, low: e, lSeg: j, lf: h.u, pt: qVec(h.pt) });
        }
      }
    }
    if (fresh === null) for (const j of linkJoins) if (!reemitted.has(j.low.id)) found.push({ ne: j.ne, nSeg: 0, nf: 1, low: j.low, lSeg: j.seg, lf: j.f, pt: j.pt, tNode: j.ne.to });
    // Crossing a street that a landmark lot fronts: the planned edge is dropped instead (not a ring gate
    // link, which INV-P3 needs: that street is split and its landmark lot keeps the old edge as frontage).
    const dropped = new Set<NewEdge>(found.filter((f) => f.lNode === undefined && servedByLandmark.has(f.low.id) && !(f.ne.tags?.["role"] === "ring" && f.ne.tags?.["link"] === "gate")).map((f) => f.ne));
    const hitsLow = new Map<Id, { e: StreetEdge; hits: PathHit[] }>();
    const hitsNew = new Map<NewEdge, PathHit[]>();
    for (const f of found) {
      if (dropped.has(f.ne)) continue;
      const node = f.tNode ?? f.lNode ?? newNode(f.pt, "junction");
      if (f.lNode === undefined) {
        const hl = hitsLow.get(f.low.id) ?? { e: f.low, hits: [] };
        if (!hl.hits.some((x) => x.node === node)) hl.hits.push({ seg: f.lSeg, f: f.lf, pt: f.pt, node });
        hitsLow.set(f.low.id, hl);
      }
      if (f.tNode !== undefined) continue;
      const hn = hitsNew.get(f.ne) ?? [];
      if (!hn.some((x) => x.node === node)) hn.push({ seg: f.nSeg, f: f.nf, pt: f.pt, node });
      hitsNew.set(f.ne, hn);
    }
    const kept: NewEdge[] = [];
    for (const ne of edges) {
      if (dropped.has(ne)) continue;
      const hn = hitsNew.get(ne);
      if (hn === undefined) { kept.push(ne); continue; }
      for (const pc of splitPath(ne.path, ne.from, ne.to, hn)) kept.push({ ...ne, from: pc.from, to: pc.to, path: pc.path, ...(ne.tags !== undefined ? { tags: { ...ne.tags } } : {}) });
    }
    edges.length = 0;
    edges.push(...kept);
    const next = new Set<NewEdge>();
    for (const { e, hits } of [...hitsLow.values()].sort((a, b) => (a.e.id < b.e.id ? -1 : 1))) {
      dem("streetEdges", e.id, "planned-extension");
      reemitted.add(e.id);
      for (const lid of frontOf.get(e.id) ?? []) demLot(lid, "planned-extension");
      for (const pc of splitPath(e.path as Vec[], e.from, e.to, hits)) {
        const piece: NewEdge = { from: pc.from, to: pc.to, path: pc.path, cls: e.class, widthM: e.widthM, ...(e.name !== undefined ? { name: e.name } : {}), tags: { ...(e.tags ?? {}), replaces: e.id } };
        edges.push(piece);
        next.add(piece);
      }
    }
    netStats["crossings"] = (netStats["crossings"] ?? 0) + hitsLow.size;
    fresh = next;
  }

  /** Percée lots in the corridor of edges laid after the lot demolition above are not re-emitted either. */
  const dropPerceeLotsIn = (es: readonly NewEdge[]): void => {
    if (perceeLots.length === 0 || es.length === 0) return;
    const idx = new LotIndex(perceeLots.map((pl, i) => ({ id: String(i), area: pl.area })));
    const drop = new Set<string>();
    for (const e of es) for (const id of lotsInCorridor(e.path, e.widthM, idx, STRICT_M2)) drop.add(id);
    if (drop.size === 0) return;
    const keep = perceeLots.filter((_, i) => !drop.has(String(i)));
    perceeLots.length = 0;
    perceeLots.push(...keep);
    keepBlocks.clear();
    for (const l of perceeLots) keepBlocks.add(l.src.block);
  };

  probeMark(ctx, "planarize");
  // --- post-1800 crossings (§6.7): grid demands and upgrades of old fords and ferries
  {
    const cs = applyPlannedCrossings({
      m, edges, lowerKept, posOf, newNode: (p, t) => newNode(p, t), inE: (p) => E.has(p),
      demolish: (kind, id, why) => dem(kind, id, why), fronted: new Set(liveLots.map((l) => l.frontage)),
      plannedPopulation: P.population, townPopulation: (ctx.layer.params as { townPopulation?: number }).townPopulation ?? P.population,
      year: ctx.layer.era?.from ?? 1850,
    });
    Object.assign(netStats, { bridgesGrid: cs.grid, bridgesUpgrade: cs.upgrades, bridgeDemands: cs.demands });
    for (const [why, n] of Object.entries(cs.unserved)) netStats[`unserved_${why}`] = n;
    // A grid bridge (or a planned link) runs from its street end over the bank to the far street: its land approach
    // takes the lots in its corridor (INV-P4: a ring end's bridge is a 40 m boulevard). Upgrades keep the old path.
    const bridgeCorr = edges.filter((e) => e.crossing !== undefined && e.tags?.["replaces"] === undefined);
    for (const be of bridgeCorr) for (const id of lotsInCorridor(be.path, be.widthM, lotIndex, STRICT_M2)) demLot(id, "planned-extension");
    dropPerceeLotsIn(bridgeCorr);
  }

  probeMark(ctx, "crossings");
  // --- final connectivity (INV-07): planarizing drops planned edges that cross a landmark's street, which can cut
  // a piece of the new network off after the link step above. Each piece left without the main graph or the frame
  // gets one straight link, node to node, that crosses no street, wall, water or landmark.
  {
    const { links, left } = linkDetached({
      edges, lower: lowerKept(), posOf, frame: m.frame,
      walls: Object.values(m.walls).filter((w) => w.demolishedBy === undefined && !gone.has(w.id)).sort((a, b) => (a.id < b.id ? -1 : 1)).map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path) as Vec[]),
      water: Object.values(m.water).filter((w) => w.demolishedBy === undefined).sort((a, b) => (a.id < b.id ? -1 : 1)).flatMap((w) => w.area),
      landmarks: new LotIndex(landmarkPolys.map((p, i) => ({ id: String(i), area: p }))),
    });
    for (const ne of links) {
      addEdge(ne);
      for (const id of lotsInCorridor(ne.path, ne.widthM, lotIndex, STRICT_M2)) demLot(id, "planned-extension");
    }
    dropPerceeLotsIn(links);
    netStats["finalLinks"] = links.length;
    // §6.4 Graph: a component no link can join (baroque-residenz s10, Step 25d: a 13 m fan-ray tail left when the
    // ray piece before it crossed a landmark's street) is not connected to the ring or an avenue and is removed,
    // provided it holds new edges only (a kept lower street is never dropped here).
    if (left.size > 0) {
      const lowerIn = new Set<Id>();
      for (const e of lowerKept()) if (left.has(e.from) || left.has(e.to)) { lowerIn.add(e.from); lowerIn.add(e.to); }
      const comp = new Map<Id, Id>();
      const find = (x: Id): Id => { let r = x; while ((comp.get(r) ?? r) !== r) r = comp.get(r)!; return r; };
      for (const e of edges) if (left.has(e.from) && left.has(e.to)) { const a = find(e.from), b = find(e.to); if (a !== b) comp.set(a < b ? b : a, a < b ? a : b); }
      const tainted = new Set([...lowerIn].map(find));
      const keep = edges.filter((e) => !(left.has(e.from) && left.has(e.to) && !tainted.has(find(e.from))));
      if (keep.length < edges.length) {
        netStats["detachedRemoved"] = edges.length - keep.length;
        ctx.log.info("planned.extension: detached street pieces removed (no link)", { edges: edges.length - keep.length });
        edges.length = 0;
        edges.push(...keep);
      }
    }
  }

  probeMark(ctx, "final connectivity");
  // --- blocks and lots (§6.5)
  for (const e of edges) {
    e.id ??= ctx.ids.next("streetEdges");
    e.path = e.path.map((p) => qVec(p));
    e.path[0] = [...posOf.get(e.from)!] as Vec;
    e.path[e.path.length - 1] = [...posOf.get(e.to)!] as Vec;
  }
  // Percée lots against the final avenue and boulevard paths (quantized, ends on their nodes): cutPercees tests its
  // own corridors at INV-P4's 1 m², so a copy at 0.98 m² came out at 1.0 m² against the final path (haussmann-city
  // s11, Step 19h). The strict tolerance here, as for edges laid after the percées.
  dropPerceeLotsIn(edges.filter((e) => e.cls === "avenue" || e.cls === "boulevard"));
  const targetLots = plannedSize(P.population, sizeOpts).lots;
  let blocks: BlockOut[] = [], lanes: LaneOut[] = [];
  let regionM2 = 0;
  /** Infill copies (§6.2 step 4), the planned blocks that hold them, and the block of each copy / percée lot. */
  let infillCopies: Lot[] = [];
  const copyBlocks: Block[] = [];
  const copyBlockOf = new Map<unknown, Id>();
  if (ext.extension.length > 0) {
    const streets: LotStreet[] = [
      // A lane may not end on a bridge: splitting it leaves a piece over land that still carries the crossing (INV-05).
      ...edges.map((e): LotStreet => ({ id: e.id!, path: e.path, widthM: e.widthM, isNew: e.crossing === undefined })),
      ...lowerKept().filter((e) => e.crossing === undefined).map((e): LotStreet => ({ id: e.id, path: e.path as Vec[], widthM: e.widthM, isNew: false })),
    ];
    // Lower blocks that keep a lot stay and are cut out of the region; blocks left without lots go.
    const lotsOfBlock = new Map<string, string[]>();
    for (const l of liveLots) { const a = lotsOfBlock.get(l.block) ?? []; a.push(l.id); lotsOfBlock.set(l.block, a); }
    const cutOut: Polygon[] = [];
    infillCopies = liveLots.filter((l) => infillBlocks.has(l.block) && !lotWhy.has(l.id) && !landmarkLots.has(l.id) && !gone.has(l.frontage));
    for (const b of Object.values(m.blocks).sort((a, c) => (a.id < c.id ? -1 : 1))) {
      if (b.demolishedBy !== undefined) continue;
      if (infillBlocks.has(b.id)) { dem("blocks", b.id, "planned-infill"); continue; }
      const ls = lotsOfBlock.get(b.id) ?? [];
      if (ls.length > 0 && ls.every((id) => lotWhy.has(id)) && !keepBlocks.has(b.id)) { dem("blocks", b.id, "planned-extension"); continue; }
      let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
      for (const [x, y] of b.area.outer) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
      if (!eBoxes.some((o) => o.minX <= xe && o.maxX >= xs && o.minY <= ye && o.maxY >= ys)) continue;
      const c: Vec = [(xs + xe) / 2, (ys + ye) / 2];
      const rad = Math.sqrt((xe - xs) ** 2 + (ye - ys) ** 2) / 2 + 0.01;
      if (eBoundary.nearest(c, rad) === Infinity && !eLots.has(b.area.outer[0]!)) continue;
      cutOut.push(...grownOr(b.area, 0.3));
    }
    if (fan !== null) cutOut.push(...grow([fan.palace], 0.3));
    // Infill copies (and percée lots of an infilled block) stay where they are: cut out of the planned region,
    // and held by planned blocks of their own (the infilled block minus E), so INV-L1 and INV-L2 hold.
    for (const l of infillCopies) cutOut.push(grow([l.area], 0.3)[0] ?? l.area);
    for (const pl of perceeLots) if (infillBlocks.has(pl.src.block)) cutOut.push(grow([pl.area], 0.3)[0] ?? pl.area);
    const region: Polygon[] = ext.extension;
    regionM2 = totalArea(region);
    const barriers = Object.values(m.walls).filter((w) => w.demolishedBy === undefined && !gone.has(w.id)).sort((a, b) => (a.id < b.id ? -1 : 1)).map((w) => (w.closed ? [...w.path, w.path[0]!] : w.path) as Vec[]);
    const r = fillBlocks({ streets, region, dMax: baroque ? PLANNED_LOT_D_MAX.baroque : PLANNED_LOT_D_MAX.modern, exclude: cutOut, barriers, rng: (i) => ctx.rng("lots", i), ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}) });
    blocks = r.blocks;
    lanes = r.lanes;
    // Copy blocks: (infilled block − E) ∪ its copies, minus the planned blocks just laid (+0.15 m), so no block
    // overlaps another; a copy the union's re-quantization left sticking out is re-added grown by 0.12 m (the
    // planned blocks keep ≥ 0.25 m from copies: fillBlocks cuts copies + 0.3 m).
    const boxes = [...blocks.map((x) => ({ p: x.poly, bb: polyBox(x.poly) })), ...(fan !== null ? [{ p: fan.palace, bb: polyBox(fan.palace) }] : [])];
    for (const id of [...infillBlocks.keys()].sort()) {
      const b = m.blocks[id]!;
      const held: { area: Polygon; key: unknown }[] = [
        ...infillCopies.filter((l) => l.block === id).map((l) => ({ area: l.area, key: l.id })),
        ...perceeLots.filter((pl) => pl.src.block === id).map((pl) => ({ area: pl.area, key: pl })),
      ];
      if (held.length === 0) continue;
      const [x0, y0, x1, y1] = polyBox(b.area);
      const box: Vec[] = [[x0 - 2, y0 - 2], [x1 + 2, y0 - 2], [x1 + 2, y1 + 2], [x0 - 2, y1 + 2]];
      const hit = (bb: [number, number, number, number]): boolean => bb[0] <= x1 + 2 && bb[2] >= x0 - 2 && bb[1] <= y1 + 2 && bb[3] >= y0 - 2;
      let rest: Polygon[] = [b.area];
      try {
        // E clipped to the block's box first: growing all of E (2 km², dozens of holes) per block is slow.
        const nearE = grow(intersection(region.filter((p) => hit(polyBox(p))), { outer: box }), 0.35);
        if (nearE.length > 0) rest = difference([b.area], nearE);
        // Pairwise: one n-ary union of hundreds of touching copies is slow.
        rest = treeUnion([rest, ...held.map((h) => [h.area])]);
        // Outside area against the pieces near the copy only; contained() alone misses a hole whose edges pass
        // through the copy's vertices without crossing an edge properly (planned-city s7, Step 19h).
        const sticksOut = (h: { area: Polygon }): boolean => {
          const hb = polyBox(h.area);
          const nearR = rest.filter((pc) => { const q = polyBox(pc); return q[0] <= hb[2] && q[2] >= hb[0] && q[1] <= hb[3] && q[3] >= hb[1]; });
          return polygonArea(h.area) - intersectionArea(h.area, nearR) > 0.05;
        };
        const out = held.filter(sticksOut);
        if (out.length > 0) rest = union(rest, grow(out.map((h) => h.area), 0.12));
        const cut = boxes.filter((x) => hit(x.bb) && rest.some((pc) => polygonsOverlap(pc, x.p))).map((x) => x.p);
        if (cut.length > 0) rest = difference(rest, grow(cut, 0.15));
        // A planned block can come within 0.1 m of a copy (fillBlocks' cut pulls a touching hole in by 0.2 m), so the
        // 0.15 m cut bit 0.63 m² off a copy (INV-L2 on planned-city s7, Step 19h): copies left sticking out are
        // re-added as they are (they do not overlap the planned blocks).
        if (cut.length > 0) {
          const out2 = held.filter(sticksOut);
          if (out2.length > 0) rest = union(rest, out2.map((h) => h.area));
        }
      } catch { rest = union(held.map((h) => h.area)); }
      const pieces = rest.filter((p) => polygonArea(p) >= 1).map((p) => ({ p, id: "" as Id }));
      for (const h of held) {
        let best = -1, ba = 0;
        // A copy lies in one piece: the indexed containment test first, the area of overlap only if it fails.
        best = pieces.length === 1 ? 0 : pieces.findIndex((pc) => contained(h.area, pc.p));
        if (best < 0) pieces.forEach((pc, k) => { const a = intersectionArea(h.area, [pc.p]); if (a > ba) { ba = a; best = k; } });
        if (best < 0) continue;
        if (pieces[best]!.id === "") pieces[best]!.id = ctx.ids.next("blocks");
        copyBlockOf.set(h.key, pieces[best]!.id);
      }
      for (const pc of pieces) if (pc.id !== "") copyBlocks.push({ id: pc.id, layer: L, origin: "generated", area: pc.p, ...(b.district !== undefined ? { district: b.district } : {}) });
    }
  }
  const perimeterCount = (bs: readonly BlockOut[]): number => bs.reduce((s, b) => s + b.lots.filter((l) => l.kind === "perimeter").length, 0);
  // Percée margin lots count toward the planned target (§6.8).
  let lotCount = perimeterCount(blocks) + perceeLots.filter((l) => l.kind === "margin").length;
  const lotsBefore = lotCount;
  // Parks, squares, landmarks and removed streets take lots after the prune: a re-grow prunes to the target plus the
  // loss the previous attempt measured, so the final count lands mid-band (Step 21d).
  const goalLots = targetLots + (inv.loss ?? 0);
  if (lotCount > goalLots * (1 + (inv.loss === undefined ? LOT_TARGET_BAND : PRUNE_STOP))) {
    // Too many: drop whole blocks in reverse growth order (§6.2 step 3's score: the latest-grown first,
    // so E keeps its avenue wedges; filled holes go last), ties by block id.
    const order = blocks.map((b) => ({ b, d: ext.costAt(b.centroid) })).sort((x, y) => y.d - x.d || x.b.id - y.b.id);
    const drop = new Set<number>();
    for (const { b } of order) {
      if (lotCount <= goalLots * (1 + PRUNE_STOP)) break;
      const n = b.lots.filter((l) => l.kind === "perimeter").length;
      if (lotCount - n < goalLots * (1 - LOT_TARGET_BAND)) continue;
      drop.add(b.id);
      lotCount -= n;
    }
    blocks = blocks.filter((b) => !drop.has(b.id));
    lanes = lanes.filter((l) => l.blocks.some((x) => !drop.has(x)));
  }
  // Planned dead-end streets that no lot fronts are removed, leaf first.
  {
    const fronted = new Set<string>();
    for (const b of blocks) for (const l of b.lots) fronted.add(l.frontage);
    for (const l of lanes) fronted.add(l.id);
    for (;;) {
      const deg = new Map<Id, number>();
      for (const e of edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
      for (const e of lowerKept()) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
      const k = edges.findIndex((e) => (e.tags?.["role"] === "planned" || e.tags?.["role"] === "seam" || e.tags?.["role"] === "diagonal") && !fronted.has(e.id!) && ((deg.get(e.from) ?? 0) <= 1 || (deg.get(e.to) ?? 0) <= 1));
      if (k < 0) break;
      edges.splice(k, 1);
    }
  }
  // Lanes: end nodes on the new edges they meet (splitting them), then the lane edges themselves.
  const lineage = new Map<Id, NewEdge[]>();
  for (const e of edges) lineage.set(e.id!, [e]);
  const splitNew = (streetId: Id, at: Vec): Id | null => {
    const pieces = lineage.get(streetId);
    if (pieces === undefined) return null;
    let bestPc: NewEdge | null = null, bd = Infinity;
    for (const pc of pieces) { const d = closestOnPolyline(at, pc.path).d; if (d < bd) { bd = d; bestPc = pc; } }
    if (bestPc === null || bd > 3) return null;
    for (const nd of [bestPc.from, bestPc.to]) if (d2(posOf.get(nd)!, at) < LANE_SNAP_M) return nd;
    const c = closestOnPolyline(at, bestPc.path);
    const node = newNode(qVec(c.pt), "junction");
    const f = d2(bestPc.path[c.seg]!, bestPc.path[c.seg + 1]!);
    const parts = splitPath(bestPc.path, bestPc.from, bestPc.to, [{ seg: c.seg, f: f > 0 ? d2(bestPc.path[c.seg]!, c.pt) / f : 0, pt: qVec(c.pt), node }]);
    const repl = parts.map((pc): NewEdge => ({ ...bestPc!, id: ctx.ids.next("streetEdges"), from: pc.from, to: pc.to, path: pc.path, ...(bestPc!.tags !== undefined ? { tags: { ...bestPc!.tags } } : {}) }));
    edges.splice(edges.indexOf(bestPc), 1, ...repl);
    pieces.splice(pieces.indexOf(bestPc), 1, ...repl);
    return node;
  };
  const laneId = new Map<string, Id>();
  for (const ln of lanes) {
    const ends = ln.ends.map((en) => (en.street === null ? null : splitNew(en.street, en.at)));
    const nodesOf = ln.ends.map((en, i) => ends[i] ?? newNode(en.at, "end"));
    if (nodesOf[0] === nodesOf[1] || (ends[0] === null && ends[1] === null)) continue;
    const id = ctx.ids.next("streetEdges");
    laneId.set(ln.id, id);
    edges.push({ id, from: nodesOf[0]!, to: nodesOf[1]!, path: [posOf.get(nodesOf[0]!)!, posOf.get(nodesOf[1]!)!], cls: "lane", widthM: ln.widthM });
  }
  const frontageOf = (l: LotOut): Id | null => {
    const lid = laneId.get(l.frontage);
    if (lid !== undefined) return lid;
    if (l.frontage.startsWith("lane:")) return null;
    const pieces = lineage.get(l.frontage);
    if (pieces === undefined) return l.frontage;
    let bestId: Id | null = null, bd = Infinity;
    for (const pc of pieces) { const d = closestOnPolyline(l.at, pc.path).d; if (d < bd) { bd = d; bestId = pc.id!; } }
    return bestId;
  };
  const outBlocks: Block[] = [], outLots: Lot[] = [];
  let planned = 0;
  for (const b of blocks) {
    const bid = ctx.ids.next("blocks");
    outBlocks.push({ id: bid, layer: L, origin: "generated", area: b.poly });
    for (const l of b.lots) {
      const fr = frontageOf(l);
      if (fr === null) continue;
      if (l.kind === "perimeter") {
        planned++;
        outLots.push({ id: ctx.ids.next("lots"), layer: L, origin: "generated", area: l.poly, block: bid, frontage: fr, use: "residential", buildings: "derived", density: 0.8, storeys: 5, tags: { form: "perimeter", wealth: "0.50" } });
      } else outLots.push({ id: ctx.ids.next("lots"), layer: L, origin: "generated", area: l.poly, block: bid, frontage: fr, use: "yard", buildings: "derived", density: 0 });
    }
  }

  // Percée lots: margins and open remainders front the percée, copies front their street's new part.
  for (const pl of perceeLots) {
    const key = pl.front.tags?.["role"] === "percee" ? (e: NewEdge) => e.tags?.["role"] === "percee" && e.tags?.["percee"] === pl.front.tags?.["percee"] : (e: NewEdge) => e.tags?.["replaces"] === pl.front.tags?.["replaces"];
    let fr: NewEdge | null = null, bd = Infinity;
    for (const e of edges) { if (!key(e)) continue; const d = distPolylineRing(e.path, pl.area.outer); if (d < bd) { bd = d; fr = e; } }
    if (fr === null || bd > fr.widthM / 2 + 0.95) continue;
    const base = { id: ctx.ids.next("lots"), layer: L, origin: "generated" as const, area: pl.area, block: copyBlockOf.get(pl) ?? pl.src.block, frontage: fr.id! };
    if (pl.kind === "copy") {
      // The lower model is a read-only view: copy plain data.
      const { id: _i, layer: _l, origin: _o, demolishedBy: _d, ...rest } = JSON.parse(JSON.stringify(pl.src)) as Lot;
      outLots.push({ ...rest, ...base, area: rest.area, buildings: "derived", tags: { ...(rest.tags ?? {}), replaces: pl.src.id } });
    } else if (pl.kind === "margin") {
      planned++;
      outLots.push({ ...base, use: "residential", buildings: "derived", density: 0.8, storeys: pl.storeys!, tags: { form: "perimeter", wealth: pl.wealth!.toFixed(2), margin: "percee" } });
    } else outLots.push({ ...base, use: "open", buildings: "derived", density: 0, tags: { margin: "percee" } });
  }

  // Baroque palace lot (§6.10): fronts the forecourt street.
  let palace: { lot: Lot; name: string } | null = null;
  if (fan !== null) {
    const fc = edges.find((e) => e.tags?.["role"] === "forecourt");
    if (fc !== undefined) {
      const bid = ctx.ids.next("blocks");
      outBlocks.push({ id: bid, layer: L, origin: "generated", area: fan.palace });
      const lot: Lot = { id: ctx.ids.next("lots"), layer: L, origin: "generated", area: fan.palace, block: bid, frontage: fc.id!, use: "civic", buildings: "derived", density: 0.6, storeys: 3, tags: { landmark: "palace" } };
      outLots.push(lot);
      palace = { lot, name: profile.names.palace[0] ?? "Palace" };
    }
  }

  // INV-P5 counts derived buildings: a villa or perimeter lot whose footprint rule yields nothing serves nobody.
  // deriveBuildings' side-street search scans every street edge of the model it is given; with the whole town's
  // edges that was ~90 s on ring-city s2 (Step 19i). Each lot gets a stub holding its frontage plus only the edges
  // whose box comes within 1 m of the lot's box: a side street must pass within 0.5 m of a lot edge's midpoint, so
  // the result is the same. Paths are copied once out of the model's read-only views.
  const allEdges = new Map<string, { path: Vec[] }>();
  for (const e of liveEdges) allEdges.set(e.id, { path: e.path.map((p) => [p[0], p[1]] as Vec) });
  for (const e of edges) if (e.id !== undefined) allEdges.set(e.id, { path: e.path as Vec[] });
  const edgeGrid = new SpatialGrid(60);
  for (const [id, e] of allEdges) {
    let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
    for (const [x, y] of e.path) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
    if (e.path.length > 0) edgeGrid.insert(id, { minX: xs, minY: ys, maxX: xe, maxY: ye });
  }
  const stub = { seed: ctx.below.seed, layers: [ctx.layer], lots: {} as Record<string, Lot>, streetEdges: {} as Record<string, { path: Vec[] }>, landmarks: {}, buildings: {} };
  // Whether a lot derives a building (C6), also asked by the villa pair merge (§6.9) before it merges.
  const derivesRaw = (l: Lot): boolean => {
    stub.lots = { [l.id]: l };
    let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
    for (const [x, y] of l.area.outer) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
    const se: Record<string, { path: Vec[] }> = {};
    for (const id of edgeGrid.query({ minX: xs - 1, minY: ys - 1, maxX: xe + 1, maxY: ye + 1 })) se[id] = allEdges.get(id)!;
    const fe = allEdges.get(l.frontage);
    if (fe !== undefined) se[l.frontage] = fe;
    stub.streetEdges = se;
    return deriveBuildings(stub as never, l.id).length > 0;
  };
  // Landmarks, wealth, storeys, villas, districts (§6.9).
  nameStreets(edges, profile);
  const oldPts = old.flatMap((o) => o.outer);
  const laneBlockIdx = new Set(blocks.filter((b) => b.lane).map((b) => b.id));
  probeMark(ctx, "blocks/lots");
  const ts = placeTownscape({
    layer: L, lots: outLots, blocks: outBlocks,
    laneBlocks: new Set(blocks.filter((b) => laneBlockIdx.has(b.id)).map((b) => outBlocks[blocks.indexOf(b)]!.id)),
    edges: edges.map((e) => ({ id: e.id!, from: e.from, to: e.to, path: e.path, cls: e.cls, ...(e.tags?.["role"] !== undefined ? { role: e.tags["role"] } : {}) })),
    lower: lowerKept().map((e) => ({ id: e.id, from: e.from, to: e.to, path: e.path, cls: e.class })),
    nodePos: posOf, ringPl: runs.map((r) => r.pl as Vec[]),
    centre: [oldPts.reduce((a, p) => a + p[0], 0) / Math.max(1, oldPts.length), oldPts.reduce((a, p) => a + p[1], 0) / Math.max(1, oldPts.length)],
    water: Object.values(m.water).flatMap((w) => w.area),
    year: ctx.layer.era?.to ?? ctx.layer.era?.from ?? 1850,
    population: P.population, townPopulation: P.townPopulation ?? P.population, capital: P.capital === true,
    baroque, squareNodes: [fanApex, gateEntry].filter((x): x is Id => x !== null),
    profile, churchNames: cultureProfile(culture)?.worship.minor.names ?? [],
    rng: (...path) => ctx.rng(...path), ids: ctx.ids, frame: ctx.frame,
    info: (msg, data) => ctx.log.info(msg, data),
    derives: derivesRaw,
  });
  // INV-P7 (Amendment 3) measures the Neustadt's side against the gate road chosen here: recorded on its districts.
  if (baroque && site !== null && barMarket !== null) {
    for (const d of ts.districts) d.tags = { ...(d.tags ?? {}), neustadtFrom: `${qVec(barMarket).join(",")}`, neustadtDir: `${site.dir[0].toFixed(5)},${site.dir[1].toFixed(5)}`, ...(site.gate !== null ? { neustadtGate: site.gate } : {}) };
  }
  if (palace !== null) {
    ts.landmarks.push({ id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: "palace", name: palace.name, at: fan!.front, footprint: fan!.palace, lot: palace.lot.id } as Landmark);
    ts.stats["palace"] = 1;
  }
  ctx.log.info("planned.extension: townscape", ts.stats);
  // FR-13 (§6.5): the lot count that meets the target is the final one. Parks, squares and landmarks (§6.9) take
  // perimeter lots, so the re-grow of generateExtension must see what is left, not what the block fill laid.
  // Infill copies: the same polygon, use and tags, plus from=<old id>; not counted toward the planned target.
  outBlocks.push(...copyBlocks);
  let infillCopied = 0;
  for (const src of infillCopies) {
    const block = copyBlockOf.get(src.id);
    if (block === undefined) continue;
    const { id: _i, layer: _l, origin: _o, demolishedBy: _d, ...rest } = JSON.parse(JSON.stringify(src)) as Lot;
    ts.lots.push({ ...rest, id: ctx.ids.next("lots"), layer: L, origin: "generated", block, buildings: "derived", tags: { ...(rest.tags ?? {}), from: src.id } });
    infillCopied++;
  }
  if (infillBlocks.size > 0) netStats["infillCopies"] = infillCopied;

  probeMark(ctx, "townscape");
  // --- served streets (§6.5, INV-P5): a planned street or lane that no lot with a building and no landmark lot
  // fronts is removed, dead ends first, unless that would cut a piece with edges of its own off its component.
  {
    const exempt = new Set(["ring", "approach", "percee", "gate-link", "planned-link", "fan", "forecourt"]);
    const lmLots = new Set<string>(landmarkLots);
    for (const l of ts.landmarks) if (l.lot !== null && l.lot !== undefined) lmLots.add(l.lot);
    for (const l of ts.lots) if (l.tags?.["park"] === "1") lmLots.add(l.id); // the blocks merged into a park (§6.9) serve too
    const grid = new SpatialGrid(60);
    const rings: Vec[][] = [];
    const addLot = (area: Polygon): void => {
      let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
      for (const [x, y] of area.outer) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
      grid.insert(String(rings.length), { minX: xs, minY: ys, maxX: xe, maxY: ye });
      rings.push(area.outer as Vec[]);
    };
    const builds = (l: Lot): boolean => lmLots.has(l.id) || (l.use !== "open" && l.use !== "yard" && (l.density ?? 0) > 0);
    const derives = (l: Lot): boolean => lmLots.has(l.id) || l.tags?.["park"] === "1" || derivesRaw(l);
    // INV-P6 (§6.5, Step 24b): a planned block none of whose lots derives a building (a small or jagged block of the
    // villa quarter; ring-city s2, 235–640 m² blocks) has its villa lots laid as perimeter lots instead, and if that
    // still derives nothing, as plain lots (C6 derivation, no `form`).
    {
      const byBlock = new Map<Id, Lot[]>();
      for (const l of ts.lots) { const a = byBlock.get(l.block); if (a === undefined) byBlock.set(l.block, [l]); else a.push(l); }
      let refit = 0;
      for (const [, ls] of [...byBlock].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        if (ls.some((l) => l.tags?.["from"] !== undefined || l.tags?.["park"] === "1" || lmLots.has(l.id))) continue;
        // Villa slivers turned yard (townscape) can put a small block over INV-P6's yard share: they become perimeter
        // lots again, with a neighbour's wealth.
        const bA = ls.reduce((s2, l) => s2 + polygonArea(l.area), 0);
        let yA = ls.filter((l) => l.use === "yard").reduce((s2, l) => s2 + polygonArea(l.area), 0);
        const donor = ls.find((l) => l.use !== "yard" && l.tags?.["wealth"] !== undefined);
        for (const l of ls) {
          if (yA <= 0.2 * bA || donor === undefined) break;
          if (l.use !== "yard") continue;
          yA -= polygonArea(l.area);
          l.use = "residential"; l.density = 0.8; l.storeys = donor.storeys ?? 3;
          l.tags = { ...(l.tags ?? {}), form: "perimeter", wealth: donor.tags!["wealth"]! };
          refit++;
        }
        // Step 25b3: a jagged remnant block with perimeter lots only (grid-port s1, 869 m² beside O, fronting a street
        // by one corner) gets the same last step: its lots are laid as plain lots.
        const hasVilla = ls.some((l) => l.tags?.["form"] === "villa");
        if (!hasVilla && !ls.some((l) => l.tags?.["form"] === "perimeter")) continue;
        if (ls.some((l) => builds(l) && derives(l))) continue;
        if (hasVilla) for (const l of ls) if (l.tags?.["form"] === "villa") { l.tags["form"] = "perimeter"; l.density = 0.8; }
        if (!hasVilla || !ls.some((l) => builds(l) && derives(l))) for (const l of ls) if (l.tags?.["form"] === "perimeter") delete l.tags["form"];
        refit++;
      }
      if (refit > 0) netStats["villaBlocksRefit"] = refit;
      // §6.5 "a block that cannot hold one lot is ... dropped" (Step 25b3): a block whose plain lots still derive no
      // building (grid-port s1: a jagged remnant beside O touching its street at one corner) is dropped with its lots;
      // the served rule then removes a street only it fronted.
      const dropB = new Set<Id>();
      for (const [bid, ls] of [...byBlock].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        if (ls.some((l) => l.tags?.["from"] !== undefined || l.tags?.["park"] === "1" || lmLots.has(l.id))) continue;
        if (!ls.some((l) => builds(l) && derives(l))) dropB.add(bid);
      }
      if (dropB.size > 0) {
        ts.lots = ts.lots.filter((l) => !dropB.has(l.block));
        const keepB = outBlocks.filter((b) => !dropB.has(b.id));
        outBlocks.length = 0;
        outBlocks.push(...keepB);
        netStats["unbuiltBlocksDropped"] = dropB.size;
      }
    }
    for (const l of ts.lots) if (builds(l) && derives(l)) addLot(l.area);
    // A kept lower lot serves only if it derives a building too (INV-P5; a jagged remnant lot may derive none). Tested
    // lazily, only for lots near a candidate street.
    const lowerAt = new Map<number, Lot>();
    for (const l of liveLots) if (!lotWhy.has(l.id) && builds(l)) { lowerAt.set(rings.length, l); addLot(l.area); }
    const lowerDerives = new Map<number, boolean>();
    const ringServes = (k: number): boolean => {
      const l = lowerAt.get(k);
      if (l === undefined) return true;
      let v = lowerDerives.get(k);
      if (v === undefined) { v = derives(l); lowerDerives.set(k, v); }
      return v;
    };
    const served = (e: NewEdge): boolean => {
      const r = e.widthM / 2 + 1;
      let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
      for (const [x, y] of e.path) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
      return grid.query({ minX: xs - r, minY: ys - r, maxX: xe + r, maxY: ye + r }).some((k) => distPolylineRing(e.path, rings[Number(k)]!) <= r && ringServes(Number(k)));
    };
    const cands = edges.filter((e) => (e.cls === "street" || e.cls === "lane") && !isGateLink(e.tags) && !(e.tags?.["role"] !== undefined && exempt.has(e.tags["role"])) && e.crossing === undefined && !served(e));
    if (cands.length > 0) {
      const adj = new Map<Id, { from: Id; to: Id }[]>();
      const link = (e: { from: Id; to: Id }): void => { for (const n of [e.from, e.to]) { const l = adj.get(n); if (l === undefined) adj.set(n, [e]); else l.push(e); } };
      const unlink = (e: { from: Id; to: Id }): void => { for (const n of [e.from, e.to]) { const l = adj.get(n)!; const i = l.indexOf(e); if (i >= 0) l.splice(i, 1); } };
      for (const e of edges) link(e);
      for (const e of lowerKept()) link(e);
      const bridge = (e: { from: Id; to: Id }): boolean => {
        const seen = new Set<Id>([e.from]);
        const stack = [e.from];
        while (stack.length > 0 && !seen.has(e.to)) {
          const x = stack.pop()!;
          for (const f of adj.get(x) ?? []) { if (f === e) continue; const y = f.from === x ? f.to : f.from; if (!seen.has(y)) { seen.add(y); stack.push(y); } }
        }
        return !seen.has(e.to);
      };
      const removed = new Set<NewEdge>();
      let kept = 0;
      for (let pass = 0; pass < 8; pass++) {
        let changed = false;
        kept = 0;
        for (const e of cands) {
          if (removed.has(e)) continue;
          const leaf = (adj.get(e.from)?.length ?? 0) <= 1 || (adj.get(e.to)?.length ?? 0) <= 1;
          if (leaf || e.from === e.to || !bridge(e)) { removed.add(e); unlink(e); changed = true; } else kept++;
        }
        if (!changed) break;
      }
      if (removed.size > 0) {
        const keep = edges.filter((e) => !removed.has(e));
        edges.length = 0;
        edges.push(...keep);
        const gone2 = new Set<Id>([...removed].map((e) => e.id!));
        ts.lots = ts.lots.filter((l) => !gone2.has(l.frontage));
      }
      netStats["servedRemoved"] = removed.size;
      if (kept > 0) { netStats["servedKeptInv07"] = kept; ctx.log.info("planned.extension: unserved streets kept for INV-07", { count: kept }); }
    }
  }

  // INV-P2 against the ring edges that survived planarizing (a ring piece crossing a landmark's street is dropped):
  // a demolished town wall they do not follow stays after all, and the attempt is made again.
  if (ringWanted) {
    const finalRing = edges.filter((e) => e.tags?.["role"] === "ring").map((e) => e.path as Vec[]);
    if (finalRing.length > 0) {
      const cov = ringCoverage(finalRing, grow(Object.values(m.water).flatMap((w) => w.area), 30));
      const bad = townWalls.filter((w) => gone.has(w.id) && !(inv.keep?.has(w.id) === true)).filter((w) => { const c = cov(w.path as Vec[], w.closed); return c !== null && c < 0.8; });
      if (bad.length > 0) {
        inv.keep ??= new Set();
        for (const w of bad) inv.keep.add(w.id);
        return { keepWalls: true };
      }
    }
  }

  // Nodes left without a live edge; new nodes no edge uses are not emitted.
  const used = new Set<Id>();
  for (const e of edges) { used.add(e.from); used.add(e.to); }
  for (const e of lowerKept()) { used.add(e.from); used.add(e.to); }
  for (const n of Object.values(m.streetNodes).sort((a, b) => (a.id < b.id ? -1 : 1))) if (n.demolishedBy === undefined && !used.has(n.id)) dem("streetNodes", n.id, "planned-extension");
  for (const [id, why] of [...lotWhy].sort((a, b) => (a[0] < b[0] ? -1 : 1))) dem("lots", id, why);
  for (const l of liveLots) if (infillBlocks.has(l.block) && !lotWhy.has(l.id) && !landmarkLots.has(l.id)) dem("lots", l.id, "planned-infill");

  probeMark(ctx, "served streets");
  // --- emit
  const outEdges: StreetEdge[] = edges.map((e) => {
    const path = e.path.map((p) => qVec(p));
    path[0] = [...posOf.get(e.from)!] as Vec;
    path[path.length - 1] = [...posOf.get(e.to)!] as Vec;
    return { id: e.id ?? ctx.ids.next("streetEdges"), layer: L, origin: "generated", from: e.from, to: e.to, class: e.cls, path, widthM: e.widthM, ...(e.name !== undefined ? { name: e.name } : {}), ...(e.tags !== undefined ? { tags: e.tags } : {}), ...(e.crossing !== undefined ? { crossing: e.crossing } : {}) };
  });
  const outNodes = nodes.filter((n) => used.has(n.id));
  ctx.log.info("planned.extension: ring, avenues, streets and lots laid", { ringRuns: runs.length, ringEdges: ringEdges.length, avenues: avenueEdges.length, gates: demolishedGates.length, demolishedLots: lotWhy.size, blocks: blocks.length, lanes: lanes.length, lotsTarget: Math.round(targetLots), lotsActual: planned, lotsBeforePrune: lotsBefore, ...perceeStats, regionM2: Math.round(regionM2), blocksM2: Math.round(blocks.reduce((a, b) => a + b.areaM2, 0)), lotsM2: Math.round(blocks.reduce((a, b) => a + b.lots.filter((l) => l.kind === "perimeter").reduce((c, l) => c + polygonArea(l.poly), 0), 0)), ...netStats, targetM2: Math.round(ext.targetAreaM2), areaM2: Math.round(ext.areaM2) });
  probeMark(ctx, "emit");
  return {
    out: { entities: { streetNodes: outNodes, streetEdges: outEdges, blocks: outBlocks, lots: ts.lots, landmarks: ts.landmarks, districts: ts.districts }, demolish },
    // after the served-street removal (a removed street takes its lots): the count the re-grow must see (Step 21d)
    loss: lotCount - ts.lots.filter((l) => l.tags?.["from"] === undefined && (l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa")).length,
    lots: ts.lots.filter((l) => l.tags?.["from"] === undefined && (l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa")).length,
    target: ext.extension.length > 0 ? targetLots : 0,
    areaM2: ext.areaM2,
  };
}

/** Longest final link (m); a piece farther from everything stays as it is (and INV-07 reports it). */
const FINAL_LINK_MAX_M = 400;
/** A lane end within this of an existing node of its street joins that node (a larger shift can push the lane's lots out of INV-06's 1 m) (m). */
const LANE_SNAP_M = 0.5;
/** A final link keeps this far from every other street, away from its two ends (m). */
const FINAL_LINK_CLEAR_M = 4;

interface LinkInput {
  edges: readonly NewEdge[];
  lower: readonly StreetEdge[];
  posOf: Map<Id, Vec>;
  frame: { minX: number; minY: number; maxX: number; maxY: number };
  walls: readonly Vec[][];
  water: readonly Polygon[];
  landmarks: LotIndex;
}

/**
 * Straight node-to-node links that join every street-graph component other than the largest (and those that
 * touch the frame) to one of them (INV-07). A link crosses no street, wall or water, keeps FINAL_LINK_CLEAR_M from
 * other streets and takes no landmark lot. Components are handled in id order; a joined component can host later links.
 */
function linkDetached(I: LinkInput): { links: NewEdge[]; left: Set<Id> } {
  const all: { from: Id; to: Id; path: readonly Vec[] }[] = [...I.lower.map((e) => ({ from: e.from, to: e.to, path: e.path as Vec[] })), ...I.edges];
  const par = new Map<Id, Id>();
  const find = (x: Id): Id => { let r = x; while ((par.get(r) ?? r) !== r) r = par.get(r)!; return r; };
  for (const e of all) { if (!par.has(e.from)) par.set(e.from, e.from); if (!par.has(e.to)) par.set(e.to, e.to); const a = find(e.from), b = find(e.to); if (a !== b) par.set(a < b ? b : a, a < b ? a : b); }
  const comps = new Map<Id, Id[]>();
  for (const id of [...par.keys()].sort()) { const r = find(id); const l = comps.get(r) ?? []; l.push(id); comps.set(r, l); }
  if (comps.size <= 1) return { links: [], left: new Set() };
  const f = I.frame;
  const onFrame = (p: Vec): boolean => p[0] <= f.minX || p[0] >= f.maxX || p[1] <= f.minY || p[1] >= f.maxY;
  const list = [...comps.values()].sort((a, b) => b.length - a.length || (a[0]! < b[0]! ? -1 : 1));
  const good = new SpatialGrid(100);
  const addGood = (ids: readonly Id[]): void => { for (const id of ids) { const p = I.posOf.get(id)!; good.insert(id, { minX: p[0], minY: p[1], maxX: p[0], maxY: p[1] }); } };
  const bad: Id[][] = [];
  list.forEach((c, k) => { if (k === 0 || c.some((id) => onFrame(I.posOf.get(id)!))) addGood(c); else bad.push(c); });
  if (bad.length === 0) return { links: [], left: new Set() };
  // Street segments, for the crossing and clearance tests.
  const segs: [Vec, Vec][] = [];
  const segGrid = new SpatialGrid(60);
  const addSeg = (a: Vec, b: Vec): void => { segGrid.insert(String(segs.length), { minX: Math.min(a[0], b[0]), minY: Math.min(a[1], b[1]), maxX: Math.max(a[0], b[0]), maxY: Math.max(a[1], b[1]) }); segs.push([a, b]); };
  for (const e of all) for (let i = 0; i + 1 < e.path.length; i++) addSeg(e.path[i]!, e.path[i + 1]!);
  const wallSegs: [Vec, Vec][] = [];
  for (const pl of I.walls) for (let i = 0; i + 1 < pl.length; i++) wallSegs.push([pl[i]!, pl[i + 1]!]);
  const wet = boxed(I.water);
  const ok = (A: Vec, B: Vec): boolean => {
    const L = d2(A, B);
    if (L < 2) return false;
    const box = { minX: Math.min(A[0], B[0]) - FINAL_LINK_CLEAR_M, minY: Math.min(A[1], B[1]) - FINAL_LINK_CLEAR_M, maxX: Math.max(A[0], B[0]) + FINAL_LINK_CLEAR_M, maxY: Math.max(A[1], B[1]) + FINAL_LINK_CLEAR_M };
    const near = segGrid.query(box).map((k) => segs[Number(k)]!);
    const atEnd = (p: Vec): boolean => d2(p, A) < 0.5 || d2(p, B) < 0.5;
    for (const [c, d] of near) {
      const h = segIntersect(A, B, c, d);
      // Only streets that meet the link at one of its own nodes may touch it.
      if (h !== null && !(atEnd(h.pt) && (atEnd(c) || atEnd(d)))) return false;
    }
    const n = Math.max(2, Math.ceil(L / 4));
    for (let k = 1; k < n; k++) {
      const p = lerp(A, B, k / n);
      if (d2(p, A) < 6 || d2(p, B) < 6) continue;
      for (const [c, d] of near) if (distPointSegment(p, c, d) < FINAL_LINK_CLEAR_M) return false;
    }
    for (const [c, d] of wallSegs) if (segIntersect(A, B, c, d) !== null) return false;
    for (let k = 0; k <= n; k++) {
      const p = lerp(A, B, k / n);
      for (const o of wet) if (p[0] >= o.minX && p[0] <= o.maxX && p[1] >= o.minY && p[1] <= o.maxY && pointInPolygon(p, o.poly)) return false;
    }
    return lotsInCorridor([A, B], PLANNED_MAJOR_STREET_M, I.landmarks, 0).length === 0;
  };
  const out: NewEdge[] = [];
  for (let pass = 0; pass < 4 && bad.length > 0; pass++) {
    let progress = false;
    for (let k = 0; k < bad.length; k++) {
      const c = bad[k]!;
      const pairs: { u: Id; v: Id; d: number }[] = [];
      for (const u of c) {
        const p = I.posOf.get(u)!;
        for (const v of good.query({ minX: p[0] - FINAL_LINK_MAX_M, minY: p[1] - FINAL_LINK_MAX_M, maxX: p[0] + FINAL_LINK_MAX_M, maxY: p[1] + FINAL_LINK_MAX_M })) {
          const d = d2(p, I.posOf.get(v)!);
          if (d <= FINAL_LINK_MAX_M) pairs.push({ u, v, d });
        }
      }
      pairs.sort((a, b) => a.d - b.d || (a.u < b.u ? -1 : a.u > b.u ? 1 : a.v < b.v ? -1 : 1));
      const hit = pairs.slice(0, 400).find((pr) => ok(I.posOf.get(pr.u)!, I.posOf.get(pr.v)!));
      if (hit === undefined) continue;
      const A = I.posOf.get(hit.u)!, B = I.posOf.get(hit.v)!;
      out.push({ from: hit.u, to: hit.v, path: [A, B], cls: "street", widthM: PLANNED_MAJOR_STREET_M, tags: { role: "planned-link", family: "major" } });
      addSeg(A, B);
      addGood(c);
      bad.splice(k, 1);
      k--;
      progress = true;
    }
    if (!progress) break;
  }
  return { links: out, left: new Set(bad.flat()) };
}

function newEdgeKeys(edges: readonly NewEdge[]): { a: Id; b: Id }[] {
  return edges.map((e) => ({ a: e.from, b: e.to }));
}

export const plannedExtension = {
  id: "planned.extension",
  version: 1,
  kind: "planned",
  params: PLANNED_PARAMS as never,
  generate: generateExtension,
} as import("@burgwright/core").LayerStrategy;
