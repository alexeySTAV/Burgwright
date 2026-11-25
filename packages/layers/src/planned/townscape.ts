// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Planned landmarks, wealth, storeys, villas and districts (M3a §6.9). Runs on the finished planned lots:
// landmark rules in table order convert a lot (or, for a park, a whole block) and give it a footprint;
// then every remaining residential lot gets its wealth, storeys and form; districts follow FR-38.
import type { Block, District, Id, IdAllocator, Landmark, Lot, Rng } from "@burgwright/core";
import { areaCentroid, pointInPolygon } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { SegmentIndex } from "../geom2/segindex.ts";
import { closestOnPolyline } from "../geom2/util.ts";
import { districtsFromLots } from "../shared/districts.ts";
import { footprintIn } from "../shared/landmarks.ts";
import type { PlannedProfile } from "./profile.ts";
import { VILLA_MAX_SHARE } from "./tuning.ts";

export interface TsEdge { id: Id; from: Id; to: Id; path: readonly Vec[]; cls: string; role?: string }
export interface TownscapeInput {
  layer: string;
  lots: Lot[];
  /** Blocks of the planned layer (percée margin lots sit in lower blocks and are not listed). */
  blocks: Block[];
  laneBlocks: ReadonlySet<Id>;
  edges: readonly TsEdge[];
  lower: readonly TsEdge[];
  nodePos: ReadonlyMap<Id, Vec>;
  ringPl: readonly (readonly Vec[])[];
  centre: Vec;
  water: readonly Polygon[];
  year: number;
  population: number;
  townPopulation: number;
  capital: boolean;
  /** Baroque (§6.10): storeys 2–3, no villas, squares first at `squareNodes` (fan apex, gate). */
  baroque?: boolean;
  squareNodes?: readonly Id[];
  profile: PlannedProfile;
  churchNames: readonly string[];
  rng: (...path: (string | number)[]) => Rng;
  ids: IdAllocator;
  frame: Rect;
  info: (msg: string, data?: Record<string, unknown>) => void;
}
export interface TownscapeOut { lots: Lot[]; landmarks: Landmark[]; districts: District[]; stats: Record<string, number> }

const dist = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const SQUARE_SPACING_M = 400;
const MIN_FOOTPRINT_M2 = 80;
const PARK_M2 = { lo: 20_000, hi: 80_000, floor: 4_000 } as const;

/** Names the ring edges and the connected planned avenues from the profile (used in order, then unnamed). */
export function nameStreets(edges: readonly { from: Id; to: Id; cls: string; name?: string; tags?: Record<string, string> }[], profile: PlannedProfile): void {
  for (const e of edges) if (e.tags?.["role"] === "ring") e.name = profile.ring[0]!;
  const av = edges.filter((e) => e.cls === "avenue" && e.tags?.["role"] !== "ring" && e.tags?.["role"] !== "percee");
  const parent = new Map<Id, Id>();
  const find = (x: Id): Id => { let r = x; while (parent.get(r) !== undefined && parent.get(r) !== r) r = parent.get(r)!; return r; };
  for (const e of av) { for (const n of [e.from, e.to]) if (!parent.has(n)) parent.set(n, n); const a = find(e.from), b = find(e.to); if (a !== b) parent.set(a < b ? b : a, a < b ? a : b); }
  const roots = [...new Set(av.map((e) => find(e.from)))].sort();
  for (const e of av) { const i = roots.indexOf(find(e.from)); if (i < profile.avenue.length) e.name = profile.avenue[i]!; }
}

export function placeTownscape(inp: TownscapeInput): TownscapeOut {
  let lots = inp.lots;
  const landmarks: Landmark[] = [];
  const stats: Record<string, number> = {};
  const edgeById = new Map<Id, TsEdge>();
  for (const e of inp.lower) edgeById.set(e.id, e);
  for (const e of inp.edges) edgeById.set(e.id, e);
  const cen = new Map<Id, Vec>();
  const cOf = (l: Lot): Vec => { let c = cen.get(l.id); if (c === undefined) { c = areaCentroid(l.area); cen.set(l.id, c); } return c; };
  const isRes = (l: Lot): boolean => l.use === "residential" && l.tags?.["form"] === "perimeter";
  const taken = new Set<Id>();
  const ringDist = (p: Vec): number => {
    if (inp.ringPl.length === 0) return dist(p, inp.centre);
    let d = Infinity;
    for (const pl of inp.ringPl) d = Math.min(d, closestOnPolyline(p, pl as Vec[]).d);
    return d;
  };
  const dOf = new Map<Id, number>();
  let D = 1;
  for (const l of lots) if (isRes(l)) { const d = ringDist(cOf(l)); dOf.set(l.id, d); if (d > D) D = d; }
  const roleOf = (l: Lot): string => edgeById.get(l.frontage)?.role ?? "";
  const clsOf = (l: Lot): string => edgeById.get(l.frontage)?.cls ?? "";
  const isAvenueFront = (l: Lot): boolean => (clsOf(l) === "avenue" || clsOf(l) === "boulevard") && roleOf(l) !== "ring";
  const free = (): Lot[] => lots.filter((l) => isRes(l) && !taken.has(l.id) && l.tags?.["margin"] !== "percee"); // §6.8: margins stay residential
  const nameAt = (list: readonly string[], i: number): string => (list.length === 0 ? "" : list[i % list.length]!);

  const convert = (l: Lot, type: string, use: string, want: [number, number] | null, name: string): boolean => {
    let fp: Polygon | null = null;
    if (want !== null) {
      const path = edgeById.get(l.frontage)?.path;
      if (path === undefined) return false;
      fp = footprintIn(l.area, path, want, 2);
      if (fp === null) return false;
      const a = Math.abs(fp.outer.reduce((s, p, i) => { const q = fp!.outer[(i + 1) % fp!.outer.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
      if (a < MIN_FOOTPRINT_M2) return false;
    }
    l.use = use;
    l.tags = { ...(l.tags ?? {}), landmark: type };
    if (use === "open") { l.density = 0; delete l.storeys; } else { l.density = 0.6; l.storeys = type === "church" ? 2 : 3; }
    taken.add(l.id);
    landmarks.push({ id: inp.ids.next("landmarks"), layer: inp.layer, origin: "generated", type, name, at: cOf(l), ...(fp !== null ? { footprint: fp } : { footprint: l.area }), lot: l.id } as Landmark);
    stats[type] = (stats[type] ?? 0) + 1;
    return true;
  };
  /** The first lot, in score order (ties by id), that takes the landmark. */
  const place = (cands: readonly Lot[], score: (l: Lot) => number, type: string, use: string, want: [number, number], name: string): boolean => {
    const order = cands.map((l) => ({ l, s: score(l) })).sort((a, b) => a.s - b.s || (a.l.id < b.l.id ? -1 : 1));
    for (const { l } of order.slice(0, 60)) if (convert(l, type, use, want, name)) return true;
    return false;
  };
  const spread = (type: string): ((l: Lot) => number) => {
    const have = landmarks.filter((k) => k.type === type).map((k) => k.at);
    return (l) => (have.length === 0 ? 0 : -Math.min(...have.map((p) => dist(p, cOf(l)))));
  };
  const skip = (type: string, why: string): void => inp.info(`planned.extension: no site for ${type}, skipped`, { why });

  // --- squares: junctions of >= 5 arms or ring x avenue, at most one per 400 m
  const arms = new Map<Id, number>(), hasRing = new Set<Id>(), hasAvenue = new Set<Id>();
  for (const e of [...inp.edges, ...inp.lower]) for (const n of [e.from, e.to]) arms.set(n, (arms.get(n) ?? 0) + 1);
  for (const e of inp.edges) for (const n of [e.from, e.to]) { if (e.role === "ring") hasRing.add(n); else if (e.cls === "avenue" || e.cls === "boulevard") hasAvenue.add(n); }
  const plannedNodes = new Set<Id>();
  for (const e of inp.edges) { plannedNodes.add(e.from); plannedNodes.add(e.to); }
  const juncs = [...plannedNodes].filter((n) => (arms.get(n) ?? 0) >= 5 || (hasRing.has(n) && hasAvenue.has(n))).sort((a, b) => (arms.get(b) ?? 0) - (arms.get(a) ?? 0) || (a < b ? -1 : 1));
  const squares: Vec[] = [];
  const squareAt = (cands: readonly Id[], reach: number, spacing = SQUARE_SPACING_M): void => {
    for (const n of cands) {
      const p = inp.nodePos.get(n);
      if (p === undefined || squares.some((q) => dist(p, q) < spacing)) continue;
      const near = free().filter((l) => dist(cOf(l), p) <= reach).sort((a, b) => dist(cOf(a), p) - dist(cOf(b), p) || (a.id < b.id ? -1 : 1))[0];
      if (near === undefined) continue;
      if (convert(near, "square", "open", null, nameAt(inp.profile.names.square, squares.length))) squares.push(p);
    }
  };
  if (inp.baroque && inp.squareNodes !== undefined) squareAt(inp.squareNodes, 90, 150);
  squareAt(juncs, 70);
  // A junction whose neighbourhood was demolished for the ring or avenues: fall back to any planned junction of 3+ arms.
  if (squares.length === 0) squareAt([...plannedNodes].filter((n) => (arms.get(n) ?? 0) >= 3).sort((a, b) => (arms.get(b) ?? 0) - (arms.get(a) ?? 0) || (a < b ? -1 : 1)), 90);
  stats["junctions"] = juncs.length;
  if (squares.length === 0) skip("square", "no junction with a free lot");

  // --- parks: whole blocks near the ring
  const parkN = Math.max(inp.population >= 15_000 ? 1 : 0, Math.round(inp.population / 50_000));
  const lotsOfBlock = new Map<Id, Lot[]>();
  for (const l of lots) { const a = lotsOfBlock.get(l.block) ?? []; a.push(l); lotsOfBlock.set(l.block, a); }
  const area = (p: Polygon): number => Math.abs(p.outer.reduce((s, v, i) => { const q = p.outer[(i + 1) % p.outer.length]!; return s + v[0] * q[1] - q[0] * v[1]; }, 0)) / 2 - (p.holes ?? []).reduce((s, h) => s + Math.abs(h.reduce((t, v, i) => { const q = h[(i + 1) % h.length]!; return t + v[0] * q[1] - q[0] * v[1]; }, 0)) / 2, 0);
  const parks: Lot[] = [];
  for (let k = 0; k < parkN; k++) {
    const cands = inp.blocks.map((b) => ({ b, a: area(b.area), ls: lotsOfBlock.get(b.id) ?? [] }))
      .filter((x) => !parks.some((p) => p.block === x.b.id) && !inp.laneBlocks.has(x.b.id) && x.ls.length > 0 && x.a >= PARK_M2.floor && x.a <= PARK_M2.hi && x.ls.every((l) => !taken.has(l.id) && (isRes(l) || l.use === "yard")))
      .map((x) => ({ ...x, d: ringDist(areaCentroid(x.b.area)) }));
    if (cands.length === 0) { skip("park", "no whole block of a usable size"); break; }
    const tier = (x: { a: number; d: number }): number => (x.a >= PARK_M2.lo ? 0 : 1) * 1e9 + (x.d > 0.5 * D ? 1e8 : 0);
    cands.sort((x, y) => tier(x) - tier(y) || (tier(x) >= 1e9 ? y.a - x.a : x.d - y.d) || (x.b.id < y.b.id ? -1 : 1));
    const c = cands[0]!;
    const gone = new Set(c.ls.map((l) => l.id));
    lots = lots.filter((l) => !gone.has(l.id));
    const at = pointInPolygon(areaCentroid(c.b.area), c.b.area) ? areaCentroid(c.b.area) : cOf(c.ls[0]!);
    const park: Lot = { id: inp.ids.next("lots"), layer: inp.layer, origin: "generated", area: c.b.area, block: c.b.id, frontage: c.ls[0]!.frontage, use: "open", buildings: "derived", density: 0, tags: { park: "1" } };
    lots.push(park);
    cen.set(park.id, at);
    taken.add(park.id);
    parks.push(park);
    landmarks.push({ id: inp.ids.next("landmarks"), layer: inp.layer, origin: "generated", type: "park", name: nameAt(inp.profile.names.park, k), at, footprint: c.b.area, lot: park.id } as Landmark);
    stats["park"] = (stats["park"] ?? 0) + 1;
    stats["parkM2"] = (stats["parkM2"] ?? 0) + Math.round(c.a);
  }

  // --- the other rules, in table order
  const squareLots = lots.filter((l) => l.tags?.["landmark"] === "square");
  const nearSquare = (l: Lot, r: number): boolean => squareLots.some((s) => dist(cOf(s), cOf(l)) <= r);
  const P = inp.population, T = inp.townPopulation;
  const big = (l: Lot, m2: number): boolean => area(l.area) >= m2;
  const churches = Math.floor(P / 15_000);
  for (let i = 0; i < churches; i++) {
    const c = free().filter((l) => big(l, 250) && (isAvenueFront(l) || nearSquare(l, 60)));
    if (!place(c, (l) => spread("church")(l) + (nearSquare(l, 60) ? -1e4 : 0), "church", "religious", [14, 24], nameAt(inp.churchNames, i))) { skip("church", "no block facing a square or avenue"); break; }
  }
  if (inp.year >= 1870) for (let i = 0; i < Math.floor(P / 8_000); i++) {
    if (!place(free().filter((l) => big(l, 300)), spread("school"), "school", "civic", [18, 28], nameAt(inp.profile.names.school, i))) { skip("school", "no free planned lot"); break; }
  }
  if (inp.year >= 1860) for (let i = 0; i < Math.floor(P / 60_000); i++) {
    if (!place(free().filter((l) => big(l, 300) && isAvenueFront(l)), spread("market-hall"), "market-hall", "commercial", [18, 28], nameAt(inp.profile.names["market-hall"], i))) { skip("market-hall", "no avenue frontage lot"); break; }
  }
  // Ring frontage first; where the ring lots were demolished or taken, the free lots nearest the ring (or the old centre without a ring).
  const ringScore = (l: Lot): number => (roleOf(l) === "ring" ? -1e6 : 0) + (dOf.get(l.id) ?? 1e5) - 0.01 * area(l.area);
  if (T >= 50_000 && !place(free().filter((l) => big(l, 300)), ringScore, "theatre", "civic", [20, 32], nameAt(inp.profile.names.theatre, 0))) skip("theatre", "no free lot");
  if ((inp.capital || T >= 200_000) && inp.year >= 1850 && !place(free().filter((l) => big(l, 300)), (l) => ringScore(l) + (nearSquare(l, 80) ? -1e5 : 0), "opera", "civic", [24, 36], nameAt(inp.profile.names.opera, 0))) skip("opera", "no free lot");
  if (inp.capital || T >= 100_000) if (!place(free().filter((l) => big(l, 400)), (l) => -(dOf.get(l.id) ?? 0), "barracks", "civic", [30, 50], nameAt(inp.profile.names.barracks, 0))) skip("barracks", "no outer lot");

  // --- wealth, storeys, villas
  const open = new SegmentIndex(25);
  for (const l of lots) if (l.tags?.["landmark"] === "square" || l.tags?.["park"] === "1") open.addRing(l.area.outer);
  const wet = new SegmentIndex(50);
  for (const w of inp.water) wet.addPolygon(w);
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  const planned = lots.filter((l) => isRes(l) && !taken.has(l.id));
  const wealth = new Map<Id, number>();
  for (const l of planned) {
    const role = roleOf(l), c = cOf(l), d = dOf.get(l.id) ?? ringDist(c);
    let w = role === "ring" ? 0.85 : role === "percee" ? 0.8 : isAvenueFront(l) ? 0.65 : 0.55 - 0.35 * (d / D);
    if (open.nearest(c, 30) !== Infinity) w += 0.1;
    if (wet.nearest(c, 40) !== Infinity) w += 0.05;
    w += inp.rng("wealth", l.id).float(-0.05, 0.05);
    if (l.tags?.["margin"] === "percee") w = Math.max(w, 0.7);
    wealth.set(l.id, Math.round(clamp(w) * 100) / 100);
  }
  const villaCap = Math.floor(VILLA_MAX_SHARE * planned.length);
  const villas = new Set<Id>();
  if (inp.year >= 1860 && !inp.baroque) {
    const v = planned.filter((l) => wealth.get(l.id)! >= 0.7 && (dOf.get(l.id) ?? 0) / D > 0.6 && roleOf(l) !== "ring" && roleOf(l) !== "percee" && l.tags?.["margin"] !== "percee")
      .sort((a, b) => wealth.get(b.id)! - wealth.get(a.id)! || (a.id < b.id ? -1 : 1));
    for (const l of v.slice(0, villaCap)) villas.add(l.id);
  }
  const [s0, s1] = inp.baroque ? [2, 3] : inp.year < 1850 ? [3, 4] : inp.year < 1890 ? [4, 5] : [5, 6];
  for (const l of planned) {
    const r = inp.rng("storeys", l.id);
    const w = wealth.get(l.id)!;
    l.tags = { ...(l.tags ?? {}), wealth: w.toFixed(2) };
    if (villas.has(l.id)) { l.tags["form"] = "villa"; l.storeys = r.int(2, 3); l.density = 0.5; continue; }
    const role = roleOf(l);
    l.storeys = Math.min(7, r.int(s0, s1) + (role === "ring" || role === "percee" ? 1 : 0));
    if (l.tags["margin"] === "percee") l.storeys = Math.min(6, Math.max(5, l.storeys)); // §6.8: margins are 5–6
  }
  stats["villas"] = villas.size;

  // --- districts (FR-38 over planned lots)
  const mine = lots.filter((l) => l.tags?.["replaces"] === undefined);
  const byUse = new Map<string, { poly: Polygon; block: string }[]>();
  const firstLot = new Map<string, Polygon>();
  for (const l of mine) {
    const use = l.tags?.["park"] === "1" ? "park" : l.tags?.["form"] === "villa" ? "villas" : "extension";
    (byUse.get(use) ?? byUse.set(use, []).get(use)!).push({ poly: l.area, block: l.block });
    if (!firstLot.has(l.block)) firstLot.set(l.block, l.area);
  }
  const districts = districtsFromLots(inp.ids, inp.layer, inp.blocks, byUse, firstLot, ["park", "villas", "extension"], inp.frame);
  for (const d of districts) {
    let s = 0, n = 0;
    for (const l of mine) { const w = l.tags?.["wealth"]; if (w !== undefined && pointInPolygon(cOf(l), d.area)) { s += Number(w); n++; } }
    if (n > 0) d.wealth = Math.round((s / n) * 100) / 100;
  }
  stats["districts"] = districts.length;
  return { lots, landmarks, districts, stats };
}
