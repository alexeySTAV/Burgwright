// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:parish2001; ref:watabou-posts
//
// Strategy "organic.streets" (M2 FR-50, §6.5.1): a streets-first medieval town. The market sits where
// the approach roads converge (dry, gentle, near a quayable bank for ports); the approaches become the
// main streets meeting at a plaza ringed by streets; side streets grow outward in rings; then walls,
// gates, citadel, quays, crossings, blocks and lots, pruning to the size target, landmarks, districts.
import type { Json, LayerContext, LayerOutput, LayerStrategy, Rng } from "@burgwright/core";
import { areaCentroid, dist, distPointSegment, isCCW, pointInPolygon, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { acos } from "@burgwright/core/math";
import { grow } from "../geom2/buffer.ts";
import { add, angleOf as angleOfV, arcLengths, closestOnPolyline, dirOf, norm, perp, pointAt, slice, sub } from "../geom2/util.ts";
import { sideOf } from "../shared/crossings.ts";
import { FeatureRefused, attempts, checkAbort, fail, phase, runStrategy } from "../robust.ts";
import type { AttemptFailure } from "../robust.ts";
import { chooseEntries, classifyByRadius, defaultApproaches, routeApproaches, routeLeg } from "../shared/approach.ts";
import { StreetGraph } from "../shared/graph.ts";
import { frontageInside, growStreets } from "../shared/growth.ts";
import { makeEnvelope } from "../shared/envelope.ts";
import { givenEntries, parseRoads } from "../shared/roads.ts";
import { CLASS_WIDTH } from "../shared/graph.ts";
import { Obstacles } from "../shared/obstacles.ts";
import { makeSite } from "../shared/site.ts";
import type { Site } from "../shared/site.ts";
import { requireCulture } from "../culture/index.ts";
import { finishTown } from "../shared/town.ts";
import { landFirst } from "../shared/landfirst/calibrate.ts";
import { coreArea as lfCoreArea } from "../shared/landfirst/footprint.ts";
import { ribbons } from "../shared/landfirst/plots.ts";
import type { Plot } from "../shared/landfirst/plots.ts";
import { inPolys, routePolylines, wireLots, wireStreets } from "../shared/landfirst/wire.ts";
import { QUAY_OFFSET_M, quayLines } from "../shared/quays.ts";
import { tightWallRing } from "../shared/walls.ts";
import { OUTLINE_CLOSE_M } from "../shared/outline.ts";
import { LF_WIDTH, MAINS_CITY_POPULATION, RIBBON_ARM_RCORE } from "../tuning.ts";
import { frameSide, sizePlan } from "../size/model.ts";
import { CATHEDRAL_POPULATION, LOT_DIMS, ORGANIC_MAX_POPULATION, RADIAL_HOPS, SUBURB_ARM_RCORE, SUBURB_SHARE, WALLS_AUTO_POPULATION } from "../tuning.ts";

export interface TownParams {
  population: number;
  walls?: "none" | "wall" | "auto";
  citadel?: boolean;
  citadelInside?: boolean;
  plaza?: boolean;
  temple?: boolean;
  shanty?: boolean;
  port?: boolean;
  farms?: boolean;
  approaches?: number;
  roads?: Json;
  culture?: string;
  capital?: boolean;
  mint?: boolean;
}

export const TOWN_PARAMS = {
  population: { type: "number", integer: true, min: 1, max: ORGANIC_MAX_POPULATION, doc: "Inhabitants; drives the lot count and built area (§8.2)." },
  walls: { type: "enum", values: ["none", "wall", "auto"], optional: true, doc: `Town wall: none, wall, or auto (wall from P ${WALLS_AUTO_POPULATION}; default none).` },
  citadel: { type: "boolean", optional: true, doc: "A castle with its own wall (default false)." },
  citadelInside: { type: "boolean", optional: true, doc: "Put the citadel inside the walls rather than at the edge (default false)." },
  plaza: { type: "boolean", optional: true, doc: "A market plaza (default true)." },
  temple: { type: "boolean", optional: true, doc: "A church (a cathedral from P 20 000) at the market (default true)." },
  shanty: { type: "boolean", optional: true, doc: "A shantytown along the approach roads (default false)." },
  port: { type: "boolean", optional: true, doc: "Quays along the bank near the market (needs water; default false)." },
  farms: { type: "boolean", optional: true, doc: "Fields requested: recorded only (FR-61)." },
  approaches: { type: "number", integer: true, min: 1, max: 6, optional: true, doc: "Roads arriving from the frame edges (default 2 + 1 per river); ignored when roads is given." },
  roads: { type: "json", optional: true, doc: "[{ dir, class?, name? }] (≤ 8): approach roads fixed by the caller (dir in CityParams units; class highway | road | track)." },
  culture: { type: "string", minLength: 1, maxLength: 64, optional: true, doc: 'Culture profile id (default "western-european"); unknown ids are refused (§6.8).' },
  capital: { type: "boolean", optional: true, doc: "A capital (default false); carried, used by civic rules." },
  mint: { type: "boolean", optional: true, doc: "A mint (default = capital); carried, used by civic rules." },
} as const;

export const organicStreets: LayerStrategy = {
  id: "organic.streets",
  version: 1,
  kind: "organic",
  params: TOWN_PARAMS as unknown as LayerStrategy["params"],
  generate(ctx) {
    return runStrategy(ctx, "organic.streets", (run) => {
      const p = ctx.layer.params as unknown as TownParams;
      if (p.farms === true) ctx.log.info("farms requested but fields are not generated (deferred)", { layer: ctx.layer.id, tag: "farms=requested" });
      requireCulture(p.culture);
      const site = makeSite(ctx);
      const size = sizePlan(p.population, "town", { shanty: p.shanty === true });
      if (frameSide(size.builtDiameterM) > site.side * 1.25) throw new FeatureRefused("town", `population ${p.population} does not fit a ${site.side} m frame; use planSettlement to size the frame`);
      // Land-first (§6.5.1, Amendment 20, Step 28e); the streets-first buildTown is unreferenced until Step 28e2.
      const out = attempts("town layout", (a) => buildTownLandFirst(ctx, site, p, a), ctx.log, ctx.signal);
      run.info["lots_target"] = size.target;
      run.info["lots_actual"] = (out.entities.lots ?? []).filter((l) => l.use === "residential").length;
      return out;
    });
  },
};

/** Market site (§6.5.1 step 2): minimizes the distance to the entry→centre lines; dry, gentle, ≥ 30 m from water, ports ≤ 150 m from a bank. */
export function chooseMarket(site: Site, entries: readonly Vec[], port: boolean, clear: number, rng: Rng, room = 0): Vec | null {
  const first = scanMarket(site, entries, port, clear, rng, room, site.side / 60);
  if (first !== null) return first;
  // [Amendment 11] Second, finer pass (step ≤ 50 m) only when the first finds nothing; the first pass is unchanged.
  const fine = Math.min(50, site.side / 60 / 3);
  return scanMarket(site, entries, port, clear, rng, room, fine, Math.ceil((21 * (site.side / 60)) / fine));
}

function scanMarket(site: Site, entries: readonly Vec[], port: boolean, clear: number, rng: Rng, room: number, step: number, half = 21): Vec | null {
  let best: Vec | null = null;
  let bestS = Infinity;
  for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) {
    const p: Vec = [site.centre[0] + dx * step, site.centre[1] + dy * step];
    if (site.slope(p) >= 0.05) continue;
    const wd = site.waterDist(p, 400);
    if (wd < Math.max(30, clear)) continue;
    if (port && wd > 150 + clear) continue;
    let s = 0;
    for (const e of entries) s += distPointSegment(p, e, site.centre);
    s += 0.3 * dist(p, site.centre) + rng.float(0, step);
    // Room to grow: penalize water (and the frame edge) within `room` of the site.
    if (room > 0) {
      let wet = 0;
      for (let k = 0; k < 16; k++) for (const f of [0.5, 1]) {
        const q2 = add(p, dirOf((k * Math.PI) / 8), room * f);
        if (!inFrame(site, q2, 0) || site.water.at(q2, false) !== null) wet++;
      }
      s += (wet / 32) * 8 * room;
    }
    if (s < bestS) { bestS = s; best = p; }
  }
  return best === null ? null : qVec(best);
}

/** A convex plaza polygon of `area` m² around c (an irregular quadrilateral), CCW, quantized. */
export function plazaPolygon(c: Vec, area: number, rng: Rng): Polygon {
  const theta = rng.float(0, Math.PI);
  const aspect = rng.float(1, 1.6);
  const hw = Math.sqrt(area / aspect) / 2, hl = hw * aspect;
  const u = dirOf(theta), v = perp(u);
  const j = (k: number): number => k * rng.float(0.85, 1.1);
  let ring = [add(add(c, u, -j(hl)), v, -j(hw)), add(add(c, u, j(hl)), v, -j(hw)), add(add(c, u, j(hl)), v, j(hw)), add(add(c, u, -j(hl)), v, j(hw))].map(qVec);
  if (!isCCW(ring)) ring = ring.reverse();
  return { outer: ring };
}

/** The convex ring offset outward by d (adjacent offset edges intersected). */
export function offsetConvex(r: readonly Vec[], d: number): Vec[] {
  const n = r.length;
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n]!, b = r[i]!, c = r[(i + 1) % n]!;
    const n1 = perp(norm(sub(b, a))), n2 = perp(norm(sub(c, b)));
    // Outward of a CCW ring is the right-hand side: −left normal.
    const o1: Vec = [-n1[0], -n1[1]], o2: Vec = [-n2[0], -n2[1]];
    const bis = norm([o1[0] + o2[0], o1[1] + o2[1]]);
    const cosHalf = bis[0] * o1[0] + bis[1] * o1[1];
    out.push(add(b, bis, d / Math.max(0.2, cosHalf)));
  }
  return out;
}

void buildTown;

/** §6.5.1 steps 1–9 land-first (Amendment 20); finishTown does walls, the served pass and step 10. */
function buildTownLandFirst(ctx: LayerContext, site: Site, p: TownParams, attempt: number): LayerOutput | AttemptFailure {
  const rng = (...path: (string | number)[]): Rng => ctx.rng("town", attempt, ...path);
  const P = p.population;
  const size = sizePlan(P, "town", { shanty: p.shanty === true });
  const builtR = size.builtDiameterM / 2;
  const rivers = site.water.bodies.filter((w) => w.type === "river").length;
  const parsedRoads = parseRoads(p.roads);
  if (!parsedRoads.ok) throw new FeatureRefused("roads", "invalid-params: " + parsedRoads.errors.map((e) => `${e.path}: ${e.message}`).join("; "));
  const roads = parsedRoads.roads;
  let entries: Vec[];
  if (roads !== null) {
    const ge = givenEntries(site, roads, rng("given entries"));
    if (!ge.ok) throw new FeatureRefused(`road ${ge.road}`, "its frame edge has no land within 15% of the side");
    entries = ge.entries;
  } else entries = chooseEntries(site, p.approaches ?? defaultApproaches(rivers), rng("entries"));
  if (entries.length === 0) return fail("no frame edge can take a road");
  // Step 7: the plaza is clamp(1 300 + 0.14·P, 1 500, 6 000) m².
  const plazaArea = Math.min(6000, Math.max(1500, 1300 + 0.14 * P));
  const plazaR = Math.sqrt(plazaArea / Math.PI) * 1.3;
  const market = chooseMarket(site, entries, p.port === true, plazaR + 20, rng("market"), builtR);
  if (market === null) return fail("no market site (dry, gentle, ≥ 30 m from water" + (p.port === true ? ", ≤ 150 m from a bank)" : ")"));
  if (p.port === true && site.water.pieces.length === 0) return fail("port: no water");
  const rCore0 = Math.sqrt(lfCoreArea(size) / Math.PI);
  const er = rng("envelope");
  // The envelope only places an edge citadel (FR-34; castle sites are Step 28f) and feeds the civic radius.
  const env = makeEnvelope(market, rCore0, angleOfV(sub(entries[0]!, market)), er.float(1, 1.4), er);
  const plaza = plazaPolygon(market, plazaArea, rng("plaza"));
  let citadel: { poly: Polygon; inside: boolean } | null = null;
  if (p.citadel === true) {
    const rc = Math.min(90, Math.max(35, 30 + Math.sqrt(P) * 0.25));
    const inside = p.citadelInside === true;
    const radius = inside ? Math.max(rc + plazaR + 40, rCore0 * 0.45) : rCore0 * 0.95;
    const cr = rng("citadel");
    let best: { c: Vec; h: number } | null = null;
    const theta0 = cr.float(0, 2 * Math.PI);
    for (let k = 0; k < 16; k++) {
      const th = theta0 + (k * Math.PI) / 8;
      const c = add(market, dirOf(th), inside ? radius : env.radius(th) * 0.72);
      if (!inFrame(site, c, rc + 30) || site.waterDist(c, rc + 25) < rc + 25) continue;
      if (dist(c, market) < rc + plazaR + 40) continue;
      if (entries.some((e) => distPointSegment(c, e, market) < rc + 15)) continue;
      const h = site.height(c);
      if (best === null || h > best.h) best = { c, h };
    }
    if (best === null) return fail("citadel: no dry site");
    const pts: Vec[] = [];
    const k = cr.int(5, 7);
    for (let i = 0; i < k; i++) pts.push(qVec(add(best.c, dirOf(theta0 + (2 * Math.PI * i) / k + cr.float(-0.2, 0.2)), rc * cr.float(0.8, 1.1))));
    citadel = { poly: { outer: isCCW(pts) ? pts : pts.reverse() }, inside };
  }
  const g = new StreetGraph();
  const mk = g.node(market, "junction");
  const reserved = new Obstacles();
  if (citadel !== null) reserved.addAll(grow([citadel.poly], 4));
  const dbg = (m: string, f: Record<string, unknown>): void => ctx.log.debug(m, { layer: ctx.layer.id, ...f });
  for (let k = 0; k < entries.length; k++) {
    const res = routeApproaches(g, site, [entries[k]!], { count: 1, population: P, target: mk, reserved, builtRadius: builtR, rng: rng("approach", k), trunk: roads?.[k]?.class === "highway", capital: p.capital === true, route: k, debug: dbg });
    if ("fail" in res) {
      ctx.log.debug("approach dropped", { layer: ctx.layer.id, entry: k, reason: res.fail });
      if (k === entries.length - 1 && !g.live().some((x) => x.role === "approach")) return res;
    }
  }
  // Every river near the town gets a road from its far bank (§2.6), as before.
  const R = rCore0 * (1 + SUBURB_ARM_RCORE) + 50;
  for (const w of site.water.bodies) {
    if (w.type !== "river" || w.centreline === undefined) continue;
    const town = townNodes(g, mk);
    if (g.live().some((x) => x.crossing?.over === w.id && town.has(x.a) && town.has(x.b))) continue;
    if (closestOnPolyline(market, w.centreline as Vec[]).d > Math.max(R, site.side / 3)) continue;
    const far = chooseEntries(site, 6, rng("far", w.id)).filter((e) => sideOf(w, e) !== sideOf(w, market));
    for (const e of far) {
      const res = routeApproaches(g, site, [e], { count: 1, population: P, target: mk, reserved, builtRadius: builtR, rng: rng("far approach", w.id), capital: p.capital === true, route: entries.length + 20, debug: dbg });
      if (!("fail" in res)) break;
    }
  }
  classifyByRadius(g, market, rCore0);
  if (roads !== null) for (const e of g.live()) {
    if (e.route === undefined || e.route >= roads.length || (e.role !== "approach" && e.role !== "main" && e.role !== "crossing")) continue;
    const r = roads[e.route]!;
    if (r.name !== undefined) e.name = r.name;
    if (r.class === "road") e.cls = "street";
    else if (r.class === "track") e.cls = env.rho(e.path[Math.floor(e.path.length / 2)]!) <= 1 ? "lane" : "path";
    e.width = CLASS_WIDTH[e.cls];
  }
  const routes = routePolylines(g, mk);
  if (routes.length === 0) return fail("no approach route reaches the market");
  const quays = p.port === true ? quayLines(site, market, P, reserved) : [];
  if (p.port === true && quays.length === 0) return fail("port: no quayable bank near the market");
  checkAbort(ctx.signal);
  // Steps 3–9 (first half): footprint, mains, split, reserves, plots, calibration, ribbons. A retry varies the streams.
  const layerKey0 = ctx.layer.seed ?? ctx.layer.id;
  const layerKey = attempt === 0 ? layerKey0 : `${layerKey0}#${attempt}`;
  const lf = landFirst({ site, plaza, market, citadel: citadel?.poly ?? null, approaches: routes.map((r) => r.pl), population: P, shanty: p.shanty === true, seed: ctx.below.seed, layer: layerKey, quays, quayW: 2 * QUAY_OFFSET_M });
  const rCore = Math.sqrt(lf.aCore / Math.PI);
  phase(ctx, "land-first", { target: lf.target, inside: Math.round(lf.inside), ribbon: Math.round(lf.ribbon), passes: lf.passes.length, aCore: Math.round(lf.aCore), blocks: lf.reserves.blocks.length, plots: lf.plots.length });
  checkAbort(ctx.signal);
  const roadW = LF_WIDTH.main[P >= MAINS_CITY_POPULATION ? 1 : 0];
  const w = wireStreets(g, site, lf, routes, mk, { population: P, capital: p.capital === true, roadW });
  phase(ctx, "land-first streets", { ...w.stats });
  // Shantytown: ribbons of shanty plots beyond the suburb arms (§6.5.1 step 10, FR-37).
  let shanty: Plot[] = [];
  if (p.shanty === true && size.shanty > 0) {
    shanty = ribbons({ site, fp: lf.fp, routes: routes.map((r) => r.pl), target: size.shanty, rCore, roadW, seed: ctx.below.seed, layer: layerKey, key: "shanty",
      startM: RIBBON_ARM_RCORE * rCore + 10, armM: 3 * rCore, w: LOT_DIMS.shanty.width, d: LOT_DIMS.shanty.depth, avoid: lf.plots.filter((x) => x.ribbon).map((x) => x.polygon) });
    if (shanty.length < Math.ceil(0.9 * size.shanty)) return fail(`only ${shanty.length} of ${size.shanty} shantytown lots fit`);
  }
  // The principal church is the cathedral's churchyard, else the churchyard nearest the market (the temple landmark).
  const yards = lf.plots.filter((x) => x.kind === "churchyard").sort((a, b) => Number(b.church === "cathedral") - Number(a.church === "cathedral") || dist(areaCentroid(a.polygon), market) - dist(areaCentroid(b.polygon), market));
  const principal = p.temple !== false ? yards[0] ?? null : null;
  const temple = principal !== null ? { poly: principal.polygon, type: (principal.church === "cathedral" || P >= CATHEDRAL_POPULATION ? "cathedral" : "church") as "church" | "cathedral" } : null;
  const wired = wireLots(g, lf, shanty);
  if (principal !== null) wired.lots = wired.lots.filter((l) => l.poly !== principal.polygon);
  const walled = p.walls === "wall" || (p.walls === "auto" && P >= WALLS_AUTO_POPULATION);
  const wallRing = walled ? tightWallRing([...lf.fp.polygon, ...(citadel !== null && !citadel.inside ? [citadel.poly] : [])], market, 15, OUTLINE_CLOSE_M, rng("wall")) : undefined;
  const ring: Polygon | null = wallRing !== undefined && wallRing.length >= 3 ? { outer: wallRing } : null;
  const inCore = (q: Vec): boolean => (ring !== null ? pointInPolygon(q, ring) : inPolys(lf.fp.polygon, q));
  const gateSites = lf.ms.mains.filter((m) => m.kind === "approach").map((m) => m.path[0]!);
  const reservedPolys = [...grow([plaza], 0.3), ...(temple !== null ? grow([temple.poly], 0.3) : []), ...(citadel !== null ? grow([citadel.poly], 3) : [])];
  return finishTown(ctx, site, g, {
    // The plaza block is inset 0.15 m: market-row lots are rounded to the 0.1 m grid along its edge (INV-L2).
    size, population: P, market, marketNode: w.marketNode, plaza: { outer: offsetConvex(plaza.outer, -0.15).map(qVec) }, temple, citadel, coreRadius: rCore, growthRadius: rCore * (1 + SUBURB_ARM_RCORE) + 50, envelope: env,
    walled, shanty: p.shanty === true, port: p.port === true, capital: p.capital === true, mint: p.mint === true, reserved, reservedPolys, rng, clearance: 7, culture: requireCulture(p.culture),
    ...(wallRing !== undefined ? { wallRing } : {}), inTown: inCore, lf: { wired, inCore, gateSites },
  });
}

function buildTown(ctx: LayerContext, site: Site, p: TownParams, attempt: number): LayerOutput | AttemptFailure {
  const rng = (...path: (string | number)[]): Rng => ctx.rng("town", attempt, ...path);
  const P = p.population;
  const size = sizePlan(P, "town", { shanty: p.shanty === true });
  const builtR = size.builtDiameterM / 2;
  const rivers = site.water.bodies.filter((w) => w.type === "river").length;
  const parsedRoads = parseRoads(p.roads);
  if (!parsedRoads.ok) throw new FeatureRefused("roads", "invalid-params: " + parsedRoads.errors.map((e) => `${e.path}: ${e.message}`).join("; "));
  const roads = parsedRoads.roads;
  let entries: Vec[];
  if (roads !== null) {
    const ge = givenEntries(site, roads, rng("given entries"));
    if (!ge.ok) throw new FeatureRefused(`road ${ge.road}`, "its frame edge has no land within 15% of the side");
    entries = ge.entries;
  } else entries = chooseEntries(site, p.approaches ?? defaultApproaches(rivers), rng("entries"));
  if (entries.length === 0) return fail("no frame edge can take a road");
  const plazaArea = Math.min(6000, Math.max(1500, 1500 + P * 0.1));
  const plazaR = Math.sqrt(plazaArea / Math.PI) * 1.3;
  const market = chooseMarket(site, entries, p.port === true, plazaR + 20, rng("market"), builtR);
  if (market === null) return fail("no market site (dry, gentle, ≥ 30 m from water" + (p.port === true ? ", ≤ 150 m from a bank)" : ")"));
  // The compact envelope (amendment 1): R_core from the core's share of the built area, widened for
  // water inside it and on retries; stretched along the main approach axis.
  const coreShare = 1 - SUBURB_SHARE - (size.shanty / Math.max(1, size.total));
  // ×1.25: core lots are deepened to fill their blocks, so each takes more ground than the estimate.
  let rCore = 1.3 * Math.sqrt((coreShare * size.builtAreaM2) / Math.PI) * (1 + 0.1 * attempt);
  let dry = 0;
  for (let k = 0; k < 64; k++) {
    const q2 = add(market, dirOf((k * Math.PI) / 16), rCore * (0.3 + 0.7 * ((k % 4) + 1) / 4));
    if (inFrame(site, q2, 0) && site.water.at(q2, false) === null) dry++;
  }
  rCore *= Math.min(1.8, 1 / Math.sqrt(Math.max(0.3, dry / 64)));
  const er = rng("envelope");
  const axisPt = entries[0]!;
  const env = makeEnvelope(market, rCore, angleOfV(sub(axisPt, market)), er.float(1, 1.4), er);
  const coreRadius = rCore;
  if (p.port === true && site.water.pieces.length === 0) return fail("port: no water");
  const g = new StreetGraph();
  const reserved = new Obstacles();
  const reservedPolys: Polygon[] = [];
  // Plaza with its ring of streets.
  let plaza: Polygon | null = null;
  let marketNode: number;
  const ring: number[] = [];
  if (p.plaza !== false) {
    plaza = plazaPolygon(market, plazaArea, rng("plaza"));
    const off = offsetConvex(plaza.outer, 3.5);
    for (const v of off) ring.push(g.node(v, "junction"));
    for (let i = 0; i < ring.length; i++) g.edge(ring[i]!, ring[(i + 1) % ring.length]!, [g.nodes[ring[i]!]!.at, g.nodes[ring[(i + 1) % ring.length]!]!.at], { cls: "street", role: "plaza", depth: 0 });
    reserved.addAll(grow([plaza], 1));
    reservedPolys.push(...grow([plaza], 0.3));
    marketNode = ring[0]!;
  } else marketNode = g.node(market, "junction");
  // The church (or cathedral) site beside the plaza, on a side no approach comes from.
  let temple: { poly: Polygon; type: "church" | "cathedral" } | null = null;
  if (p.temple !== false && plaza !== null) {
    const cath = P >= CATHEDRAL_POPULATION;
    const [tw, td] = cath ? [40, 80] : [22, 40];
    const o = plaza.outer;
    const sides = rng("temple").shuffle(o.map((_, i) => i));
    // First a side no approach comes from; failing that, any side that fits.
    for (const i of [...sides, ...sides.map((x) => x + o.length)]) {
      const strict = i < o.length;
      if (temple !== null) break;
      const side = i % o.length;
      const a = o[side]!, b = o[(side + 1) % o.length]!;
      const u = norm(sub(b, a));
      const out: Vec = [u[1], -u[0]];
      const mid: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (strict && entries.some((e) => dist(add(mid, out, 30), e) < dist(mid, e) - 25 && angleBetween(sub(e, mid), out) < 0.6)) continue;
      const w = Math.min(tw, dist(a, b) - 4);
      if (w < 14) continue;
      const f0 = add(mid, out, 7);
      let r = [add(f0, u, -w / 2), add(f0, u, w / 2), add(add(f0, u, w / 2), out, td), add(add(f0, u, -w / 2), out, td)].map(qVec);
      if (!isCCW(r)) r = r.reverse();
      const poly: Polygon = { outer: r };
      if (r.some((v) => site.waterDist(v, 15) < 15 || !inFrame(site, v, 20))) continue;
      temple = { poly, type: cath ? "cathedral" : "church" };
      reserved.addAll(grow([poly], 1));
      reservedPolys.push(...grow([poly], 0.3));
      break;
    }
  }
  if (p.temple !== false && plaza !== null && temple === null) return fail("no site beside the plaza for the church");
  // Citadel: on high ground at the core's edge, or inside the walls.
  let citadel: { poly: Polygon; inside: boolean } | null = null;
  if (p.citadel === true) {
    const rc = Math.min(90, Math.max(35, 30 + Math.sqrt(P) * 0.25));
    const inside = p.citadelInside === true;
    const radius = inside ? Math.max(rc + plazaR + 40, coreRadius * 0.45) : coreRadius * 0.95;
    const cr = rng("citadel");
    let best: { c: Vec; h: number } | null = null;
    const theta0 = cr.float(0, 2 * Math.PI);
    for (let k = 0; k < 16; k++) {
      const th = theta0 + (k * Math.PI) / 8;
      const c = add(market, dirOf(th), inside ? radius : env.radius(th) * 0.72);
      if (!inFrame(site, c, rc + 30) || site.waterDist(c, rc + 25) < rc + 25) continue;
      if (temple !== null && dist(c, areaCentroid(temple.poly)) < rc + 60) continue;
      if (entries.some((e) => distPointSegment(c, e, market) < rc + 15)) continue;
      const h = site.height(c);
      if (best === null || h > best.h) best = { c, h };
    }
    if (best === null) return fail("citadel: no dry site");
    const pts: Vec[] = [];
    const k = cr.int(5, 7);
    for (let i = 0; i < k; i++) pts.push(qVec(add(best.c, dirOf(theta0 + (2 * Math.PI * i) / k + cr.float(-0.2, 0.2)), rc * cr.float(0.8, 1.1))));
    const poly: Polygon = { outer: isCCW(pts) ? pts : pts.reverse() };
    citadel = { poly, inside };
    reserved.addAll(grow([poly], 4));
    reservedPolys.push(...grow([poly], 3));
  }
  // Approaches: each to the plaza ring node nearest its entry.
  for (let k = 0; k < entries.length; k++) {
    const e = entries[k]!;
    // Ring corners beside the church site cannot take a road.
    const open = ring.filter((x) => temple === null || !temple.poly.outer.some((v) => dist(v, g.nodes[x]!.at) < 20));
    const pool = open.length > 0 ? open : ring;
    const tgt = pool.length > 0 ? pool.reduce((b, x) => (dist(g.nodes[x]!.at, e) < dist(g.nodes[b]!.at, e) ? x : b)) : marketNode;
    const res = routeApproaches(g, site, [e], { count: 1, population: P, target: tgt, reserved, builtRadius: builtR, rng: rng("approach", k), trunk: roads?.[k]?.class === "highway", capital: p.capital === true, route: k, debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
    if ("fail" in res) {
      // An entry cut off by water is dropped (logged); a town needs at least one approach.
      ctx.log.debug("approach dropped", { layer: ctx.layer.id, entry: k, reason: res.fail });
      if (k === entries.length - 1 && !g.live().some((x) => x.role === "approach")) return res;
      continue;
    }
  }
  // Large towns get extra radial main streets from the plaza toward the growth radius, between the
  // approaches, so that growth (depth ≤ 3) can fill the built area.
  const R = rCore * (1 + SUBURB_ARM_RCORE) + 50;
  // Radial main streets from the plaza into the largest angular gaps between the approaches, so
  // growth (depth ≤ 3) fills the whole envelope (amendment 1: compact cores), only inside it.
  const radials = Math.max(2, Math.min(8, Math.round(P / 3000) + 1));
  if (ring.length > 0) {
    const rr = rng("radials");
    const dirs = entries.map((e) => angleOfV(sub(e, market)));
    for (let k = 0; k < radials; k++) {
      const sorted = [...dirs].map((a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((x, y) => x - y);
      let gapA = 0, gapW = -1;
      for (let i = 0; i < sorted.length; i++) {
        const a0 = sorted[i]!, a1 = i + 1 < sorted.length ? sorted[i + 1]! : sorted[0]! + 2 * Math.PI;
        if (a1 - a0 > gapW) { gapW = a1 - a0; gapA = a0; }
      }
      if (sorted.length === 0) { gapA = 0; gapW = 2 * Math.PI; }
      if (gapW < Math.PI / 3) break;
      const theta = gapA + gapW / 2 + rr.float(-0.25, 0.25) * Math.min(1, gapW / 2);
      dirs.push(theta);
      let tgt: Vec | null = null;
      for (const f of [0.85, 0.7, 0.55]) {
        const c = add(market, dirOf(theta), env.radius(theta) * f);
        if (inFrame(site, c, 40) && site.waterDist(c, 30) >= 30 && !reserved.contains(c)) { tgt = c; break; }
      }
      if (tgt === null) continue;
      const from = ring.reduce((b, x) => (dist(g.nodes[x]!.at, tgt!) < dist(g.nodes[b]!.at, tgt!) ? x : b));
      const path = routeLeg(site, g.nodes[from]!.at, tgt, reserved, null, market, 0);
      if (path === null) continue;
      growThrough(g, from, path, { cls: "street", role: "main", depth: 0, route: entries.length + k }, 15, 30);
    }
  }
  // Every river near the town gets at least one crossing (§2.6: each bank holding part of the town is
  // connected): an extra approach from an entry on the far bank.
  for (const w of site.water.bodies) {
    if (w.type !== "river" || w.centreline === undefined) continue;
    const town = townNodes(g, marketNode);
    if (g.live().some((x) => x.crossing?.over === w.id && town.has(x.a) && town.has(x.b))) continue;
    if (closestOnPolyline(market, w.centreline as Vec[]).d > Math.max(R, site.side / 3)) continue;
    const far = chooseEntries(site, 6, rng("far", w.id)).filter((e) => sideOf(w, e) !== sideOf(w, market));
    for (const e of far) {
      const tgt = ring.length > 0 ? ring.reduce((b, x) => (dist(g.nodes[x]!.at, e) < dist(g.nodes[b]!.at, e) ? x : b)) : marketNode;
      const res = routeApproaches(g, site, [e], { count: 1, population: P, target: tgt, reserved, builtRadius: builtR, rng: rng("far approach", w.id), capital: p.capital === true, route: entries.length + 20, debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
      if ("fail" in res) continue;
      break;
    }
  }
  classifyByRadius(g, market, rCore);
  // Given roads keep their class and name (§6.3): road → street throughout; track → lane inside the
  // envelope, path outside; highway → highway outside, street inside (the default).
  if (roads !== null) for (const e of g.live()) {
    if (e.route === undefined || e.route >= roads.length || (e.role !== "approach" && e.role !== "main" && e.role !== "crossing")) continue;
    const r = roads[e.route]!;
    if (r.name !== undefined) e.name = r.name;
    if (r.class === "road") e.cls = "street";
    else if (r.class === "track") e.cls = env.rho(e.path[Math.floor(e.path.length / 2)]!) <= 1 ? "lane" : "path";
    e.width = CLASS_WIDTH[e.cls];
  }
  phase(ctx, "main streets", { edges: g.live().length, crossings: g.live().filter((x) => x.crossing !== undefined).map((x) => x.crossing!.over + ":" + x.crossing!.type) });
  checkAbort(ctx.signal);
  // Growth in rings.
  const water = new Obstacles();
  water.addAll(site.water.pieces.map((w) => w.poly));
  for (const r of reserved.polys) water.add(r);
  const N = (size.residential + size.nonResidential) * (1 - SUBURB_SHARE);
  const meanW = 0.6 * (LOT_DIMS.core.width[0] + LOT_DIMS.core.width[1]) / 2 + 0.4 * (LOT_DIMS.suburb.width[0] + LOT_DIMS.suburb.width[1]) / 2;
  growStreets(g, site, water, {
    centre: market, radius: rCore * 0.6, maxRadius: rCore, metric: (q2) => env.rho(q2) * rCore, spacing: [50, 100], length: [80, 200], jitter: (15 * Math.PI) / 180, snap: 15, maxDepth: 3,
    classFor: (d) => (d <= 1 ? "street" : d === 2 ? "lane" : "path"), maxSlope: 0.12,
    frontageTarget: (1.4 * N * meanW) / (0.30 - 0.02 * Math.min(attempt, 5)), clearance: 7,
    rng: rng("growth"), ...(ctx.signal !== undefined ? { signal: ctx.signal } : {}),
  });
  phase(ctx, "growth", { edges: g.live().length, frontage: Math.round(frontageInside(g, (q2) => env.rho(q2) <= 1)), rCore: Math.round(rCore) });
  checkAbort(ctx.signal);
  return finishTown(ctx, site, g, {
    size, population: P, market, marketNode, plaza, temple, citadel, coreRadius, growthRadius: R, envelope: env,
    walled: p.walls === "wall" || (p.walls === "auto" && P >= WALLS_AUTO_POPULATION),
    shanty: p.shanty === true, port: p.port === true, capital: p.capital === true, mint: p.mint === true, reserved, reservedPolys, rng, clearance: 7, culture: requireCulture(p.culture),
  });
}

/**
 * A radial main street, carried on through the streets it meets: grow() ends a path at its first hit
 * with the network (a junction), and the rest of the path is grown on from there, so a radial that
 * crosses an approach still reaches into its gap (Step 23n). Returns the first edge, or null.
 */
function growThrough(g: StreetGraph, from: number, path: readonly Vec[], props: Parameters<StreetGraph["grow"]>[2], snap: number, minLen: number): number | null {
  let first: number | null = null;
  let cur = from;
  let rest: readonly Vec[] = path;
  for (let hop = 0; hop < RADIAL_HOPS; hop++) {
    const eid = g.grow(cur, rest, props, snap, minLen);
    if (eid === null) {
      // Refused at the start: the path runs along or across a street just past the plaza (two routes
      // on the same grid cells). It starts where it leaves that street instead, as a junction on it.
      if (first !== null || hop > 0) break;
      const cum = arcLengths(rest);
      const total = cum[cum.length - 1]!;
      let host: { e: number; s: number; at: number } | null = null;
      let s = 2;
      for (; s < Math.min(total / 3, 200); s += 2) {
        const h = g.nearestEdge(pointAt(rest, s, cum).pt, 1.5, (x) => x.crossing === undefined);
        if (h === null) break;
        host = { e: h.e.id, s: h.s, at: s };
      }
      if (host === null || s >= Math.min(total / 3, 200)) break;
      cur = g.split(host.e, host.s, "junction");
      rest = [g.nodes[cur]!.at, ...slice(rest, host.at, total, cum).slice(1)];
      continue;
    }
    first ??= eid;
    const e = g.edges[eid]!;
    const total = arcLengths(rest).at(-1)!;
    const at = closestOnPolyline(g.nodes[e.b]!.at, rest);
    if (total - at.s < minLen + snap || at.d > 1) break;
    cur = e.b;
    rest = [g.nodes[cur]!.at, ...slice(rest, at.s, total).slice(1)];
  }
  return first;
}

const inFrame = (site: Site, v: Vec, m: number): boolean => v[0] > site.frame.minX + m && v[0] < site.frame.maxX - m && v[1] > site.frame.minY + m && v[1] < site.frame.maxY - m;
function angleBetween(a: Vec, b: Vec): number {
  const na = norm(a), nb = norm(b);
  return acos(Math.max(-1, Math.min(1, na[0] * nb[0] + na[1] * nb[1])));
}
void pointInPolygon;

/** Nodes connected to `n` over live edges. */
function townNodes(g: StreetGraph, n: number): Set<number> {
  const adj = new Map<number, number[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.b);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.a);
  }
  const seen = new Set([n]);
  const stack = [n];
  while (stack.length > 0) for (const v of adj.get(stack.pop()!) ?? []) if (!seen.has(v)) { seen.add(v); stack.push(v); }
  return seen;
}
