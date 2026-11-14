// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — mapwright@07d2476 src/mapwright (hamlet/village presets)
//
// Strategy "village.forms" (M2 FR-60, §6.5.3): villages in five forms — hamlet, street, cluster, green,
// scattered — plus auto. Farm lots are `agricultural`, cottages `residential`, the church lot
// `religious`, the green `open`. Fields are not generated (FR-61): `farms: true` is kept in the params
// echo and logged.
import type { Landmark, LayerContext, LayerOutput, LayerStrategy, Rng, WaterBody } from "@burgwright/core";
import { areaCentroid, dist, distPolylineRing, isCCW, pointInPolygon, polygonArea, q, qVec } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { cos, sin } from "@burgwright/core/math";
import { difference, intersection } from "../geom2/boolean.ts";
import { grow } from "../geom2/buffer.ts";
import { chaikin } from "../geom2/chaikin.ts";
import { valueNoise1, saltFrom } from "../geom2/noise.ts";
import { rdp } from "../geom2/simplify.ts";
import { add, angleOf, arcLengths, closestOnPolyline, dirOf, len, norm, perp, pointAt, resample, sub } from "../geom2/util.ts";
import { FeatureRefused, attempts, checkAbort, fail, phase, runStrategy } from "../robust.ts";
import type { AttemptFailure } from "../robust.ts";
import { assemble } from "../shared/assemble.ts";
import { chooseEntries, classifyByRadius, routeApproaches } from "../shared/approach.ts";
import { computeBlocks } from "../shared/blocks.ts";
import { makeDistricts } from "../shared/districts.ts";
import { StreetGraph } from "../shared/graph.ts";
import type { GEdge } from "../shared/graph.ts";
import { growStreets } from "../shared/growth.ts";
import { footprintIn } from "../shared/landmarks.ts";
import { subdivide } from "../shared/lots.ts";
import type { LotDims, LotOut } from "../shared/lots.ts";
import { Obstacles } from "../shared/obstacles.ts";
import { insideOut, pruneStreets } from "../shared/prune.ts";
import { makeSite } from "../shared/site.ts";
import type { Site } from "../shared/site.ts";
import { frameSide, sizePlan } from "../size/model.ts";
import { LOT_DIMS, VILLAGE_CHURCH_POPULATION } from "../tuning.ts";

export type VillageForm = "hamlet" | "street" | "cluster" | "green" | "scattered";

interface Params {
  population: number;
  form?: "auto" | VillageForm;
  farms?: boolean;
  approaches?: number;
}

const CHURCH_NAMES = ["St Mary", "St Andrew", "St Michael", "All Saints", "St Peter", "St Lawrence", "Holy Trinity", "St Giles", "St Margaret", "St John"];
const ROAD_NAMES = ["Town Street", "Main Street", "Church Lane", "Mill Lane", "Green Lane", "Back Lane", "Long Lane", "Watery Lane", "Moor Lane", "Holloway"];

export const villageForms: LayerStrategy = {
  id: "village.forms",
  version: 1,
  kind: "village",
  params: {
    population: { type: "number", integer: true, min: 1, max: 5000, doc: "Inhabitants; drives the number of farmsteads and cottages (§8.2)." },
    form: { type: "enum", values: ["auto", "hamlet", "street", "cluster", "green", "scattered"], optional: true, doc: 'Village form (default "auto", §6.5.3).' },
    farms: { type: "boolean", optional: true, doc: "Fields requested: recorded only (fields are a later milestone, FR-61)." },
    approaches: { type: "number", integer: true, min: 1, max: 6, optional: true, doc: "Roads arriving from the frame edges (default by form, +1 per river)." },
  },
  generate(ctx) {
    return runStrategy(ctx, "village.forms", (run) => {
      const p = ctx.layer.params as unknown as Params;
      if (p.farms === true) ctx.log.info("farms requested but fields are not generated (deferred)", { layer: ctx.layer.id, tag: "farms=requested" });
      const site = makeSite(ctx);
      const size = sizePlan(p.population, "village");
      if (frameSide(size.builtDiameterM) > site.side * 1.25) {
        return refuse(`population ${p.population} does not fit a ${site.side} m frame; use planSettlement to size the frame`);
      }
      const form = chooseForm(site, p, ctx.rng("form"));
      const out = attempts(`village (${form})`, (a) => buildVillage(ctx, site, p, form, a), ctx.log, ctx.signal);
      run.info["form"] = form;
      run.info["lots_target"] = size.target;
      run.info["lots_actual"] = (out.entities.lots ?? []).filter((l) => l.use === "agricultural" || l.use === "residential").length;
      return out;
    });
  },
};

function refuse(message: string): never {
  throw new FeatureRefused("village", message);
}

/** auto (§6.5.3): < 40 people → hamlet; a river or a valley (mean slope > 6%) → street; else by the form stream. */
export function chooseForm(site: Site, p: Params, rng: Rng): VillageForm {
  const f = p.form ?? "auto";
  if (f !== "auto") return f;
  if (p.population < 40) return "hamlet";
  const hasRiver = site.water.bodies.some((w) => w.type === "river");
  let slope = 0, n = 0;
  const g = site.grid;
  for (let r = 0; r < g.rows; r += 5) for (let c = 0; c < g.cols; c += 5) { slope += site.slope([g.ox + c * g.cellM, g.oy + r * g.cellM]); n++; }
  if (hasRiver || slope / Math.max(1, n) > 0.06) return "street";
  const x = rng.next();
  if (p.population < 120) return x < 0.3 ? "scattered" : x < 0.7 ? "cluster" : "green";
  return x < 0.5 ? "cluster" : x < 0.8 ? "green" : "street";
}

function chooseCentre(site: Site, rng: Rng, minWater: number): Vec | null {
  const step = site.side / 40;
  let best: Vec | null = null;
  let bestS = Infinity;
  for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
    const p: Vec = [site.centre[0] + dx * step, site.centre[1] + dy * step];
    if (site.waterDist(p, minWater) < minWater || site.slope(p) > 0.08) continue;
    const s = dist(p, site.centre) + rng.float(0, site.side * 0.05);
    if (s < bestS) { bestS = s; best = p; }
  }
  return best === null ? null : qVec(best);
}

interface Built {
  g: StreetGraph;
  centreNode: number;
  focus: Vec;
  churchAt: Vec;
  reserved: Obstacles;
  cuts: Polygon[];
  /** Graph edge roles that may carry lots. */
  lotRoles: Set<string>;
  dims: LotDims;
  green?: { poly: Polygon; edge: number; pond: Polygon };
  spaced?: number;
}

function buildVillage(ctx: LayerContext, site: Site, p: Params, form: VillageForm, attempt: number): LayerOutput | AttemptFailure {
  const rng = (...path: (string | number)[]): Rng => ctx.rng("village", attempt, ...path);
  const size = sizePlan(p.population, "village");
  const church = form !== "hamlet" && p.population >= VILLAGE_CHURCH_POPULATION;
  const want = size.farm + size.residential + (church ? 1 : 0);
  const rivers = site.water.bodies.filter((w) => w.type === "river").length;
  const water = new Obstacles();
  water.addAll(site.water.pieces.map((w) => w.poly));
  const centre = chooseCentre(site, rng("centre"), form === "street" ? 20 : 40);
  if (centre === null) return fail("no dry, gentle site for the village centre");
  const R = Math.max(150, size.builtDiameterM * (0.7 + 0.2 * attempt));
  let b: Built | AttemptFailure;
  switch (form) {
    case "street": b = streetForm(ctx, site, p, centre, rivers, rng, R); break;
    case "green": b = greenForm(ctx, site, p, centre, rivers, rng, R); break;
    default: b = radialForm(ctx, site, p, form, centre, rivers, rng, R, water, want, attempt); break;
  }
  if ("fail" in b) return b;
  checkAbort(ctx.signal);
  const { g } = b;
  classifyByRadius(g, centre, R);
  for (const e of g.live()) if (e.role === "village") { e.cls = "street"; e.width = 6; }
  // Blocks and lots.
  const waterCut = site.water.pieces.length > 0 ? grow(site.water.pieces.map((w) => w.poly), 0.3) : [];
  const blocks = computeBlocks(g, { depthFor: (e) => (b.lotRoles.has(e.role) ? b.dims.depth[1] : 0), cuts: [...waterCut, ...b.cuts], frame: ctx.frame });
  const lots = subdivide(g, blocks, (e) => (b.lotRoles.has(e.role) ? b.dims : null), (i) => rng("lots", i), false);
  phase(ctx, "lots", { candidates: lots.length, wanted: want });
  // Inside-out selection (spaced for scattered farms).
  const order = insideOut(g, lots, b.centreNode, b.focus);
  const chosen: number[] = [];
  for (const i of order) {
    if (chosen.length >= want) break;
    if (b.spaced !== undefined) {
      const c = areaCentroid(lots[i]!.poly);
      if (chosen.some((j) => dist(areaCentroid(lots[j]!.poly), c) < b.spaced!)) continue;
    }
    chosen.push(i);
  }
  if (chosen.length < want) return fail(`only ${chosen.length} of ${want} lots fit`);
  // Church lot: a large lot near the church point that holds a church footprint.
  let churchLot = -1;
  let churchFoot: Polygon | null = null;
  if (church) {
    const byNear = [...chosen].sort((x, y) => dist(areaCentroid(lots[x]!.poly), b.churchAt) - dist(areaCentroid(lots[y]!.poly), b.churchAt) || x - y);
    const want2: [number, number] = p.population >= 400 ? [12, 26] : [9, 19];
    for (const i of byNear.slice(0, 12)) {
      const fp = footprintIn(lots[i]!.poly, g.edges[lots[i]!.edge]!.path, want2, 3);
      if (fp !== null) { churchLot = i; churchFoot = fp; break; }
    }
    if (churchLot < 0) return fail("no lot near the church site holds a church");
  }
  const lotList = chosen.map((i) => lots[i]!);
  if (b.green !== undefined) {
    // The ring road may have been split since; front the green on the nearest live ring piece.
    const gp = b.green.poly;
    let best: { e: GEdge; d: number } | null = null;
    for (const e of g.live()) {
      if (e.role !== "village") continue;
      const d = distPolylineRing(e.path, gp.outer) - e.width / 2;
      if (best === null || d < best.d - 1e-9) best = { e, d };
    }
    if (best === null || best.d > 0.9) return fail("the green has no frontage");
    b.green.edge = best.e.id;
  }
  const used = new Set(lotList.map((l) => l.edge));
  if (b.green !== undefined) used.add(b.green.edge);
  pruneStreets(g, used, new Set(["approach", "crossing", "village", "main"]));
  // Uses: church, cottages (random among the rest), farms.
  const cottageRng = rng("cottages");
  const rest = chosen.filter((i) => i !== churchLot);
  const cottages = new Set(cottageRng.shuffle(rest).slice(0, size.residential));
  // The green: its own block and open lot.
  const extraLots: LotOut[] = [];
  const keep = new Set<number>();
  const allBlocks = [...blocks];
  if (b.green !== undefined) {
    allBlocks.push(b.green.poly);
    keep.add(allBlocks.length - 1);
    extraLots.push({ poly: b.green.poly, block: allBlocks.length - 1, edge: b.green.edge, kind: "yard", frontM: 0, at: b.green.poly.outer[0]! });
  }
  const allLots = [...lotList, ...extraLots];
  const idxOf = new Map(chosen.map((ci, k) => [ci, k]));
  const nameRng = rng("names");
  const a = assemble(ctx.ids, ctx.layer.id, g, allBlocks, allLots, (l, i) => {
    if (i >= lotList.length) return { use: "open", density: 0, name: "The Green" };
    const ci = chosen[i]!;
    if (ci === churchLot) return { use: "religious", density: 0.3, storeys: 1 };
    if (cottages.has(ci)) return { use: "residential", density: 0.5, storeys: 1 };
    return { use: "agricultural", density: 0.35, storeys: 1 };
  }, keep);
  void idxOf;
  // Street names: the main village road and lanes.
  const names = nameRng.shuffle(ROAD_NAMES);
  let ni = 0;
  const nameOfRoute = new Map<string, string>();
  const graphOf = new Map([...a.edgeId].map(([gid, id]) => [id, g.edges[gid]!]));
  for (const e of a.edges) {
    const ge = graphOf.get(e.id)!;
    const key = ge.role === "village" ? "village" : ge.route !== undefined ? `r${ge.route}` : null;
    if (key === null || ge.crossing !== undefined) continue;
    if (!nameOfRoute.has(key)) nameOfRoute.set(key, names[ni++ % names.length]!);
    e.name = nameOfRoute.get(key)!;
  }
  // Landmarks.
  const landmarks: Landmark[] = [];
  if (church && churchFoot !== null) {
    const lotId = a.lotId.get(chosen.indexOf(churchLot))!;
    landmarks.push({
      id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: "church", protected: true,
      name: `${nameRng.pick(CHURCH_NAMES)}'s Church`, at: qVec(areaCentroid(churchFoot)), footprint: churchFoot, lot: lotId, tags: { rank: "parish" },
    });
  }
  const wellAt = findDry(site, b.focus, g, b.green !== undefined ? [b.green.pond] : []);
  if (wellAt !== null) landmarks.push({ id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: form === "hamlet" ? "cross" : "well", at: wellAt, lot: null });
  // Pond on the green (a village-layer water body).
  const water2: WaterBody[] = [];
  if (b.green !== undefined) water2.push({ id: ctx.ids.next("water"), layer: ctx.layer.id, origin: "generated", type: "pond", name: "Village Pond", area: [b.green.pond] });
  // Districts: the green, the church block, farmsteads.
  const greenBlock = b.green !== undefined ? a.blockId.get(allBlocks.length - 1) : undefined;
  const churchBlock = churchLot >= 0 ? a.blockId.get(lots[churchLot]!.block) : undefined;
  const districts = makeDistricts(ctx.ids, ctx.layer.id, a.blocks, (bl) => (bl.id === greenBlock ? "green" : bl.id === churchBlock ? "religious" : "farmstead"), ["green", "religious", "farmstead"], 4, ctx.frame);
  phase(ctx, "assembled", { lots: a.lots.length, edges: a.edges.length });
  return { entities: { water: water2, streetNodes: a.nodes, streetEdges: a.edges, blocks: a.blocks, lots: a.lots, landmarks, districts }, demolish: [] };
}

/** A dry point near p, off the streets (for a well or cross). */
function findDry(site: Site, p: Vec, g: StreetGraph, avoid: readonly Polygon[]): Vec | null {
  for (let r = 10; r < 120; r += 10) for (let k = 0; k < 8; k++) {
    const x = qVec(add(p, dirOf((k * Math.PI) / 4), r));
    if (site.waterDist(x, 5) >= 5 && g.nearestEdge(x, 6) === null && !avoid.some((a) => pointInPolygon(x, a) || distToRing(x, a.outer) < 5)) return x;
  }
  return null;
}

function approachCount(p: Params, base: number, rivers: number): number {
  return Math.min(6, p.approaches ?? base + rivers);
}

/** hamlet, cluster, scattered: roads converge on the centre; cluster grows lanes, scattered tracks. */
function radialForm(ctx: LayerContext, site: Site, p: Params, form: VillageForm, centre: Vec, rivers: number, rng: (...p: (string | number)[]) => Rng, R: number, water: Obstacles, want: number, attempt: number): Built | AttemptFailure {
  const g = new StreetGraph();
  const c = g.node(centre, "junction");
  const base = form === "cluster" ? rng("roads").int(2, 4) : 2;
  const n = approachCount(p, base, rivers);
  const entries = chooseEntries(site, n, rng("entries"));
  if (entries.length === 0) return fail("no frame edge can take a road");
  const res = routeApproaches(g, site, entries, { count: n, population: p.population, target: c, reserved: new Obstacles(), builtRadius: R, rng: rng("approaches") });
  if ("fail" in res) return res;
  const dims: LotDims = form === "cluster" ? { width: [16, 44], depth: [45, 120] } : { width: [LOT_DIMS.farm.width[0], LOT_DIMS.farm.width[1]], depth: [LOT_DIMS.farm.depth[0], LOT_DIMS.farm.depth[1]] };
  const meanW = (dims.width[0] + dims.width[1]) / 2;
  if (form === "cluster") {
    growStreets(g, site, water, {
      centre, radius: R * 0.8, spacing: [50, 90], length: [40, 110], jitter: (25 * Math.PI) / 180, snap: 15, maxDepth: 2,
      classFor: (d) => (d <= 1 ? "lane" : "path"), maxSlope: 0.12, frontageTarget: want * meanW * (2.2 + 0.4 * attempt), clearance: 8,
      rng: rng("growth"), ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}),
    });
  } else if (form === "scattered") {
    growStreets(g, site, water, {
      centre, radius: site.side * 0.47, spacing: [180, 320], length: [120, 300], jitter: (20 * Math.PI) / 180, snap: 10, maxDepth: 2,
      classFor: () => "path", maxSlope: 0.15, frontageTarget: want * 900 * (1 + 0.3 * attempt), clearance: 8, spread: true,
      rng: rng("growth"), ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}),
    });
    for (const e of g.live()) if (e.role === "growth") e.role = "track";
  } else if (form === "hamlet") {
    // nothing beyond the crossroads
  }
  return {
    g, centreNode: c, focus: centre, churchAt: centre, reserved: new Obstacles(), cuts: [],
    lotRoles: new Set(["approach", "main", "growth", "track", "crossing"]), dims,
    ...(form === "scattered" ? { spaced: 150 } : {}),
  };
}

/** street: one through road along the river valley (60–150 m from the bank) or along a contour. */
function streetForm(ctx: LayerContext, site: Site, p: Params, centre: Vec, rivers: number, rng: (...p: (string | number)[]) => Rng, R: number): Built | AttemptFailure {
  const f = site.frame;
  const r = rng("street");
  const river = site.water.bodies.filter((w) => w.type === "river" && w.centreline !== undefined).sort((a, b) => arcLengths(b.centreline as Vec[]).at(-1)! - arcLengths(a.centreline as Vec[]).at(-1)! || (a.id < b.id ? -1 : 1))[0];
  let line: Vec[];
  if (river !== undefined) {
    const cl = resample(river.centreline as Vec[], 20);
    const side = r.chance(0.5) ? 1 : -1;
    const off = (river.widthM ?? 30) / 2 + r.float(60, 150);
    line = cl.map((pt, i) => {
      const a = cl[Math.max(0, i - 1)]!, b = cl[Math.min(cl.length - 1, i + 1)]!;
      const n = perp(norm(sub(b, a)));
      return add(pt, n, side * off);
    });
    line = chaikin(rdp(line, 4), 2);
  } else {
    const grad: Vec = [site.height([centre[0] + 10, centre[1]]) - site.height([centre[0] - 10, centre[1]]), site.height([centre[0], centre[1] + 10]) - site.height([centre[0], centre[1] - 10])];
    const theta = len(grad) < 0.4 ? r.float(0, Math.PI) : angleOf(grad) + Math.PI / 2;
    const u = dirOf(theta);
    const n = perp(u);
    const salt = saltFrom(r);
    line = [];
    for (let s = -site.side; s <= site.side; s += 20) line.push(add(add(centre, u, s), n, 15 * valueNoise1(salt, s / 300)));
  }
  const road = clipToFrame(line, f);
  if (road === null || arcLengths(road).at(-1)! < site.side * 0.5) return fail("the village street does not cross the frame");
  for (let i = 1; i < road.length; i++) if (site.water.crossedBy([road[i - 1]!, road[i]!]).length > 0) return fail("the village street would enter water");
  for (const pt of resample(road, 10)) if (site.waterDist(pt, 12) < 12) return fail("the village street runs too close to water");
  const g = new StreetGraph();
  const a = g.node(road[0]!, "frameEdge");
  const z = g.node(road[road.length - 1]!, "frameEdge");
  const eid = g.edge(a, z, road, { cls: "street", role: "village", depth: 0 });
  if (eid === null) return fail("degenerate village street");
  const near = closestOnPolyline(centre, g.edges[eid]!.path);
  const c = g.split(eid, near.s, "junction");
  const focus = g.nodes[c]!.at;
  // Further approaches (beyond the street's two ends) meet the street at its centre.
  const extra = Math.max(0, approachCount(p, 2, rivers) - 2);
  if (extra > 0) {
    const entries = chooseEntries(site, extra + 2, rng("entries")).filter((e) => dist(e, road[0]!) > site.side * 0.3 && dist(e, road[road.length - 1]!) > site.side * 0.3).slice(0, extra);
    const res = routeApproaches(g, site, entries, { count: entries.length, population: p.population, target: c, reserved: new Obstacles(), builtRadius: R, rng: rng("approaches") });
    if ("fail" in res) return res;
  }
  return { g, centreNode: c, focus, churchAt: focus, reserved: new Obstacles(), cuts: [], lotRoles: new Set(["village"]), dims: { width: [LOT_DIMS.farm.width[0], LOT_DIMS.farm.width[1]], depth: [LOT_DIMS.farm.depth[0], LOT_DIMS.farm.depth[1]] } };
}

/** green: the road splits around a lens-shaped green with a pond; lots face the ring road. */
function greenForm(ctx: LayerContext, site: Site, p: Params, centre: Vec, rivers: number, rng: (...p: (string | number)[]) => Rng, R: number): Built | AttemptFailure {
  const r = rng("green");
  const Lg = Math.min(600, Math.max(200, 200 + (p.population - 100) * 0.8)) * r.float(0.9, 1.1);
  const Wg = Math.min(150, Math.max(50, 50 + p.population / 5)) * r.float(0.9, 1.1);
  const theta = r.float(0, Math.PI);
  const u = dirOf(theta);
  const n = perp(u);
  const k = 24;
  const lens = (half: number): Vec[] => {
    const top: Vec[] = [], bottom: Vec[] = [];
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      const s = (t - 0.5) * Lg;
      const h = half * sin(Math.PI * t);
      top.push(add(add(centre, u, s), n, h));
      bottom.push(add(add(centre, u, s), n, -h));
    }
    return [...bottom, ...top.slice(1, -1).reverse()];
  };
  const greenRing = lens(Wg / 2).map(qVec);
  const greenPoly: Polygon = { outer: isCCW(greenRing) ? greenRing : greenRing.reverse() };
  // The ring road: two arcs 3.5 m outside the green, meeting at the tips.
  const tipOff = 20;
  const arc = (sg: number): Vec[] => {
    const pts: Vec[] = [add(centre, u, -Lg / 2 - tipOff)];
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      const s = (t - 0.5) * Lg;
      pts.push(add(add(centre, u, s), n, sg * ((Wg / 2) * sin(Math.PI * t) + 3.5)));
    }
    pts.push(add(centre, u, Lg / 2 + tipOff));
    return pts;
  };
  const tip1 = add(centre, u, -Lg / 2 - 20), tip2 = add(centre, u, Lg / 2 + 20);
  const f = site.frame;
  const inner: Rect = { minX: f.minX + 50, minY: f.minY + 50, maxX: f.maxX - 50, maxY: f.maxY - 50 };
  for (const pt of [...arc(1), ...arc(-1)]) {
    if (!(pt[0] > inner.minX && pt[0] < inner.maxX && pt[1] > inner.minY && pt[1] < inner.maxY)) return fail("the green does not fit the frame");
    if (site.waterDist(pt, 30) < 30) return fail("the green touches water");
  }
  const g = new StreetGraph();
  const t1 = g.node(tip1, "junction"), t2 = g.node(tip2, "junction");
  const top = g.edge(t1, t2, arc(1), { cls: "street", role: "village", depth: 0 });
  const bot = g.edge(t1, t2, arc(-1), { cls: "street", role: "village", depth: 0 });
  if (top === null || bot === null) return fail("degenerate green ring");
  // The pond: a circle on the green, clear of its edge.
  const pr = r.float(10, 30);
  const pc = add(centre, u, r.float(-Lg / 6, Lg / 6));
  const pond: Vec[] = [];
  for (let i = 0; i < 24; i++) pond.push(qVec(add(pc, [cos((2 * Math.PI * i) / 24), sin((2 * Math.PI * i) / 24)], pr)));
  const pondPoly: Polygon = { outer: pond };
  if (!pond.every((v) => pointInPolygon(v, greenPoly)) || pond.some((v) => distToRing(v, greenPoly.outer) < 5)) return fail("the pond does not fit the green");
  const greenLot = difference(greenPoly, grow([pondPoly], 0.3)).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
  if (greenLot === undefined) return fail("empty green");
  // Approaches come in at the tips.
  const nApp = approachCount(p, 2, rivers);
  const entries = chooseEntries(site, nApp, rng("entries"));
  const reserved = new Obstacles();
  reserved.addAll(grow([greenPoly], 3));
  for (const e of entries) {
    const tgt = dist(e, tip1) <= dist(e, tip2) ? t1 : t2;
    const res = routeApproaches(g, site, [e], { count: 1, population: p.population, target: tgt, reserved, builtRadius: R, rng: rng("approaches", g.edges.length) });
    if ("fail" in res) return res;
  }
  const churchAt = add(centre, u, (r.chance(0.5) ? 1 : -1) * (Lg / 2 + 30));
  return {
    g, centreNode: t1, focus: centre, churchAt, reserved, cuts: grow([greenPoly], 0.3),
    lotRoles: new Set(["village", "approach", "main"]), dims: { width: [LOT_DIMS.farm.width[0], LOT_DIMS.farm.width[1]], depth: [LOT_DIMS.farm.depth[0], LOT_DIMS.farm.depth[1]] },
    green: { poly: greenLot, edge: top, pond: pondPoly },
  };
}

function distToRing(p: Vec, r: readonly Vec[]): number {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const c = closestOnPolyline(p, [r[i]!, r[(i + 1) % r.length]!]);
    best = Math.min(best, c.d);
  }
  return best;
}

/** Clips a polyline to the frame: the longest inside piece, with exact boundary end points. */
function clipToFrame(pl: readonly Vec[], f: Rect): Vec[] | null {
  const inside = (p: Vec): boolean => p[0] >= f.minX && p[0] <= f.maxX && p[1] >= f.minY && p[1] <= f.maxY;
  const pieces: Vec[][] = [];
  let cur: Vec[] = [];
  const cross = (a: Vec, b: Vec): Vec => {
    let t0 = 0, t1 = 1;
    for (let it = 0; it < 50; it++) {
      const m = (t0 + t1) / 2;
      const p: Vec = [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m];
      if (inside(p) === inside(a)) t0 = m; else t1 = m;
    }
    const p: Vec = [a[0] + (b[0] - a[0]) * (inside(a) ? t0 : t1), a[1] + (b[1] - a[1]) * (inside(a) ? t0 : t1)];
    // Snap onto the nearest frame side.
    const ds = [Math.abs(p[0] - f.minX), Math.abs(p[0] - f.maxX), Math.abs(p[1] - f.minY), Math.abs(p[1] - f.maxY)];
    const k = ds.indexOf(Math.min(...ds));
    return k === 0 ? [f.minX, q(p[1])] : k === 1 ? [f.maxX, q(p[1])] : k === 2 ? [q(p[0]), f.minY] : [q(p[0]), f.maxY];
  };
  for (let i = 0; i < pl.length; i++) {
    const p = pl[i]!;
    const prev = pl[i - 1];
    if (inside(p)) {
      if (cur.length === 0 && prev !== undefined) cur.push(cross(prev, p));
      cur.push(p);
    } else if (cur.length > 0 && prev !== undefined) {
      cur.push(cross(prev, p));
      pieces.push(cur);
      cur = [];
    }
  }
  if (cur.length > 0) pieces.push(cur);
  const best = pieces.filter((x) => x.length >= 2).sort((a, b) => arcLengths(b).at(-1)! - arcLengths(a).at(-1)!)[0];
  return best ?? null;
}

void intersection;
void pointAt;
