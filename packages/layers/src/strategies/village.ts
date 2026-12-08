// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — mapwright@07d2476 src/mapwright (hamlet/village presets)
//
// Strategy "village.forms" (M2 FR-60, §6.5.3): villages in five forms — hamlet, street, cluster, green,
// scattered — plus auto. Farm lots are `agricultural`, cottages `residential`, the church lot
// `religious`, the green `open`. Fields are not generated (FR-61): `farms: true` is kept in the params
// echo and logged.
import type { Json, Landmark, LayerContext, LayerOutput, LayerStrategy, Rng, WaterBody } from "@burgwright/core";
import { areaCentroid, dist, distPolylineRing, isCCW, pointInPolygon, polygonArea, q, qVec } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { cos, pow, sin } from "@burgwright/core/math";
import { difference, intersection } from "../geom2/boolean.ts";
import { grow } from "../geom2/buffer.ts";
import { chaikin } from "../geom2/chaikin.ts";
import { valueNoise1, valueNoise2, saltFrom } from "../geom2/noise.ts";
import { rdp } from "../geom2/simplify.ts";
import { add, angleOf, arcLengths, closestOnPolyline, dirOf, len, norm, perp, pointAt, resample, sub } from "../geom2/util.ts";
import { FeatureRefused, attempts, checkAbort, fail, phase, runStrategy } from "../robust.ts";
import { applyRoads, givenEntries, parseRoads } from "../shared/roads.ts";
import type { AttemptFailure } from "../robust.ts";
import { assemble } from "../shared/assemble.ts";
import { chooseEntries, classifyByRadius, dropOrphanCrossings, routeApproaches } from "../shared/approach.ts";
import { computeBlocks } from "../shared/blocks.ts";
import { districtsFromLots } from "../shared/districts.ts";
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
import { requireCulture } from "../culture/index.ts";
import { LOT_DIMS, VILLAGE_CHURCH_POPULATION } from "../tuning.ts";

export type VillageForm = "hamlet" | "street" | "cluster" | "green" | "scattered";

interface Params {
  population: number;
  form?: "auto" | VillageForm;
  farms?: boolean;
  approaches?: number;
  roads?: Json;
  culture?: string;
  capital?: boolean;
  mint?: boolean;
}

const ROAD_NAMES = ["Town Street", "Main Street", "Church Lane", "Mill Lane", "Green Lane", "Back Lane", "Long Lane", "Watery Lane", "Moor Lane", "Holloway"];

export const villageForms: LayerStrategy = {
  id: "village.forms",
  version: 1,
  kind: "village",
  params: {
    population: { type: "number", integer: true, min: 1, max: 5000, doc: "Inhabitants; drives the number of farmsteads and cottages (§8.2)." },
    form: { type: "enum", values: ["auto", "hamlet", "street", "cluster", "green", "scattered"], optional: true, doc: 'Village form (default "auto", §6.5.3).' },
    farms: { type: "boolean", optional: true, doc: "Fields requested: recorded only (fields are a later milestone, FR-61)." },
    approaches: { type: "number", integer: true, min: 1, max: 6, optional: true, doc: "Roads arriving from the frame edges (default by form, +1 per river); ignored when roads is given." },
    roads: { type: "json", optional: true, doc: "[{ dir, class?, name? }] (≤ 8): approach roads fixed by the caller (dir in CityParams units; class highway | road | track)." },
    culture: { type: "string", minLength: 1, maxLength: 64, optional: true, doc: 'Culture profile id (default "western-european"); unknown ids are refused (§6.8).' },
    capital: { type: "boolean", optional: true, doc: "A capital (default false); carried, used by civic rules." },
    mint: { type: "boolean", optional: true, doc: "A mint (default = capital); carried, used by civic rules." },
  },
  generate(ctx) {
    return runStrategy(ctx, "village.forms", (run) => {
      const p = ctx.layer.params as unknown as Params;
      if (p.farms === true) ctx.log.info("farms requested but fields are not generated (deferred)", { layer: ctx.layer.id, tag: "farms=requested" });
      requireCulture(p.culture);
      const site = makeSite(ctx);
      const size = sizePlan(p.population, "village");
      if (frameSide(size.builtDiameterM) > site.side * 1.25) {
        return refuse(`population ${p.population} does not fit a ${site.side} m frame; use planSettlement to size the frame`);
      }
      let form = chooseForm(site, p, ctx.rng("form"));
      let out: LayerOutput;
      try {
        out = attempts(`village (${form})`, (a) => buildVillage(ctx, site, p, form, a), ctx.log, ctx.signal);
      } catch (e) {
        // An automatically chosen street form that cannot stay out of the water (a coast cuts every
        // line through the centre) falls back to a cluster; an explicit form is refused as before.
        if (!(e instanceof FeatureRefused) || form !== "street" || (p.form ?? "auto") !== "auto") throw e;
        ctx.log.warn("village street form failed; falling back to cluster", { layer: ctx.layer.id });
        form = "cluster";
        out = attempts(`village (${form})`, (a) => buildVillage(ctx, site, p, form, a), ctx.log, ctx.signal);
      }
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
  green?: { poly: Polygon; edge: number; pond: Polygon | null };
  spaced?: number;
  /** Cluster knot (amendment 1): radius r_k; arm lots beyond it at most 25% and ≤ 2 r_k out. */
  knot?: number;
}

function buildVillage(ctx: LayerContext, site: Site, p: Params, form: VillageForm, attempt: number): LayerOutput | AttemptFailure {
  const rng = (...path: (string | number)[]): Rng => ctx.rng("village", attempt, ...path);
  const size = sizePlan(p.population, "village");
  const worship = requireCulture(p.culture).worship.village;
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
  dropOrphanCrossings(g);
  classifyByRadius(g, centre, R);
  const given = parseRoads(p.roads);
  if (given.ok && given.roads !== null) applyRoads(g, given.roads, (q2) => dist(q2, centre) <= R);
  for (const e of g.live()) if (e.role === "village") { e.cls = "street"; e.width = 6; }
  // Blocks and lots.
  const waterCut = site.waterCut();
  const blocks = computeBlocks(g, { depthFor: (e) => (b.lotRoles.has(e.role) ? b.dims.depth[1] : 0), cuts: b.cuts, cutValid: waterCut, frame: ctx.frame });
  const lots = subdivide(g, blocks, (e, at) => (b.lotRoles.has(e.role) && (b.knot === undefined || dist(at, b.focus) <= 2 * b.knot) ? b.dims : null), (i) => rng("lots", i), false);
  phase(ctx, "lots", { candidates: lots.length, wanted: want });
  // Inside-out selection (spaced for scattered farms).
  // Clusters are knots: Euclidean inside-out, arms beyond r_k capped at 25% of the farms.
  const order = b.knot !== undefined
    ? lots.map((_, i) => i).sort((x, y) => dist(areaCentroid(lots[x]!.poly), b.focus) - dist(areaCentroid(lots[y]!.poly), b.focus) || x - y)
    : insideOut(g, lots, b.centreNode, b.focus);
  let arms = 0;
  const chosen: number[] = [];
  for (const i of order) {
    if (chosen.length >= want) break;
    if (b.knot !== undefined && dist(areaCentroid(lots[i]!.poly), b.focus) > b.knot) {
      if (arms >= Math.floor(0.25 * want)) continue;
      arms++;
    }
    if (b.spaced !== undefined) {
      const c = areaCentroid(lots[i]!.poly);
      if (chosen.some((j) => dist(areaCentroid(lots[j]!.poly), c) < b.spaced!)) continue;
    }
    chosen.push(i);
  }
  // Scattered farms may fall short by up to 10% (FR-21) when the spacing rule leaves no room.
  if (chosen.length < (b.spaced !== undefined ? Math.ceil(0.9 * want) : want)) return fail(`only ${chosen.length} of ${want} lots fit`);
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
  dropOrphanCrossings(g);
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
    if (ge.name !== undefined) { e.name = ge.name; continue; }
    if (key === null || ge.crossing !== undefined) continue;
    if (!nameOfRoute.has(key)) nameOfRoute.set(key, names[ni++ % names.length]!);
    e.name = nameOfRoute.get(key)!;
  }
  // Landmarks.
  const landmarks: Landmark[] = [];
  if (church && churchFoot !== null) {
    const lotId = a.lotId.get(chosen.indexOf(churchLot))!;
    landmarks.push({
      id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: worship.type, protected: true,
      name: nameRng.pick(worship.names), at: qVec(areaCentroid(churchFoot)), footprint: churchFoot, lot: lotId, tags: { rank: "parish" },
    });
  }
  // Amendment 22: dry, at least 2 m from every building (so outside every non-open lot) and not on a carriageway.
  const wellAt = findDry(site, b.focus, g, [...(b.green?.pond != null ? [b.green.pond] : []), ...lotList.map((l) => l.poly)]);
  if (wellAt !== null) landmarks.push({ id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: form === "hamlet" ? "cross" : "well", at: wellAt, lot: null });
  // Pond on the green (a village-layer water body).
  const water2: WaterBody[] = [];
  if (b.green?.pond != null) water2.push({ id: ctx.ids.next("water"), layer: ctx.layer.id, origin: "generated", type: "pond", name: "Village Pond", area: [b.green.pond] });
  // Districts: the green, the church block, farmsteads.
  const greenBlock = b.green !== undefined ? a.blockId.get(allBlocks.length - 1) : undefined;
  const churchBlock = churchLot >= 0 ? a.blockId.get(lots[churchLot]!.block) : undefined;
  const lotsByUse = new Map<string, { poly: Polygon; block: string }[]>();
  const firstLot = new Map<string, Polygon>();
  for (const lot of a.lots) {
    if (!firstLot.has(lot.block)) firstLot.set(lot.block, lot.area);
    const use = lot.block === greenBlock ? "green" : lot.block === churchBlock ? "religious" : "farmstead";
    (lotsByUse.get(use) ?? lotsByUse.set(use, []).get(use)!).push({ poly: lot.area, block: lot.block });
  }
  const districts = districtsFromLots(ctx.ids, ctx.layer.id, a.blocks, lotsByUse, firstLot, ["green", "religious", "farmstead"], ctx.frame);
  phase(ctx, "assembled", { lots: a.lots.length, edges: a.edges.length });
  return { entities: { water: water2, streetNodes: a.nodes, streetEdges: a.edges, blocks: a.blocks, lots: a.lots, landmarks, districts }, demolish: [] };
}

/** A dry point near p on a street verge or the green: off the carriageway, outside every avoided polygon by 3 m (>= 2 m from a building). */
function findDry(site: Site, p: Vec, g: StreetGraph, avoid: readonly Polygon[]): Vec | null {
  for (let r = 4; r <= 30; r += 2) for (let k = 0; k < 16; k++) {
    const x = qVec(add(p, dirOf((k * Math.PI) / 8), r));
    if (site.waterDist(x, 5) >= 5 && g.nearestEdge(x, 3) === null && g.nearestEdge(x, 14) !== null && !avoid.some((a) => pointInPolygon(x, a) || distToRing(x, a.outer) < 3)) return x;
  }
  return null;
}

/** Given roads (FR-85) or generated entries. */
function villageEntries(site: Site, p: Params, n: number, rng: Rng): Vec[] {
  const pr = parseRoads(p.roads);
  if (!pr.ok) throw new FeatureRefused("roads", "invalid-params: " + pr.errors.map((e) => `${e.path}: ${e.message}`).join("; "));
  if (pr.roads === null) return chooseEntries(site, n, rng);
  const ge = givenEntries(site, pr.roads, rng);
  if (!ge.ok) throw new FeatureRefused(`road ${ge.road}`, "its frame edge has no land within 15% of the side");
  return ge.entries;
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
  const entries = villageEntries(site, p, n, rng("entries"));
  if (entries.length === 0) return fail("no frame edge can take a road");
  const res = routeApproaches(g, site, entries, { count: n, population: p.population, target: c, reserved: new Obstacles(), builtRadius: R, rng: rng("approaches"), capital: p.capital === true, debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
  if ("fail" in res) return res;
  const dims: LotDims = form === "cluster" ? { width: [16, 44], depth: [40, 90] } : { width: [LOT_DIMS.farm.width[0], LOT_DIMS.farm.width[1]], depth: [LOT_DIMS.farm.depth[0], LOT_DIMS.farm.depth[1]] };
  const meanW = (dims.width[0] + dims.width[1]) / 2;
  // r_k = √(N · meanLotArea / (π · 0.6)) (amendment 1 §6.5.3).
  const knot = Math.sqrt((want * ((dims.width[0] + dims.width[1]) / 2) * ((dims.depth[0] + dims.depth[1]) / 2)) / (Math.PI * 0.6)) * (1 + 0.1 * attempt);
  if (form === "cluster") {
    growStreets(g, site, water, {
      centre, radius: knot * 0.5, maxRadius: knot, spacing: [40, 75], length: [35, 90], jitter: (30 * Math.PI) / 180, snap: 25, maxDepth: 2,
      classFor: (d) => (d <= 1 ? "lane" : "path"), maxSlope: 0.12, frontageTarget: want * meanW * (2.2 + 0.4 * attempt), clearance: 8,
      rng: rng("growth"), ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}),
    });
  } else if (form === "scattered") {
    growStreets(g, site, water, {
      centre, radius: site.side * 0.47, spacing: [180, 320], length: [120, 300], jitter: (20 * Math.PI) / 180, snap: 10, maxDepth: 2,
      classFor: () => "path", maxSlope: 0.15, frontageTarget: want * 1100 * (1 + 0.3 * attempt), clearance: 8, spread: true,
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
    ...(form === "cluster" ? { knot } : {}),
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
    const theta0 = len(grad) < 0.4 ? r.float(0, Math.PI) : angleOf(grad) + Math.PI / 2;
    const salt = saltFrom(r);
    // With a coast (or a lake) the contour line may run into water: turn it in 11.25° steps until it stays dry.
    line = [];
    for (let k = 0; k < 16; k++) {
      const theta = theta0 + Math.ceil(k / 2) * (k % 2 === 1 ? 1 : -1) * (Math.PI / 16);
      const u = dirOf(theta);
      const n = perp(u);
      line = [];
      for (let s = -site.side; s <= site.side; s += 20) line.push(add(add(centre, u, s), n, 15 * valueNoise1(salt, s / 300)));
      const c = clipToFrame(line, f);
      if (c !== null && !c.some((pt, i) => i > 0 && site.water.crossedBy([c[i - 1]!, pt]).length > 0) && !resample(c, 10).some((pt) => site.waterDist(pt, 12) < 12)) break;
    }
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
  const extra = p.roads != null ? 8 : Math.max(0, approachCount(p, 2, rivers) - 2);
  if (extra > 0) {
    const entries = (p.roads != null ? villageEntries(site, p, 0, rng("entries")) : chooseEntries(site, extra + 2, rng("entries"))).filter((e) => dist(e, road[0]!) > site.side * 0.3 && dist(e, road[road.length - 1]!) > site.side * 0.3).slice(0, extra);
    const res = routeApproaches(g, site, entries, { count: entries.length, population: p.population, target: c, reserved: new Obstacles(), builtRadius: R, rng: rng("approaches"), capital: p.capital === true, debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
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
  // Amendment 1: spindle (60%), triangular (20%) or irregular four-sided (20%); ends of unequal
  // sharpness; independent boundary noise of 10–20% of the half-width on each side.
  const x = r.next();
  const shape = x < 0.6 ? "spindle" : x < 0.8 ? "triangle" : "four";
  const sharpA = r.float(0.6, 1.5), sharpB = r.float(0.6, 1.5);
  const taper = r.float(0.75, 1.25);
  const amp = r.float(0.1, 0.2);
  const saltTop = saltFrom(r), saltBot = saltFrom(r);
  const profile = (t: number): number => {
    const tt = Math.min(1, Math.max(0, t));
    if (shape === "spindle") return sin(Math.PI * (tt < 0.5 ? 0.5 * pow(2 * tt, sharpA) : 1 - 0.5 * pow(2 * (1 - tt), sharpB)));
    if (shape === "triangle") return Math.min(1, tt / 0.12) * pow(1 - tt, 0.8);
    return Math.min(1, tt / 0.15, (1 - tt) / 0.15) * (taper + (1 - taper) * tt);
  };
  const halfAt = (t: number, side: 1 | -1): number => (Wg / 2) * Math.max(0.15, profile(t)) * (1 + amp * valueNoise1(side > 0 ? saltTop : saltBot, t * 6));
  const greenPts = (off: number, side: 1 | -1): Vec[] => {
    const pts: Vec[] = [];
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      pts.push(add(add(centre, u, (t - 0.5) * Lg), n, side * (halfAt(t, side) + off)));
    }
    return pts;
  };
  const greenRing = [...greenPts(0, -1), ...greenPts(0, 1).reverse()].map(qVec);
  const greenPoly: Polygon = { outer: isCCW(greenRing) ? greenRing : greenRing.reverse() };
  // The ring road: two arcs 3.5 m outside the green, meeting at the tips.
  const tipOff = 20;
  const arc = (sg: number): Vec[] => [add(centre, u, -Lg / 2 - tipOff), ...greenPts(3.5, sg as 1 | -1), add(centre, u, Lg / 2 + tipOff)];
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
  // The pond (probability 0.6): off-centre, irregular (radial noise ±25%), never a circle.
  let pondPoly: Polygon | null = null;
  if (r.chance(0.6)) {
    const pr = r.float(10, 30);
    const pondSalt = saltFrom(r);
    for (let tryN = 0; tryN < 6 && pondPoly === null; tryN++) {
      const pc = add(add(centre, u, r.float(-Lg / 4, Lg / 4)), n, r.float(-0.25, 0.25) * Wg / 2);
      const pond: Vec[] = [];
      for (let i = 0; i < 20; i++) {
        const ang = (2 * Math.PI * i) / 20;
        pond.push(qVec(add(pc, [cos(ang), sin(ang)], pr * (1 + 0.25 * valueNoise2(pondSalt, 2 * cos(ang) + 4, 2 * sin(ang) + 4)))));
      }
      const poly: Polygon = { outer: isCCW(pond) ? pond : pond.reverse() };
      if (pond.every((v) => pointInPolygon(v, greenPoly)) && !pond.some((v) => distToRing(v, greenPoly.outer) < 5)) pondPoly = poly;
    }
  }
  const greenLot = (pondPoly !== null ? difference(greenPoly, grow([pondPoly], 0.3)) : [greenPoly]).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
  if (greenLot === undefined) return fail("empty green");
  // Approaches come in at the tips.
  const nApp = approachCount(p, 2, rivers);
  const entries = villageEntries(site, p, nApp, rng("entries"));
  const reserved = new Obstacles();
  reserved.addAll(grow([greenPoly], 3));
  for (const e of entries) {
    const tgt = dist(e, tip1) <= dist(e, tip2) ? t1 : t2;
    const res = routeApproaches(g, site, [e], { count: 1, population: p.population, target: tgt, reserved, builtRadius: R, rng: rng("approaches", g.edges.length), capital: p.capital === true, route: entries.indexOf(e), debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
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
