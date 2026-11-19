// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — TownGeneratorOS@7fbc87a Source/com/watabou/towngenerator/building/Model.hx (patches on a spiral, Voronoi wards, wall around the city patches, streets from gates to the plaza, ward interiors cut recursively); ref:bowyer-watson; ref:lloyd
//
// Strategy "organic.wards" (M2 FR-51, §6.5.2): a Watabou-style ward town. Seed points on a
// golden-angle spiral become Voronoi patches (3 Lloyd passes on the inner ones), clipped by water;
// the inner patches covering the built area are the city. Their Voronoi edges are the street
// network (main streets: shortest patch-edge paths from the outer roads to the plaza); each ward is
// cut recursively along its long axis into blocks by lanes; then the shared machinery (blocks, lots,
// walls, landmarks, districts) finishes the town. The wall is the outline of the city patches.
import type { Json, LayerContext, LayerOutput, LayerStrategy, Rng } from "@burgwright/core";
import { areaCentroid, dist, isCCW, pointInPolygon, polygonArea, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { atan2, cos, sin } from "@burgwright/core/math";
import { difference, intersection, union } from "../geom2/boolean.ts";
import { grow } from "../geom2/buffer.ts";
import { delaunay, lloyd } from "../geom2/delaunay.ts";
import { rdp } from "../geom2/simplify.ts";
import { add, dirOf, dot, norm, obb, perp, rot, segIntersect, sub } from "../geom2/util.ts";
import { FeatureRefused, attempts, checkAbort, fail, phase, runStrategy } from "../robust.ts";
import type { AttemptFailure } from "../robust.ts";
import { chooseEntries, classifyByRadius, defaultApproaches, routeApproaches } from "../shared/approach.ts";
import type { Envelope } from "../shared/envelope.ts";
import { StreetGraph } from "../shared/graph.ts";
import { Obstacles } from "../shared/obstacles.ts";
import { nodeDistances } from "../shared/prune.ts";
import { applyRoads, givenEntries, parseRoads } from "../shared/roads.ts";
import { makeSite } from "../shared/site.ts";
import type { Site } from "../shared/site.ts";
import { requireCulture } from "../culture/index.ts";
import { finishTown } from "../shared/town.ts";
import { addSpines } from "../shared/spines.ts";
import { removeIsland } from "../shared/walls.ts";
import { frameSide, sizePlan } from "../size/model.ts";
import { CATHEDRAL_POPULATION, bridgeCap, SUBURB_ARM_RCORE, WALLS_AUTO_POPULATION } from "../tuning.ts";
import { TOWN_PARAMS, chooseMarket } from "./organic-streets.ts";
import type { TownParams } from "./organic-streets.ts";

/** Target area of one ward (m²) and of the blocks it is cut into. [VERIFY] */
export const WARD_AREA_M2 = 12_000;
export const WARD_BLOCK_AREA_M2 = 4_500;

export const organicWards: LayerStrategy = {
  id: "organic.wards",
  version: 1,
  kind: "organic",
  params: TOWN_PARAMS as unknown as LayerStrategy["params"],
  generate(ctx) {
    return runStrategy(ctx, "organic.wards", (run) => {
      const p = ctx.layer.params as unknown as TownParams;
      if (p.farms === true) ctx.log.info("farms requested but fields are not generated (deferred)", { layer: ctx.layer.id, tag: "farms=requested" });
      requireCulture(p.culture);
      const site = makeSite(ctx);
      const size = sizePlan(p.population, "town", { shanty: p.shanty === true });
      if (frameSide(size.builtDiameterM) > site.side * 1.25) throw new FeatureRefused("town", `population ${p.population} does not fit a ${site.side} m frame; use planSettlement to size the frame`);
      const out = attempts("ward layout", (a) => buildWards(ctx, site, p, a), ctx.log, ctx.signal);
      run.info["lots_target"] = size.target;
      run.info["lots_actual"] = (out.entities.lots ?? []).filter((l) => l.use === "residential").length;
      return out;
    });
  },
};

interface Cell { i: number; poly: Polygon; centroid: Vec; city: boolean }

/** An envelope whose boundary is a polygon (the city outline) seen from its centre. */
export function polygonEnvelope(centre: Vec, ring: readonly Vec[]): Envelope {
  const radius = (theta: number): number => {
    const d = dirOf(theta);
    const far = add(centre, d, 1e6);
    let best = 0;
    for (let i = 0; i < ring.length; i++) {
      const h = segIntersect(centre, far, ring[i]!, ring[(i + 1) % ring.length]!);
      if (h !== null) best = Math.max(best, h.t * 1e6);
    }
    return Math.max(best, 20);
  };
  const area = polygonArea({ outer: [...ring] });
  const rCore = Math.sqrt(area / Math.PI);
  const theta = (p: Vec): number => atan2(p[1] - centre[1], p[0] - centre[0]);
  return {
    centre, rCore, radius,
    rho: (p) => dist(p, centre) / radius(theta(p)),
    beyond: (p) => dist(p, centre) - radius(theta(p)),
  };
}

function buildWards(ctx: LayerContext, site: Site, p: TownParams, attempt: number): LayerOutput | AttemptFailure {
  const rng = (...path: (string | number)[]): Rng => ctx.rng("wards", attempt, ...path);
  const P = p.population;
  const size = sizePlan(P, "town", { shanty: p.shanty === true });
  const builtR = size.builtDiameterM / 2;
  const rivers = site.water.bodies.filter((w) => w.type === "river").length;
  const pr = parseRoads(p.roads as Json | undefined);
  if (!pr.ok) throw new FeatureRefused("roads", "invalid-params: " + pr.errors.map((e) => `${e.path}: ${e.message}`).join("; "));
  let entries: Vec[];
  if (pr.roads !== null) {
    const ge = givenEntries(site, pr.roads, rng("given entries"));
    if (!ge.ok) throw new FeatureRefused(`road ${ge.road}`, "its frame edge has no land within 15% of the side");
    entries = ge.entries;
  } else entries = chooseEntries(site, p.approaches ?? defaultApproaches(rivers), rng("entries"));
  if (entries.length === 0) return fail("no frame edge can take a road");
  const market = chooseMarket(site, entries, p.port === true, 60, rng("market"), builtR);
  if (market === null) return fail("no market site");
  // 1. Patches on a golden-angle spiral, spacing growing outward; Voronoi; Lloyd on the inner cells.
  const target = size.builtAreaM2 * (1.15 + 0.15 * attempt);
  const nCity = Math.max(7, Math.round(target / WARD_AREA_M2));
  const nAll = Math.round(nCity * 2.2) + 8;
  const sr = rng("spiral");
  const a0 = sr.float(0, 2 * Math.PI);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const step = Math.sqrt(WARD_AREA_M2 / Math.PI);
  const seeds: Vec[] = [market];
  for (let i = 1; i < nAll; i++) {
    const r = step * Math.sqrt(i) * (1 + 0.6 * Math.max(0, i - nCity) / nCity) * sr.float(0.92, 1.08);
    seeds.push(add(market, dirOf(a0 + i * golden + sr.float(-0.15, 0.15)), r));
  }
  const reach = step * Math.sqrt(nAll) * 1.9;
  const f = site.frame;
  const bounds = { minX: Math.max(f.minX + 2, market[0] - reach), minY: Math.max(f.minY + 2, market[1] - reach), maxX: Math.min(f.maxX - 2, market[0] + reach), maxY: Math.min(f.maxY - 2, market[1] + reach) };
  const inBounds = seeds.filter((s, i) => i === 0 || (s[0] > bounds.minX && s[0] < bounds.maxX && s[1] > bounds.minY && s[1] < bounds.maxY));
  const relaxed = lloyd(inBounds, bounds, 3, (i) => i > 0 && i < nCity * 1.3);
  relaxed[0] = market;
  const tri = delaunay(relaxed);
  checkAbort(ctx.signal);
  // Voronoi vertices (circumcentres) shared by neighbouring cells; dual edges by Delaunay edge.
  const cc = tri.triangles.map(([a, b, c]) => qVec(circumcentre(relaxed[a]!, relaxed[b]!, relaxed[c]!)));
  const edgeTris = new Map<string, number[]>();
  tri.triangles.forEach(([a, b, c], t) => {
    for (const [u, v] of [[a, b], [b, c], [c, a]] as [number, number][]) {
      const k = u < v ? `${u},${v}` : `${v},${u}`;
      (edgeTris.get(k) ?? edgeTris.set(k, []).get(k)!).push(t);
    }
  });
  // Cell polygons: the circumcentres around each site, by angle (bounded cells only).
  const around = relaxed.map(() => [] as number[]);
  tri.triangles.forEach(([a, b, c], t) => { around[a]!.push(t); around[b]!.push(t); around[c]!.push(t); });
  const waterCut = site.waterCut();
  const cells: Cell[] = [];
  relaxed.forEach((s, i) => {
    const ts = around[i]!;
    // Bounded: every Delaunay edge at i has two triangles.
    const nbs = new Set<number>();
    for (const t of ts) for (const v of tri.triangles[t]!) if (v !== i) nbs.add(v);
    if ([...nbs].some((j) => (edgeTris.get(i < j ? `${i},${j}` : `${j},${i}`)?.length ?? 0) < 2)) return;
    const ring = ts.map((t) => cc[t]!).sort((x, y) => atan2(x[1] - s[1], x[0] - s[0]) - atan2(y[1] - s[1], y[0] - s[0]));
    const poly: Polygon = { outer: isCCW(ring) ? ring : ring.reverse() };
    if (!ring.every((v) => v[0] > f.minX + 2 && v[0] < f.maxX - 2 && v[1] > f.minY + 2 && v[1] < f.maxY - 2)) return;
    const a = polygonArea(poly);
    if (!(a > 50)) return;
    const dry = waterCut.length > 0 ? difference(poly, waterCut) : [poly];
    const dryA = dry.reduce((sum, q) => sum + polygonArea(q), 0);
    if (dryA < 0.3 * a) return; // at least 70% water: dropped
    cells.push({ i, poly, centroid: areaCentroid(poly), city: false });
  });
  // 2. City patches: nearest cells (spiral order) until their area reaches the target.
  const byDist = [...cells].sort((x, y) => dist(x.centroid, market) - dist(y.centroid, market) || x.i - y.i);
  let acc = 0;
  for (const c of byDist) {
    if (acc >= target) break;
    c.city = true;
    acc += polygonArea(c.poly);
  }
  const cityCells = cells.filter((c) => c.city);
  const plazaCell = cells.find((c) => c.i === 0 && c.city);
  if (plazaCell === undefined || cityCells.length < 4) return fail("no central ward for the plaza");
  phase(ctx, "patches", { cells: cells.length, city: cityCells.length });
  // 3. Streets: dual edges of city cells, clipped away from water.
  const g = new StreetGraph();
  const cellOf = new Map(cells.map((c) => [c.i, c]));
  const nodeOf = new Map<number, number>();
  const nodeFor = (t: number): number => {
    let n = nodeOf.get(t);
    if (n === undefined) { n = g.node(cc[t]!, "junction"); nodeOf.set(t, n); }
    return n;
  };
  const outline: [Vec, Vec][] = [];
  const crossers: { t: [number, number]; river: string }[] = [];
  for (const [k, ts] of [...edgeTris.entries()].sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
    if (ts.length !== 2) continue;
    const [u, v] = k.split(",").map(Number) as [number, number];
    const cu = cellOf.get(u), cv = cellOf.get(v);
    const inU = cu?.city === true, inV = cv?.city === true;
    if (!inU && !inV) continue;
    const a = cc[ts[0]!]!, b = cc[ts[1]!]!;
    if (dist(a, b) < 2) continue;
    if (inU !== inV) outline.push([a, b]);
    const wet = site.water.crossedBy([a, b]);
    if (wet.length === 1 && wet[0]!.type === "river") crossers.push({ t: [ts[0]!, ts[1]!], river: wet[0]!.id });
    if (wet.length > 0 || site.waterDist(a, 6) < 6 || site.waterDist(b, 6) < 6) continue;
    g.edge(nodeFor(ts[0]!), nodeFor(ts[1]!), [a, b], { cls: "lane", role: "growth", depth: 1 });
  }
  // The plaza: the central cell inset 3.5 m (its edges are the streets round it).
  const plazaInset = insetConvex(plazaCell.poly, 3.5);
  if (plazaInset === null) return fail("the central ward is too small for a plaza");
  // The plaza keeps to dry land: a central cell the river cuts through loses its wet part (INV-05).
  const plazaDry = waterCut.length > 0 ? difference(plazaInset, waterCut).sort((x, y) => polygonArea(y) - polygonArea(x))[0] : plazaInset;
  if (plazaDry === undefined) return fail("the central ward is under water");
  const plaza: Polygon = plazaDry;
  // A node on the plaza ring that has streets (the first corner may not be a graph node, which left the market node bare).
  const ringNode = plazaCell.poly.outer.map((v) => g.nodesNear(v, 0.5).find((n) => g.edgesAt(n).length > 0)).find((n) => n !== undefined);
  const marketNode = ringNode ?? g.node(plazaCell.poly.outer[0]!, "junction");
  // The streets round the plaza are full streets (the plaza lot fronts them).
  for (const e of g.live()) if (e.path.every((v) => plazaCell.poly.outer.some((w) => dist(v, w) < 0.5))) { e.cls = "street"; e.width = 6; e.role = "plaza"; }
  // Church: a site in the neighbour cell beside the plaza; citadel: an outer city cell on high ground.
  const reserved = new Obstacles();
  const reservedPolys: Polygon[] = [...grow([plaza], 0.3)];
  reserved.addAll(grow([plaza], 1));
  let temple: { poly: Polygon; type: "church" | "cathedral" } | null = null;
  if (p.temple !== false) {
    const cath = P >= CATHEDRAL_POPULATION;
    const [tw, td] = cath ? [40, 80] : [22, 40];
    const o = plaza.outer;
    for (const side of rng("temple").shuffle(o.map((_, i) => i))) {
      const a = o[side]!, b = o[(side + 1) % o.length]!;
      const u = norm(sub(b, a));
      const out: Vec = [u[1], -u[0]];
      const w = Math.min(tw, dist(a, b) - 6);
      if (w < 14) continue;
      const mid: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const f0 = add(mid, out, 7);
      let r = [add(f0, u, -w / 2), add(f0, u, w / 2), add(add(f0, u, w / 2), out, td), add(add(f0, u, -w / 2), out, td)].map(qVec);
      if (!isCCW(r)) r = r.reverse();
      const poly: Polygon = { outer: r };
      if (r.some((v) => site.waterDist(v, 10) < 10 || !cityCells.some((c) => pointInPolygon(v, c.poly)))) continue;
      if (g.live().some((e) => e.path.some((q, k) => k > 0 && segCrossesPoly(e.path[k - 1]!, q, poly)))) continue;
      temple = { poly, type: cath ? "cathedral" : "church" };
      reserved.addAll(grow([poly], 1));
      reservedPolys.push(...grow([poly], 0.3));
      break;
    }
    if (temple === null) return fail("no site beside the plaza for the church");
  }
  let citadel: { poly: Polygon; inside: boolean } | null = null;
  const outer = new Set<number>();
  for (const c of cityCells) for (const nb of cells) if (!nb.city && sharesEdge(c.poly, nb.poly)) outer.add(c.i);
  if (p.citadel === true) {
    const cands = cityCells.filter((c) => c !== plazaCell && (p.citadelInside === true ? !outer.has(c.i) : outer.has(c.i)) && (temple === null || !pointInPolygon(areaCentroid(temple.poly), c.poly)));
    const best = cands.sort((x, y) => site.height(y.centroid) - site.height(x.centroid) || x.i - y.i)[0];
    if (best === undefined) return fail("citadel: no ward for the castle");
    const poly = insetConvex(best.poly, 6);
    if (poly === null) return fail("citadel: ward too small");
    citadel = { poly, inside: p.citadelInside === true };
    reserved.addAll(grow([poly], 3));
    reservedPolys.push(...grow([poly], 3));
  }
  // 4. Outer roads from the entries to the outline, main streets from there to the plaza.
  for (let k = 0; k < entries.length; k++) {
    const e = entries[k]!;
    const before = g.edges.length;
    const res = routeApproaches(g, site, [e], { count: 1, population: P, target: marketNode, reserved, builtRadius: builtR, rng: rng("approach", k) });
    if ("fail" in res) {
      ctx.log.debug("approach dropped", { layer: ctx.layer.id, entry: k, reason: res.fail });
      continue;
    }
    for (let i = before; i < g.edges.length; i++) if (g.edges[i]!.role === "approach") g.edges[i]!.route = k;
  }
  // Bridges: a patch edge that ran across a river joins the two street nodes either side of it.
  {
    let bridges = g.live().filter((e) => e.crossing?.type === "bridge").length;
    const cap = bridgeCap(P);
    const live = (t: number): number | undefined => { const n = nodeOf.get(t); return n !== undefined && g.edgesAt(n).length > 0 ? n : undefined; };
    const ranked = crossers.map((c) => ({ c, d: dist(cc[c.t[0]]!, market) })).sort((x, y) => x.d - y.d);
    // Pass 0 wants a junction on both banks; pass 1 (only if the river is still unbridged) accepts one street.
    for (const { c, pass } of [0, 1].flatMap((pass) => ranked.map((r) => ({ ...r, pass })))) {
      if (bridges >= cap || (pass === 1 && bridges > 0)) break;
      const na = live(c.t[0]), nb = live(c.t[1]);
      if (na === undefined || nb === undefined) continue;
      // Both banks need a street to continue on (a junction, not a dead end).
      if (pass === 0 && (g.edgesAt(na).length < 2 || g.edgesAt(nb).length < 2)) continue;
      if (g.edgesAt(na).some((e) => e.crossing !== undefined && e.crossing.type === "bridge" && (e.a === nb || e.b === nb))) continue;
      const A = g.nodes[na]!, B = g.nodes[nb]!;
      if (g.firstHit([A.at, B.at], 0.3, new Set([...g.edgesAt(na), ...g.edgesAt(nb)].map((e) => e.id))) !== null) continue;
      A.type = "bridgeHead"; B.type = "bridgeHead";
      g.edge(na, nb, [A.at, B.at], { cls: "street", role: "crossing", depth: 1, crossing: { type: "bridge", over: c.river } });
      // The streets at the bridgeheads are kept by the dead-end pruning, so the bridge never ends in open land.
      for (const n of [na, nb]) for (const e of g.edgesAt(n)) if (e.crossing === undefined && e.role === "growth") e.role = "crossing";
      bridges++;
    }
  }
  removeIsland(g, marketNode);
  // Main streets: the patch-edge paths the approaches take to the plaza become `street`.
  const dmarket = nodeDistances(g, marketNode);
  for (const e of g.live()) {
    if (e.role !== "approach") continue;
    let n = (dmarket.get(e.a) ?? Infinity) < (dmarket.get(e.b) ?? Infinity) ? e.a : e.b;
    for (let guard = 0; guard < 500 && n !== marketNode; guard++) {
      const next = g.edgesAt(n).filter((x) => (dmarket.get(x.a === n ? x.b : x.a) ?? Infinity) < (dmarket.get(n) ?? Infinity)).sort((x, y) => x.id - y.id)[0];
      if (next === undefined) break;
      if (next.role === "growth" || (next.role === "crossing" && next.crossing === undefined)) { next.cls = "street"; next.width = 6; next.role = "main"; next.route = e.route ?? 0; }
      n = next.a === n ? next.b : next.a;
    }
  }
  {
    const sp = addSpines(g, { market, marketNode, culture: requireCulture(p.culture), inTown: (q2) => cityCells.some((c) => pointInPolygon(q2, c.poly)), citadel: citadel?.poly ?? null, debug: (m, f) => ctx.log.debug(m, { layer: ctx.layer.id, ...f }) });
    phase(ctx, "spines", { ...sp });
  }
  phase(ctx, "streets", { edges: g.live().length });
  checkAbort(ctx.signal);
  // 5. Ward interiors: cut each ward along its long axis (±20°) until the pieces are under the block
  // target; the cuts become lanes (first cut) and paths.
  const cut = rng("cuts");
  for (const c of cityCells) {
    if (c === plazaCell || (citadel !== null && pointInPolygon(areaCentroid(citadel.poly), c.poly))) continue;
    if (temple !== null && pointInPolygon(areaCentroid(temple.poly), c.poly)) continue;
    let pieces: { poly: Polygon; depth: number }[] = [{ poly: c.poly, depth: 0 }];
    for (let guard = 0; guard < 40 && pieces.some((q) => polygonArea(q.poly) > WARD_BLOCK_AREA_M2 && q.depth < 3); guard++) {
      const next: { poly: Polygon; depth: number }[] = [];
      for (const q of pieces) {
        if (polygonArea(q.poly) <= WARD_BLOCK_AREA_M2 || q.depth >= 3) { next.push(q); continue; }
        const box = obb(q.poly.outer);
        const ax = rot(perp(box.u), cut.float(-0.35, 0.35));
        const ctr = add(box.c, box.u, cut.float(-0.15, 0.15) * box.halfLen);
        const a = add(ctr, ax, -4 * box.halfWid - 50), b = add(ctr, ax, 4 * box.halfWid + 50);
        const halves = splitConvex(q.poly, ctr, perp(ax));
        if (halves === null) { next.push(q); continue; }
        const chord = clipToPoly([a, b], q.poly);
        if (chord !== null && reserved.firstHit(chord) === null && site.water.crossedBy(chord).length === 0) {
          g.insertSplitting(chord, { cls: q.depth === 0 ? "lane" : "path", role: "lane", depth: q.depth + 2 });
          next.push({ poly: halves[0], depth: q.depth + 1 }, { poly: halves[1], depth: q.depth + 1 });
        } else next.push({ poly: q.poly, depth: 9 });
      }
      pieces = next;
    }
  }
  removeIsland(g, marketNode);
  removeIsland(g, marketNode);
  // A bridge must continue on both banks: drop any whose end has no other street (cuts and islands pruned it).
  for (let again = true; again;) {
    again = false;
    for (const e of g.live()) {
      if (e.crossing?.type !== "bridge") continue;
      if (g.edgesAt(e.a).length < 2 || g.edgesAt(e.b).length < 2) { g.kill(e.id); again = true; }
    }
    if (again) removeIsland(g, marketNode);
  }
  classifyByRadius(g, market, builtR * 0.9);
  if (pr.roads !== null) applyRoads(g, pr.roads, (q2) => cityCells.some((c) => pointInPolygon(q2, c.poly)));
  phase(ctx, "wards", { edges: g.live().length });
  checkAbort(ctx.signal);
  // The city outline: the envelope (selection, suburbs) and the wall ring.
  const cityUnion = union(cityCells.map((c) => c.poly)).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
  if (cityUnion === undefined) return fail("empty city");
  const ring = rdp([...cityUnion.outer, cityUnion.outer[0]!], 1).slice(0, -1);
  const env = polygonEnvelope(market, ring);
  const wallRing = growRing(ring, market, 10);
  const wardOf = (q2: Vec): string | null => {
    if (temple !== null && pointInPolygon(q2, temple.poly)) return "religious";
    if (pointInPolygon(q2, plazaCell.poly)) return "market";
    return cityCells.some((c) => pointInPolygon(q2, c.poly)) ? "core" : null;
  };
  return finishTown(ctx, site, g, {
    size, population: P, market, marketNode, plaza, temple, citadel, coreRadius: env.rCore,
    growthRadius: env.rCore * (1 + SUBURB_ARM_RCORE) + 100, envelope: env,
    walled: p.walls === "wall" || (p.walls === "auto" && P >= WALLS_AUTO_POPULATION),
    shanty: p.shanty === true, port: p.port === true, mint: p.mint === true, reserved, reservedPolys, rng, clearance: 7, culture: requireCulture(p.culture), inTown: (q2) => cityCells.some((c) => pointInPolygon(q2, c.poly)),
    wallRing, blockUse: wardOf,
  });
}

function circumcentre(a: Vec, b: Vec, c: Vec): Vec {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const a2 = a[0] * a[0] + a[1] * a[1], b2 = b[0] * b[0] + b[1] * b[1], c2 = c[0] * c[0] + c[1] * c[1];
  return [(a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d, (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d];
}

/** A convex polygon pulled in by d (each edge moved inward), or null if it vanishes. */
function insetConvex(p: Polygon, d: number): Polygon | null {
  let pts: Vec[] = p.outer.map((v) => [v[0], v[1]] as Vec);
  const r = p.outer;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!;
    const n = perp(norm(sub(b, a))); // inward for CCW
    const o = add(a, n, d);
    const out: Vec[] = [];
    for (let k = 0; k < pts.length; k++) {
      const pnt = pts[k]!, q = pts[(k + 1) % pts.length]!;
      const sp = dot(sub(pnt, o), n), sq = dot(sub(q, o), n);
      if (sp >= 0) out.push(pnt);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([pnt[0] + (q[0] - pnt[0]) * t, pnt[1] + (q[1] - pnt[1]) * t]); }
    }
    pts = out;
    if (pts.length < 3) return null;
  }
  const ring = pts.map(qVec);
  const poly: Polygon = { outer: isCCW(ring) ? ring : ring.reverse() };
  return polygonArea(poly) > 100 ? poly : null;
}

/** Both halves of a convex polygon cut by the line through c with normal n; null if one is tiny. */
function splitConvex(p: Polygon, c: Vec, n: Vec): [Polygon, Polygon] | null {
  const half = (sg: number): Vec[] => {
    const out: Vec[] = [];
    const r = p.outer;
    for (let k = 0; k < r.length; k++) {
      const a = r[k]!, b = r[(k + 1) % r.length]!;
      const sa = sg * dot(sub(a, c), n), sb = sg * dot(sub(b, c), n);
      if (sa >= 0) out.push(a);
      if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  };
  const h1 = half(1), h2 = half(-1);
  if (h1.length < 3 || h2.length < 3) return null;
  const p1: Polygon = { outer: isCCW(h1) ? h1 : h1.reverse() }, p2: Polygon = { outer: isCCW(h2) ? h2 : h2.reverse() };
  return polygonArea(p1) > 600 && polygonArea(p2) > 600 ? [p1, p2] : null;
}

/** The part of segment [a, b] inside a convex polygon. */
function clipToPoly(seg: [Vec, Vec], p: Polygon): Vec[] | null {
  const hits: number[] = [];
  const r = p.outer;
  for (let i = 0; i < r.length; i++) {
    const h = segIntersect(seg[0], seg[1], r[i]!, r[(i + 1) % r.length]!);
    if (h !== null) hits.push(h.t);
  }
  if (hits.length < 2) return null;
  hits.sort((x, y) => x - y);
  const t0 = hits[0]!, t1 = hits[hits.length - 1]!;
  const a: Vec = [seg[0][0] + (seg[1][0] - seg[0][0]) * t0, seg[0][1] + (seg[1][1] - seg[0][1]) * t0];
  const b: Vec = [seg[0][0] + (seg[1][0] - seg[0][0]) * t1, seg[0][1] + (seg[1][1] - seg[0][1]) * t1];
  return dist(a, b) > 20 ? [a, b] : null;
}

function sharesEdge(a: Polygon, b: Polygon): boolean {
  let n = 0;
  for (const v of a.outer) if (b.outer.some((w) => dist(v, w) < 0.5)) n++;
  return n >= 2;
}

function segCrossesPoly(a: Vec, b: Vec, p: Polygon): boolean {
  const r = p.outer;
  for (let i = 0; i < r.length; i++) if (segIntersect(a, b, r[i]!, r[(i + 1) % r.length]!) !== null) return true;
  return pointInPolygon(a, p);
}

/** A ring pushed outward from c by d metres (radially; the outline is star-shaped around c). */
function growRing(r: readonly Vec[], c: Vec, d: number): Vec[] {
  return r.map((v) => {
    const u = norm(sub(v, c));
    return qVec(add(v, u, d));
  });
}

void cos;
void sin;
void intersection;
