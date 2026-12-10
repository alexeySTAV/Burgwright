// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:parish2001; ref:watabou-posts
//
// Strategy "organic.streets" (M2 FR-50, §6.5.1): a streets-first medieval town. The market sits where
// the approach roads converge (dry, gentle, near a quayable bank for ports); the approaches become the
// main streets meeting at a plaza ringed by streets; side streets grow outward in rings; then walls,
// gates, citadel, quays, crossings, blocks and lots, pruning to the size target, landmarks, districts.
import type { Json, LayerContext, LayerOutput, LayerStrategy, Rng } from "@burgwright/core";
import { areaCentroid, dist, distPointSegment, isCCW, pointInPolygon, polygonArea, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { grow } from "../geom2/buffer.ts";
import { add, angleOf as angleOfV, closestOnPolyline, dirOf, norm, perp, sub } from "../geom2/util.ts";
import { sideOf } from "../shared/crossings.ts";
import { FeatureRefused, attempts, checkAbort, fail, phase, runStrategy } from "../robust.ts";
import type { AttemptFailure } from "../robust.ts";
import { chooseEntries, classifyByRadius, defaultApproaches, routeApproaches } from "../shared/approach.ts";
import { StreetGraph } from "../shared/graph.ts";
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
import { ribbons, shantyPaths } from "../shared/landfirst/plots.ts";
import type { Plot } from "../shared/landfirst/plots.ts";
import { inPolys, routePolylines, wireLots, wireStreets } from "../shared/landfirst/wire.ts";
import { QUAY_OFFSET_M, quayLines } from "../shared/quays.ts";
import { tightWallRing } from "../shared/walls.ts";
import { OUTLINE_CLOSE_M } from "../shared/outline.ts";
import { LF_WIDTH, MAINS_CITY_POPULATION, RIBBON_ARM_RCORE, SHANTY_PATH_W_M, SHANTY_ROAD_ROW_SHARE } from "../tuning.ts";
import { frameSide, sizePlan } from "../size/model.ts";
import { CASTLE_AREA_LARGE, CASTLE_AREA_SMALL, CASTLE_SMALL_P, esplanadeWidth, STRIP_MIN_M, CASTLE_CENTRAL_RCORE, CASTLE_CENTRAL_SHARE, CASTLE_PLAZA_MAX_M, CASTLE_PLAZA_MIN_M, CATHEDRAL_POPULATION, LOT_DIMS, ORGANIC_MAX_POPULATION, SUBURB_ARM_RCORE, WALLS_AUTO_POPULATION } from "../tuning.ts";

export interface TownParams {
  population: number;
  walls?: "none" | "wall" | "auto";
  citadel?: boolean;
  citadelInside?: boolean;
  castleSite?: "auto" | "edge" | "central";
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
  castleSite: { type: "enum", values: ["auto", "edge", "central"], optional: true, doc: "Where the citadel stands: edge, central (castle-town, the market at its gate) or auto (a draw; default auto)." },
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
  let ring = [add(add(c, u, -j(hl)), v, -j(hw)), add(add(c, u, j(hl)), v, -j(hw)), add(add(c, u, j(hl)), v, j(hw)), add(add(c, u, -j(hl)), v, j(hw))];
  // Step 32a: the jitter shrinks the area; scale about the centre so the polygon has the requested area (Amendment 27: ±10% of the law).
  const k = Math.sqrt(area / Math.abs(polygonArea({ outer: ring })));
  ring = ring.map((q) => qVec([c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]));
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

const mid = (a: Vec, b: Vec): Vec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The castle footprint: a 5–7 sided ring about c (CCW, quantized). */
/** Castle area (m²) from P (FR-34, Amendment 27): rising with P across 0.5–2 ha (P < 5 000) or 1.5–6 ha. */
export function castleArea(P: number): number {
  const [lo, hi] = P < CASTLE_SMALL_P ? CASTLE_AREA_SMALL : CASTLE_AREA_LARGE;
  const t = P < CASTLE_SMALL_P ? Math.max(0, Math.min(1, P / CASTLE_SMALL_P)) : Math.max(0, Math.min(1, (P - CASTLE_SMALL_P) / 35_000));
  return lo + (hi - lo) * t;
}
/** The radius the search distances use for an area (the polygon is scaled to the area exactly; a star of 5–7 points fills about 0.75 of its circle). */
const castleRadius = (area: number): number => Math.sqrt(area / (0.75 * Math.PI));

function castlePoly(c: Vec, rc: number, theta0: number, cr: Rng, area: number): Polygon {
  let pts: Vec[] = [];
  const k = cr.int(5, 7);
  for (let i = 0; i < k; i++) pts.push(qVec(add(c, dirOf(theta0 + (2 * Math.PI * i) / k + cr.float(-0.2, 0.2)), rc * cr.float(0.8, 1.1))));
  const a0 = Math.abs(polygonArea({ outer: pts })), c0 = areaCentroid({ outer: pts }), sc = Math.sqrt(area / a0);
  pts = pts.map((q) => qVec([c[0] + (q[0] - c0[0]) * sc, c[1] + (q[1] - c0[1]) * sc]));
  return { outer: isCCW(pts) ? pts : pts.reverse() };
}

/** Least distance between two polygon rings; 0 when they overlap. */
function ringGap(a: readonly Vec[], b: readonly Vec[]): number {
  if (a.some((p) => pointInPolygon(p, { outer: b as Vec[] })) || b.some((p) => pointInPolygon(p, { outer: a as Vec[] }))) return 0;
  let d = Infinity;
  for (const [u, v] of [[a, b], [b, a]] as const) for (const p of u) for (let i = 0; i < v.length; i++) d = Math.min(d, distPointSegment(p, v[i]!, v[(i + 1) % v.length]!));
  return d;
}

/**
 * Central castle (FR-34 `central`, §6.5.1 step 2): the citadel is reserved first on the highest dry ground within
 * CASTLE_CENTRAL_RCORE × R_core of the approach-route minimum `m0`; the plaza stands within CASTLE_PLAZA_MAX_M of it,
 * on the side facing most approaches. Null when no candidate admits a valid plaza.
 */
function centralCastle(site: Site, m0: Vec, entries: readonly Vec[], port: boolean, plazaArea: number, plazaR: number, rc: number, area: number, rCore0: number, rng: (...path: (string | number)[]) => Rng): { citadel: Polygon; plaza: Polygon; market: Vec } | null {
  const reach = CASTLE_CENTRAL_RCORE * rCore0;
  const step = 20;
  const cands: { c: Vec; h: number }[] = [];
  for (let dy = -reach; dy <= reach; dy += step) for (let dx = -reach; dx <= reach; dx += step) {
    const c: Vec = [m0[0] + dx, m0[1] + dy];
    if (dist(c, m0) > reach || !inFrame(site, c, rc + 30) || site.waterDist(c, rc + 25) < rc + 25) continue;
    cands.push({ c, h: site.height(c) });
  }
  cands.sort((x, y) => y.h - x.h || x.c[0] - y.c[0] || x.c[1] - y.c[1]);
  const rPl = Math.sqrt(plazaArea / Math.PI);
  const clear = plazaR + 20;
  for (let i = 0; i < Math.min(12, cands.length); i++) {
    const c = cands[i]!.c;
    const cr = rng("citadel", i);
    const theta0 = cr.float(0, 2 * Math.PI);
    const poly = castlePoly(c, rc, theta0, cr, area);
    // Directions from the castle, most approach routes first.
    const dirs: { th: number; n: number }[] = [];
    for (let k = 0; k < 16; k++) {
      const th = (k * Math.PI) / 8;
      let n = 0;
      for (const e of entries) {
        let da = Math.abs(angleOfV(sub(e, c)) - th) % (2 * Math.PI);
        if (da > Math.PI) da = 2 * Math.PI - da;
        if (da < Math.PI / 3) n++;
      }
      dirs.push({ th, n });
    }
    dirs.sort((x, y) => y.n - x.n || x.th - y.th);
    for (const { th } of dirs) for (let j = 0; j < 6; j++) {
      const pc = qVec(add(c, dirOf(th), rc + rPl + CASTLE_PLAZA_MIN_M + 30 * j));
      if (!inFrame(site, pc, rPl + 20) || site.slope(pc) >= 0.05) continue;
      const wd = site.waterDist(pc, 400);
      if (wd < Math.max(30, clear) || (port && wd > 150 + clear)) continue;
      const plaza = plazaPolygon(pc, plazaArea, rng("plaza", i, j));
      const gap = ringGap(plaza.outer, poly.outer);
      if (gap < CASTLE_PLAZA_MIN_M || gap > CASTLE_PLAZA_MAX_M) continue;
      if (plaza.outer.some((q) => site.water.at(q, false) !== null)) continue;
      return { citadel: poly, plaza, market: pc };
    }
  }
  return null;
}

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
  // Step 7 [Amendment 27]: the plaza is clamp(0.9·P, 1 500, 12 000) m².
  const plazaArea = Math.min(12000, Math.max(1500, 0.9 * P));
  const plazaR = Math.sqrt(plazaArea / Math.PI) * 1.3;
  const market0 = chooseMarket(site, entries, p.port === true, plazaR + 20, rng("market"), builtR);
  if (market0 === null) return fail("no market site (dry, gentle, ≥ 30 m from water" + (p.port === true ? ", ≤ 150 m from a bank)" : ")"));
  if (p.port === true && site.water.pieces.length === 0) return fail("port: no water");
  const rCore0 = Math.sqrt(lfCoreArea(size) / Math.PI);
  const er = rng("envelope");
  // Castle site (FR-34, Amendment 19): `auto` draws central with probability CASTLE_CENTRAL_SHARE from [seed, layer, "castle"].
  const rcCastle = castleRadius(castleArea(P));
  const espM = esplanadeWidth(ctx.below.seed, ctx.layer.seed ?? ctx.layer.id);
  const siteParam = p.castleSite ?? "auto";
  let wantCentral = p.citadel === true && (siteParam === "central" || (siteParam === "auto" && ctx.rng("castle").float(0, 1) < CASTLE_CENTRAL_SHARE));
  let market = market0;
  let plaza: Polygon | null = null;
  let citadel: { poly: Polygon; inside: boolean; central?: boolean } | null = null;
  if (wantCentral) {
    const cs = centralCastle(site, market0, entries, p.port === true, plazaArea, plazaR, rcCastle, castleArea(P), rCore0, rng);
    if (cs === null) {
      ctx.log.info("castle: no valid plaza site at the castle gate, falling back to the edge site", { layer: ctx.layer.id });
      wantCentral = false;
    } else {
      citadel = { poly: cs.citadel, inside: true, central: true };
      plaza = cs.plaza;
      market = cs.market;
    }
  }
  const envC = wantCentral && citadel !== null ? mid(market, areaCentroid(citadel.poly)) : market;
  const env = makeEnvelope(envC, rCore0, angleOfV(sub(entries[0]!, market)), er.float(1, 1.4), er);
  plaza ??= plazaPolygon(market, plazaArea, rng("plaza"));
  if (p.citadel === true && citadel === null) {
    const rc = rcCastle;
    const inside = p.citadelInside === true;
    const radius = inside ? Math.max(rc * 1.1 + plazaR + espM + STRIP_MIN_M + LF_WIDTH.lane + 5, rCore0 * 0.45) : rCore0 * 0.95;
    const cr = rng("citadel");
    let best: { c: Vec; h: number } | null = null;
    const theta0 = cr.float(0, 2 * Math.PI);
    // The edge distance grows by 40 m steps when the plaza clearance leaves no dry site at 0.4–1.0 R_core (small P, large castle).
    for (const extra of inside ? [0] : [0, 40, 80, 160]) {
      for (let k = 0; k < 16; k++) {
        const th = theta0 + (k * Math.PI) / 8;
        const c = add(market, dirOf(th), inside ? radius : Math.max(0.4 * rCore0, Math.min(1.0 * rCore0, env.radius(th) - rc * 0.9) + extra));
        if (!inFrame(site, c, rc + 30) || site.waterDist(c, rc + 25) < rc + 25) continue;
        if (dist(c, market) < rc * 1.1 + plazaR + espM + STRIP_MIN_M + LF_WIDTH.lane + 5) continue;
        if (entries.some((e) => distPointSegment(c, e, market) < rc + 15)) continue;
        const h = site.height(c);
        if (best === null || h > best.h) best = { c, h };
      }
      if (best !== null) break;
    }
    if (best === null) return fail("citadel: no dry site");
    citadel = { poly: castlePoly(best.c, rc, theta0, cr, castleArea(P)), inside };
  }
  const g = new StreetGraph();
  const mk = g.node(market, "junction");
  const reserved = new Obstacles();
  if (citadel !== null) reserved.addAll(grow([citadel.poly], espM));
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
  const lf = landFirst({ site, plaza, market, citadel: citadel?.poly ?? null, approaches: routes.map((r) => r.pl), population: P, shanty: p.shanty === true, seed: ctx.below.seed, layer: layerKey, esplanadeM: espM, quays, quayW: 2 * QUAY_OFFSET_M, culture: requireCulture(p.culture), port: p.port === true, mint: p.mint === true, year: ctx.layer.era?.to ?? 1800 });
  const rCore = Math.sqrt(lf.aCore / Math.PI);
  phase(ctx, "land-first", { target: lf.target, inside: Math.round(lf.inside), ribbon: Math.round(lf.ribbon), passes: lf.passes.length, aCore: Math.round(lf.aCore), blocks: lf.reserves.blocks.length, plots: lf.plots.length });
  checkAbort(ctx.signal);
  const roadW = LF_WIDTH.main[P >= MAINS_CITY_POPULATION ? 1 : 0];
  const w = wireStreets(g, site, lf, routes, mk, { population: P, capital: p.capital === true, roadW });
  phase(ctx, "land-first streets", { ...w.stats });
  // Shantytown: ribbons of shanty plots beyond the suburb arms (§6.5.1 step 10, FR-37).
  let shanty: Plot[] = [];
  let shantyPathLines: Vec[][] = [];
  if (p.shanty === true && size.shanty > 0) {
    const shIn = { site, fp: lf.fp, routes: routes.map((r) => r.pl), rCore, roadW, seed: ctx.below.seed, layer: layerKey, key: "shanty",
      startM: RIBBON_ARM_RCORE * rCore + 10, armM: 3 * rCore, w: LOT_DIMS.shanty.width, d: LOT_DIMS.shanty.depth, avoid: lf.plots.filter((x) => x.ribbon).map((x) => x.polygon) };
    // A road row, then footways behind it with a second row of informal plots (FR-37); the road row alone if that falls short.
    const row = ribbons({ ...shIn, target: Math.ceil(SHANTY_ROAD_ROW_SHARE * size.shanty) });
    const sp = shantyPaths({ site, fp: lf.fp, routes: shIn.routes, roadW, row, cap: size.shanty - row.length, w: shIn.w, d: shIn.d, seed: ctx.below.seed, layer: layerKey, avoid: shIn.avoid });
    if (row.length + sp.plots.length >= Math.ceil(0.9 * size.shanty)) {
      shanty = [...row, ...sp.plots];
      shantyPathLines = sp.paths;
    } else shanty = ribbons({ ...shIn, target: size.shanty });
    if (shanty.length < Math.ceil(0.9 * size.shanty)) return fail(`only ${shanty.length} of ${size.shanty} shantytown lots fit`);
  }
  // The principal church is the cathedral's churchyard, else the churchyard nearest the market (the temple landmark).
  const yards = lf.plots.filter((x) => x.kind === "churchyard").sort((a, b) => Number(b.church === "cathedral") - Number(a.church === "cathedral") || dist(areaCentroid(a.polygon), market) - dist(areaCentroid(b.polygon), market));
  const principal = p.temple !== false ? yards[0] ?? null : null;
  const temple = principal !== null ? { poly: principal.polygon, type: (principal.church === "cathedral" || P >= CATHEDRAL_POPULATION ? "cathedral" : "church") as "church" | "cathedral" } : null;
  for (const pl of shantyPathLines) g.insertSplitting(pl, { cls: "path", role: "track", depth: 3, width: SHANTY_PATH_W_M });
  const wired = wireLots(g, lf, shanty);
  if (principal !== null) wired.lots = wired.lots.filter((l) => l.poly !== principal.polygon);
  const walled = p.walls === "wall" || (p.walls === "auto" && P >= WALLS_AUTO_POPULATION);
  const wallRing = walled ? tightWallRing([...lf.fp.polygon, ...(citadel !== null && !citadel.inside ? [citadel.poly] : [])], market, 15, OUTLINE_CLOSE_M, rng("wall")) : undefined;
  const ring: Polygon | null = wallRing !== undefined && wallRing.length >= 3 ? { outer: wallRing } : null;
  const inCore = (q: Vec): boolean => (ring !== null ? pointInPolygon(q, ring) : inPolys(lf.fp.polygon, q));
  const gateSites = lf.ms.mains.filter((m) => m.kind === "approach").map((m) => m.path[0]!);
  const reservedPolys = [...grow([plaza], 0.3), ...(temple !== null ? grow([temple.poly], 0.3) : []), ...(citadel !== null ? grow([citadel.poly], 3) : [])];
  const fieldEnds = lf.ms.mains.filter((m) => m.kind === "field" && m.path.length >= 2).map((m) => {
    const a = m.path[0]!, b = m.path[1]!, l = Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) || 1;
    return { p: a, d: [(a[0] - b[0]) / l, (a[1] - b[1]) / l] as Vec, cut: m.track === null || m.track === undefined };
  });
  const lfo = { wired, inCore, gateSites, fieldEnds, sites: lf.sites, field: lf.field, fieldCtx: lf.fieldCtx };
  const out = finishTown(ctx, site, g, {
    // The plaza block is inset 0.15 m: market-row lots are rounded to the 0.1 m grid along its edge (INV-L2).
    size, population: P, market, marketNode: w.marketNode, plaza: { outer: offsetConvex(plaza.outer, -0.15).map(qVec) }, temple, citadel, coreRadius: rCore, growthRadius: rCore * (1 + SUBURB_ARM_RCORE) + 50, envelope: env,
    walled, shanty: p.shanty === true, port: p.port === true, capital: p.capital === true, mint: p.mint === true, reserved, reservedPolys, rng, clearance: 7, culture: requireCulture(p.culture),
    ...(wallRing !== undefined ? { wallRing } : {}), inTown: inCore, lf: lfo,
  });
  lf.fieldCtx = lfo.fieldCtx;
  lf.field = lfo.field; // the field in force after the walls and gates (Step 30b3)
  return out;
}

const inFrame = (site: Site, v: Vec, m: number): boolean => v[0] > site.frame.minX + m && v[0] < site.frame.maxX - m && v[1] > site.frame.minY + m && v[1] < site.frame.maxY - m;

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
