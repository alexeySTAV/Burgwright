// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:midpoint-displacement; ref:value-noise
//
// Strategy "base.water" (M2 FR-10…FR-14, §6.2): from a WaterSpec, a coast, lakes, rivers (with
// confluences and islands), a harbour basin, and a coarse height map consistent with them. Each
// feature is placed with up to MAX_ATTEMPTS deterministic attempts (attempt index in the stream
// path); a feature that cannot be placed refuses the strategy, naming it.
import { ISLAND_TOWN_REACH } from "../tuning.ts";
import type { Json, LayerContext, LayerStrategy, Rng, Terrain, WaterBody } from "@burgwright/core";
import {
  dist, distPolylineRing, isCCW, lineRectParams, pointInPolygon, pointStrictlyInPolygon, polylineIntersectsPolygonInterior,
  q, qVec, rectContainsPoint, segmentsIntersect,
} from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { cos, sin } from "@burgwright/core/math";
import { difference, intersection, intersectionArea, union } from "../geom2/boolean.ts";
import { capsules, grow } from "../geom2/buffer.ts";
import { chaikin } from "../geom2/chaikin.ts";
import { fbm2, saltFrom, valueNoise1, valueNoise2 } from "../geom2/noise.ts";
import { rdp } from "../geom2/simplify.ts";
import { add, arcLengths, closestOnPolyline, dirOf, norm, perp, pointAt, rectPolygon, sub } from "../geom2/util.ts";
import { FeatureRefused, attempts, checkAbort, fail, phase, runStrategy } from "../robust.ts";
import type { AttemptFailure } from "../robust.ts";
import { parseWaterSpec, specErrorMessage } from "./spec.ts";
import { baseHeights, parseTerrainInput } from "./terrain-input.ts";
import type { TerrainInput } from "./terrain-input.ts";
import type { RiverSpecN, WaterSpecN } from "./spec.ts";
import { frameGrid, nodePos, samplePoints, stencil } from "./terrain.ts";
import type { Grid } from "./terrain.ts";
import { joinsTag } from "./read.ts";

const RIVER_NAMES = ["Avon", "Ouse", "Wey", "Brent", "Tame", "Colne", "Isis", "Lea", "Stour", "Dove", "Nene", "Wharfe", "Eden", "Tees", "Ure", "Aire"];
const LAKE_NAMES = ["Black Mere", "Long Water", "Wyke Mere", "Fen Pool", "Grey Mere", "Mill Pool"];
const RELIEF_AMPLITUDE = { flat: 3, rolling: 15, hilly: 50 } as const;

interface Coast { d: Vec; line: Vec[]; sea: Polygon[]; seaSpan: number; base: number }
interface LakeOut { id: string; ring: Polygon; name: string; level: number }
interface RiverOut {
  spec: RiverSpecN;
  cl: Vec[];
  cum: number[];
  width: number;
  widths: number[];
  area: Polygon[];
  islands: Vec[];
  name: string;
  parent: string | null;
  joinS: number | null; // arc length on the parent where this river joins
  level: (s: number) => number;
}

const toRad = (dir: number): number => dir * Math.PI;

/** Point where the ray from c in direction dir leaves rect f. */
function edgePoint(f: Rect, c: Vec, dir: number): Vec {
  const d = dirOf(toRad(dir));
  const t = lineRectParams(c, d, f)!;
  return add(c, d, t[1]);
}

/** Snaps a point lying on the frame boundary exactly onto it and slides it along that edge. */
function slideOnEdge(f: Rect, p: Vec, delta: number, margin: number): Vec {
  const e = 1e-6;
  const onX = Math.abs(p[0] - f.minX) < e || Math.abs(p[0] - f.maxX) < e;
  const onY = Math.abs(p[1] - f.minY) < e || Math.abs(p[1] - f.maxY) < e;
  if (onX && !onY) return [Math.abs(p[0] - f.minX) < e ? f.minX : f.maxX, q(Math.min(f.maxY - margin, Math.max(f.minY + margin, p[1] + delta)))];
  if (onY) return [q(Math.min(f.maxX - margin, Math.max(f.minX + margin, p[0] + delta))), Math.abs(p[1] - f.minY) < e ? f.minY : f.maxY];
  return qVec(p);
}

const insideFrame = (f: Rect, p: Vec): boolean => rectContainsPoint(f, p);

export const baseWater: LayerStrategy = {
  id: "base.water",
  version: 1,
  kind: "base",
  params: {
    relief: { type: "enum", values: ["flat", "rolling", "hilly"], optional: true, doc: 'Relief amplitude class (default "rolling").' },
    coast: { type: "json", optional: true, doc: "{ dir, coverage?, shape? }: one sea on side dir (0 east, 0.5 north, 1 west, 1.5 south); coverage 0.1..0.6 (default 0.3); shape straight | bay | headland." },
    rivers: { type: "json", optional: true, doc: "[{ id, enter, exit?, widthM?, islands? }] (≤ 6): exit is a direction, \"coast\", \"lake\" or { joins: <river id> }; widthM 3..400 (default 30); islands 0..5." },
    lakes: { type: "json", optional: true, doc: "[{ id, at?, radiusM }] (≤ 4): at in frame fractions −1..1." },
    harbour: { type: "json", optional: true, doc: '{ on: "coast" | <river or lake id>, sizeM?: [length, depth] } (default 120 × 60 m).' },
    terrain: { type: "json", optional: true, doc: "{ grid: { cellM, origin, cols, rows, heights } } or { hints: { slopeDir?, slopePct?, elevationM?, relief? } }: external terrain; the water spec wins where they disagree." },
  },
  generate(ctx) {
    return runStrategy(ctx, "base.water", (run) => {
      const { terrain: rawTerrain, ...waterParams } = ctx.layer.params as Record<string, Json>;
      const parsed = parseWaterSpec(waterParams);
      if (!parsed.ok) return refuseOutput(specErrorMessage(parsed.errors));
      const ti = parseTerrainInput(rawTerrain, ctx.frame);
      if (!ti.ok) return refuseOutput(specErrorMessage(ti.errors.map((e) => ({ path: e.path.replace(/^terrain/, "terrain"), message: e.message })), "params"));
      const r = synthesize(ctx, parsed.spec, ti.t);
      run.info["attempts"] = r.attemptsUsed;
      return { entities: { water: r.bodies }, terrain: r.terrain, demolish: [] };
    });
  },
};

/** Spec errors refuse the strategy through the same path as unplaceable features. */
function refuseOutput(message: string): never {
  throw new FeatureRefused("water spec", message);
}

interface Synth { bodies: WaterBody[]; terrain: Terrain; attemptsUsed: Record<string, number> }

export function synthesize(ctx: LayerContext, spec: WaterSpecN, terrainIn: TerrainInput | null = null): Synth {
  const f = ctx.frame;
  const g = frameGrid(f);
  const side = Math.max(f.maxX - f.minX, f.maxY - f.minY);
  const centre: Vec = [(f.minX + f.maxX) / 2, (f.minY + f.maxY) / 2];
  const used: Record<string, number> = {};
  const tryFeature = <T>(feature: string, fn: (a: number) => T | AttemptFailure): T =>
    attempts(feature, (a) => {
      used[feature] = a + 1;
      return fn(a);
    }, ctx.log, ctx.signal);

  // 2. Coast.
  let coast: Coast | null = null;
  if (spec.coast !== null) {
    const c = spec.coast;
    coast = tryFeature("coast", (a) => buildCoast(f, c.dir, c.coverage, c.shape, ctx.rng("coast", a)));
    phase(ctx, "coast", { vertices: coast.line.length });
  }
  checkAbort(ctx.signal);
  const seaPolys = coast?.sea ?? [];

  // 3. Lakes.
  const lakes: LakeOut[] = [];
  for (const L of spec.lakes) {
    lakes.push(tryFeature(`lake ${L.id}`, (a) => {
      const rng = ctx.rng("lakes", L.id, a);
      const half: Vec = [(f.maxX - f.minX) / 2, (f.maxY - f.minY) / 2];
      const at: Vec = L.at !== null && a === 0 ? L.at : [rng.float(-0.5, 0.5), rng.float(-0.5, 0.5)];
      const c: Vec = [centre[0] + at[0] * half[0], centre[1] + at[1] * half[1]];
      const salt = saltFrom(rng);
      const ring: Vec[] = [];
      const n = 48;
      for (let i = 0; i < n; i++) {
        const ang = (2 * Math.PI * i) / n;
        const rr = L.radiusM * (1 + 0.15 * valueNoise2(salt, 2 * cos(ang) + 5, 2 * sin(ang) + 5));
        ring.push([c[0] + rr * cos(ang), c[1] + rr * sin(ang)]);
      }
      const poly = union({ outer: ring })[0];
      if (poly === undefined) return fail("degenerate lake outline");
      const m = 2 * g.cellM;
      if (!poly.outer.every((v) => v[0] > f.minX + m && v[0] < f.maxX - m && v[1] > f.minY + m && v[1] < f.maxY - m)) return fail("lake leaves the frame");
      for (const o of [...seaPolys, ...lakes.map((l) => l.ring)]) {
        if (intersectionArea(poly, o) > 0 || distPolylineRing([...poly.outer, poly.outer[0]!], o.outer) < 20) return fail("lake touches other water");
      }
      return { id: L.id, ring: poly, name: rng.pick(LAKE_NAMES), level: 0 };
    }));
  }
  phase(ctx, "lakes", { count: lakes.length });

  // 4–5. Rivers, parents before tributaries.
  const order = riverOrder(spec.rivers);
  const rivers = new Map<string, RiverOut>();
  for (const rs of order) {
    checkAbort(ctx.signal);
    const placed = tryFeature(`river ${rs.id}`, (a) => placeRiver(ctx, f, side, centre, rs, a, coast, lakes, rivers));
    rivers.set(rs.id, placed);
  }
  phase(ctx, "rivers", { count: rivers.size });

  // 6. Harbour basin.
  let basin: { poly: Polygon; parentKey: string } | null = null;
  if (spec.harbour !== null) {
    const h = spec.harbour;
    basin = tryFeature("harbour", (a) => placeHarbour(f, centre, h.on, h.sizeM ?? [120, 60], a, coast, lakes, rivers));
  }
  checkAbort(ctx.signal);

  // 7. Terrain.
  const terrain = buildTerrain(ctx, g, side, spec, coast, lakes, [...order].map((r) => rivers.get(r.id)!), basin, terrainIn);
  phase(ctx, "terrain", { cols: g.cols, rows: g.rows, cellM: g.cellM });

  // 8. Emit. Ids are allocated in a fixed order so joins tags can name them.
  const layer = ctx.layer.id;
  const ids = new Map<string, string>();
  if (coast !== null) ids.set("sea", ctx.ids.next("water"));
  for (const l of lakes) ids.set(`lake:${l.id}`, ctx.ids.next("water"));
  for (const r of spec.rivers) ids.set(`river:${r.id}`, ctx.ids.next("water"));
  if (basin !== null) ids.set("basin", ctx.ids.next("water"));
  const joins = new Map<string, Set<string>>();
  const link = (a: string, b: string): void => {
    for (const [x, y] of [[a, b], [b, a]] as const) {
      let s = joins.get(x);
      if (s === undefined) joins.set(x, (s = new Set()));
      s.add(y);
    }
  };
  for (const r of rivers.values()) if (r.parent !== null) link(ids.get(`river:${r.spec.id}`)!, ids.get(`river:${r.parent}`)!);
  if (basin !== null) link(ids.get("basin")!, ids.get(basin.parentKey)!);
  const tags = (id: string, extra: Record<string, string> = {}): { tags?: Record<string, string> } => {
    const t: Record<string, string> = { ...extra };
    const j = joins.get(id);
    if (j !== undefined) t["joins"] = joinsTag(j);
    return Object.keys(t).length > 0 ? { tags: t } : {};
  };
  const bodies: WaterBody[] = [];
  if (coast !== null) {
    const id = ids.get("sea")!;
    bodies.push({ id, layer, origin: "generated", type: "sea", area: coast.sea, ...tags(id) });
  }
  for (const l of lakes) {
    const id = ids.get(`lake:${l.id}`)!;
    bodies.push({ id, layer, origin: "generated", type: "lake", name: l.name, area: [l.ring], ...tags(id, { spec: l.id }) });
  }
  for (const rs of spec.rivers) {
    const r = rivers.get(rs.id)!;
    const id = ids.get(`river:${rs.id}`)!;
    bodies.push({ id, layer, origin: "generated", type: "river", name: r.name, area: r.area, centreline: r.cl, widthM: q(r.width), ...tags(id, { spec: rs.id }) });
  }
  if (basin !== null) {
    const id = ids.get("basin")!;
    bodies.push({ id, layer, origin: "generated", type: "basin", name: "Harbour", area: [basin.poly], ...tags(id) });
  }
  return { bodies, terrain, attemptsUsed: used };
}

function riverOrder(rs: readonly RiverSpecN[]): RiverSpecN[] {
  const out: RiverSpecN[] = [];
  const done = new Set<string>();
  const byId = new Map(rs.map((r) => [r.id, r]));
  const visit = (r: RiverSpecN): void => {
    if (done.has(r.id)) return;
    done.add(r.id);
    if (r.exit.kind === "joins") {
      const p = byId.get(r.exit.id);
      if (p !== undefined) visit(p);
    }
    out.push(r);
  };
  for (const r of rs) visit(r);
  return out;
}

// --- Coast ---------------------------------------------------------------------------------------

function buildCoast(f: Rect, dir: number, coverage: number, shape: "straight" | "bay" | "headland" | null, rng: Rng): Coast | AttemptFailure {
  const d = dirOf(toRad(dir));
  const t = perp(d);
  const corners: Vec[] = [[f.minX, f.minY], [f.maxX, f.minY], [f.maxX, f.maxY], [f.minX, f.maxY]];
  const pd = corners.map((c) => c[0] * d[0] + c[1] * d[1]);
  const pt = corners.map((c) => c[0] * t[0] + c[1] * t[1]);
  const pmin = Math.min(...pd), pmax = Math.max(...pd);
  const tmin = Math.min(...pt), tmax = Math.max(...pt);
  const margin = (tmax - tmin) * 0.1;
  const t0 = tmin - margin, t1 = tmax + margin;
  const length = t1 - t0;
  const base = pmax - coverage * (pmax - pmin);
  const sh = shape ?? rng.pick(["straight", "bay", "headland"] as const);
  // Recursive midpoint displacement of offsets along d (the curve stays a graph over t).
  const levels = 7;
  const n = 2 ** levels;
  const off = new Array<number>(n + 1).fill(0);
  let amp = 0.08 * length;
  for (let step = n; step > 1; step /= 2) {
    for (let i = 0; i < n; i += step) {
      const m = i + step / 2;
      off[m] = (off[i]! + off[i + step]!) / 2 + rng.float(-amp, amp);
    }
    amp *= 0.55;
  }
  const line: Vec[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const bell = (1 - (2 * u - 1) ** 2) ** 2;
    const bend = sh === "bay" ? -0.12 * length * bell : sh === "headland" ? 0.1 * length * bell : 0;
    const o = Math.max(-(base - pmin) * 0.8, Math.min((pmax - base) * 0.8, off[i]! + bend));
    const tt = t0 + u * length;
    line.push([d[0] * (base + o) + t[0] * tt, d[1] * (base + o) + t[1] * tt]);
  }
  const far = (pmax - pmin) * 2 + 100;
  const ring = [...line, add(line[line.length - 1]!, d, far), add(line[0]!, d, far)];
  const sea = intersection({ outer: isCCW(ring) ? ring : [...ring].reverse() }, rectPolygon(f));
  if (sea.length === 0) return fail("coast misses the frame");
  return { d, line, sea, seaSpan: Math.max(1, pmax - base), base };
}

// --- Rivers --------------------------------------------------------------------------------------

function placeRiver(
  ctx: LayerContext, f: Rect, side: number, centre: Vec, rs: RiverSpecN, attempt: number,
  coast: Coast | null, lakes: readonly LakeOut[], rivers: ReadonlyMap<string, RiverOut>,
): RiverOut | AttemptFailure {
  const rng = ctx.rng("rivers", rs.id, attempt);
  let W = rs.widthM;
  const entry = slideOnEdge(f, edgePoint(f, centre, rs.enter), rng.float(-0.1, 0.1) * side, Math.max(2 * W, side * 0.05));
  let target: Vec;
  let parent: RiverOut | null = null;
  let lakeTarget: LakeOut | null = null;
  let joinS: number | null = null;
  switch (rs.exit.kind) {
    case "edge":
      target = slideOnEdge(f, edgePoint(f, centre, rs.exit.dir), rng.float(-0.1, 0.1) * side, Math.max(2 * W, side * 0.05));
      break;
    case "coast": {
      if (coast === null) return fail("no coast");
      // Aim for coast points 10% inside the frame; a coast pushed close to the frame edge settles for 2%.
      const within = (m: number): Vec[] => coast.line.filter((p) => p[0] > f.minX + side * m && p[0] < f.maxX - side * m && p[1] > f.minY + side * m && p[1] < f.maxY - side * m);
      const inner = within(0.1).length > 0 ? within(0.1) : within(0.02);
      if (inner.length === 0) return fail("coastline has no point inside the frame");
      const aim = add(centre, perp(coast.d), rng.float(-0.25, 0.25) * side);
      target = qVec(inner.reduce((b, p) => (dist(p, aim) < dist(b, aim) ? p : b)));
      break;
    }
    case "lake": {
      if (lakes.length === 0) return fail("no lake");
      lakeTarget = lakes.reduce((b, l) => (dist(l.ring.outer[0]!, entry) < dist(b.ring.outer[0]!, entry) ? l : b));
      target = lakeTarget.ring.outer.reduce((b, p) => (dist(p, entry) < dist(b, entry) ? p : b));
      break;
    }
    case "joins": {
      parent = rivers.get(rs.exit.id) ?? null;
      if (parent === null) return fail(`parent river ${rs.exit.id} missing`);
      const inner: Rect = { minX: centre[0] - 0.3 * (f.maxX - f.minX), maxX: centre[0] + 0.3 * (f.maxX - f.minX), minY: centre[1] - 0.3 * (f.maxY - f.minY), maxY: centre[1] + 0.3 * (f.maxY - f.minY) };
      const pw = parent.width;
      const cands: { p: Vec; s: number }[] = [];
      const total = parent.cum[parent.cum.length - 1]!;
      for (let s = 0; s <= total; s += Math.max(10, pw)) {
        const p = qVec(pointAt(parent.cl, s, parent.cum).pt);
        if (!rectContainsPoint(inner, p)) continue;
        if (parent.islands.some((c) => dist(c, p) < 5 * pw)) continue;
        if (dist(p, entry) < side * 0.25) continue;
        cands.push({ p, s });
      }
      if (cands.length === 0) return fail(`no join point on ${parent.spec.id} inside the central 60% of the frame`);
      const pick = cands[rng.int(0, cands.length - 1)]!;
      target = pick.p;
      joinS = pick.s;
      // A tributary is narrower than the river it joins (FR-11).
      const local = parent.widths[closestOnPolyline(target, parent.cl).seg] ?? pw;
      if (0.8 * W >= 0.9 * local) W = (0.9 * local) / 0.8 - 0.1;
      break;
    }
  }
  const L = dist(entry, target);
  if (L < side * 0.2) return fail("entry and exit too close");
  // Base line plus perpendicular value-noise meander, tapered to zero at both ends; 3 Chaikin passes.
  const u = norm(sub(target, entry));
  const nrm = perp(u);
  const amp = 2.5 * W;
  const wave = 12 * W;
  const salt = saltFrom(rng);
  const step = Math.max(10, wave / 8);
  const n = Math.max(2, Math.ceil(L / step));
  const raw: Vec[] = [];
  for (let i = 0; i <= n; i++) {
    const s = (L * i) / n;
    const taper = Math.min(1, s / wave, (L - s) / wave);
    const sm = taper * taper * (3 - 2 * taper);
    raw.push(add(add(entry, u, s), nrm, amp * valueNoise1(salt, s / wave) * sm));
  }
  raw[0] = entry;
  raw[raw.length - 1] = target;
  const cl = dedupe(rdp(chaikin(raw, 3), 0.3).map(qVec));
  cl[0] = entry;
  cl[cl.length - 1] = qVec(target);
  if (cl.length < 2) return fail("degenerate centreline");
  if (!cl.every((p) => insideFrame(f, p))) return fail("centreline leaves the frame");
  // Water it may not enter: sea and lakes (except its own mouth), other rivers (except its parent at the join).
  const body = cl.slice(0, -1);
  for (const s of coast?.sea ?? []) if (polylineIntersectsPolygonInterior(body.length >= 2 ? body : cl, s)) return fail("crosses the sea");
  if (coast !== null && cl.slice(0, -1).some((p) => coast.sea.some((s) => pointInPolygon(p, s)))) return fail("runs into the sea early");
  for (const l of lakes) if (polylineIntersectsPolygonInterior(body.length >= 2 ? body : cl, l.ring)) return fail("crosses a lake");
  for (const o of rivers.values()) {
    const near = o === parent ? cl.slice(0, Math.max(2, cl.length - 1)) : cl;
    for (let i = 1; i < near.length; i++)
      for (let k = 1; k < o.cl.length; k++) {
        if (o === parent && i === near.length - 1) continue;
        if (segmentsIntersect(near[i - 1]!, near[i]!, o.cl[k - 1]!, o.cl[k]!)) return fail(`crosses river ${o.spec.id}`);
      }
  }
  // Width taper: 0.6× at entry to 1× at the mouth (0.8× at a join).
  const cum = arcLengths(cl);
  const total = cum[cum.length - 1]!;
  const endF = parent !== null ? 0.8 : 1;
  const widths = cum.map((s) => W * (0.6 + (endF - 0.6) * (s / total)));
  // Clearance from other rivers (except near the join).
  for (const o of rivers.values()) {
    for (let i = 0; i < cl.length; i++) {
      const p = cl[i]!;
      if (o === parent && dist(p, target) < 3 * (o.width + W)) continue;
      const c = closestOnPolyline(p, o.cl);
      if (c.d < widths[i]! / 2 + (o.widths[c.seg] ?? o.width) / 2 + 15) return fail(`runs too close to river ${o.spec.id}`);
    }
  }
  let area = intersection(capsules(cl, widths.map((w) => w / 2), 0.3), rectPolygon(f));
  const cut: Polygon[] = [...(coast?.sea ?? []), ...lakes.map((l) => l.ring)];
  if (cut.length > 0) area = difference(area, grow(cut, 0.2));
  if (area.length === 0) return fail("empty river polygon");
  // Islands: lens holes where width ≥ 30 m, ≥ 8 widths apart, clear of the ends.
  const islands: Vec[] = [];
  if (rs.islands > 0) {
    const cands: number[] = [];
    for (let s = 0; s <= total; s += Math.max(10, W / 2)) {
      const w = W * (0.6 + (endF - 0.6) * (s / total));
      if (w >= 30 && s > 4 * w && total - s > 4 * w) cands.push(s);
    }
    const lenses: Polygon[] = [];
    // The first island goes to the eligible reach nearest the frame centre, if within ISLAND_TOWN_REACH.
    const ctr: Vec = [(f.minX + f.maxX) / 2, (f.minY + f.maxY) / 2];
    const dc = (s: number): number => dist(pointAt(cl, s, cum).pt, ctr);
    const order = rng.shuffle(cands);
    const nearest = cands.reduce<number | null>((b, s) => (b === null || dc(s) < dc(b) - 1e-9 ? s : b), null);
    if (nearest !== null && dc(nearest) <= ISLAND_TOWN_REACH * (f.maxX - f.minX)) order.unshift(nearest);
    for (const s of order) {
      if (lenses.length >= rs.islands) break;
      const { pt, dir } = pointAt(cl, s, cum);
      const w = W * (0.6 + (endF - 0.6) * (s / total));
      if (islands.some((c) => dist(c, pt) < 8 * w)) continue;
      const Lz = rng.float(3, 5) * w;
      const hz = 0.2 * w;
      const ring: Vec[] = [];
      const k = 12;
      for (let i = 0; i <= k; i++) ring.push(add(add(pt, dir, (i / k - 0.5) * Lz), perp(dir), -hz * sin(Math.PI * (i / k))));
      for (let i = k - 1; i >= 1; i--) ring.push(add(add(pt, dir, (i / k - 0.5) * Lz), perp(dir), hz * sin(Math.PI * (i / k))));
      const lens = union({ outer: ring })[0];
      if (lens === undefined) continue;
      const host = area.find((a) => pointStrictlyInPolygon(pt, a));
      if (host === undefined) continue;
      if (!lens.outer.every((v) => pointStrictlyInPolygon(v, host))) continue;
      if (distPolylineRing([...lens.outer, lens.outer[0]!], host.outer) < Math.max(3, 0.15 * w)) continue;
      lenses.push(lens);
      islands.push(pt);
    }
    if (lenses.length < rs.islands) return fail(`only ${lenses.length} of ${rs.islands} islands fit (islands need width ≥ 30 m)`);
    area = difference(area, lenses);
  }
  // No overlap with other bodies except the parent.
  for (const o of rivers.values()) if (o !== parent && intersectionArea(area, o.area) > 0.5) return fail(`overlaps river ${o.spec.id}`);
  const pl = parent;
  const level = (s: number): number => 0 * s; // replaced by buildTerrain
  return { spec: rs, cl, cum, width: W, widths, area, islands, name: rng.pick(RIVER_NAMES), parent: pl?.spec.id ?? null, joinS, level };
}

const dedupe = (pl: Vec[]): Vec[] => pl.filter((p, i) => i === 0 || p[0] !== pl[i - 1]![0] || p[1] !== pl[i - 1]![1]);

// --- Harbour -------------------------------------------------------------------------------------

function placeHarbour(
  f: Rect, centre: Vec, on: string, sizeM: [number, number], attempt: number,
  coast: Coast | null, lakes: readonly LakeOut[], rivers: ReadonlyMap<string, RiverOut>,
): { poly: Polygon; parentKey: string } | AttemptFailure {
  const [len, depth] = sizeM;
  type Cand = { p: Vec; u: Vec; n: Vec };
  const cands: Cand[] = [];
  let parentArea: Polygon[];
  let parentKey: string;
  const others: Polygon[] = [];
  if (on === "coast") {
    if (coast === null) return fail("no coast");
    parentArea = coast.sea;
    parentKey = "sea";
    for (let i = 1; i < coast.line.length; i++) {
      const a = coast.line[i - 1]!, b = coast.line[i]!;
      cands.push({ p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u: norm(sub(b, a)), n: [-coast.d[0], -coast.d[1]] });
    }
  } else {
    const r = rivers.get(on);
    const l = lakes.find((x) => x.id === on);
    if (r !== undefined) {
      parentArea = r.area;
      parentKey = `river:${on}`;
      const total = r.cum[r.cum.length - 1]!;
      for (let s = 0; s <= total; s += 10) {
        const { pt, dir } = pointAt(r.cl, s, r.cum);
        const w = r.widths[pointAt(r.cl, s, r.cum).seg] ?? r.width;
        for (const sg of [1, -1]) {
          const n: Vec = [perp(dir)[0] * sg, perp(dir)[1] * sg];
          cands.push({ p: add(pt, n, w / 2), u: dir, n });
        }
      }
    } else if (l !== undefined) {
      parentArea = [l.ring];
      parentKey = `lake:${on}`;
      const o = l.ring.outer;
      for (let i = 0; i < o.length; i++) {
        const a = o[i]!, b = o[(i + 1) % o.length]!;
        const u = norm(sub(b, a));
        cands.push({ p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u, n: [u[1], -u[0]] }); // outward of a CCW ring
      }
    } else return fail(`unknown harbour parent ${on}`);
  }
  if (coast !== null && on !== "coast") others.push(...coast.sea);
  for (const l of lakes) if (`lake:${l.id}` !== parentKey) others.push(l.ring);
  for (const r of rivers.values()) if (`river:${r.spec.id}` !== parentKey) others.push(...r.area);
  const m = 20;
  const sorted = cands
    .filter((c) => c.p[0] > f.minX + len && c.p[0] < f.maxX - len && c.p[1] > f.minY + len && c.p[1] < f.maxY - len)
    .sort((a, b) => dist(a.p, centre) - dist(b.p, centre));
  for (const c of sorted.slice(attempt * 3)) {
    const ring: Vec[] = [
      add(add(c.p, c.u, -len / 2), c.n, -3), add(add(c.p, c.u, len / 2), c.n, -3),
      add(add(c.p, c.u, len / 2), c.n, depth), add(add(c.p, c.u, -len / 2), c.n, depth),
    ];
    const poly = union({ outer: ring })[0];
    if (poly === undefined) continue;
    if (!poly.outer.every((v) => v[0] > f.minX + m && v[0] < f.maxX - m && v[1] > f.minY + m && v[1] < f.maxY - m)) continue;
    const inParent = intersectionArea(poly, parentArea);
    if (inParent < 20 || inParent > 0.2 * len * depth) continue;
    if (others.some((o) => intersectionArea(poly, o) > 0 || distPolylineRing([...poly.outer, poly.outer[0]!], o.outer) < 15)) continue;
    return { poly, parentKey };
  }
  return fail("no bank site fits the basin");
}

// --- Terrain -------------------------------------------------------------------------------------

function buildTerrain(
  ctx: LayerContext, g: Grid, side: number, spec: WaterSpecN, coast: Coast | null, lakes: LakeOut[], rivers: RiverOut[],
  basin: { poly: Polygon; parentKey: string } | null,
  terrainIn: TerrainInput | null = null,
): Terrain {
  const rng = ctx.rng("terrain");
  const salt = saltFrom(rng);
  const A = RELIEF_AMPLITUDE[spec.relief];
  const N = g.cols * g.rows;
  const h = new Float64Array(N);
  const kind = new Uint8Array(N); // 0 land, 1 sea, 2 lake/basin, 3 river band
  const lam = side / 3;
  if (terrainIn !== null) {
    h.set(baseHeights(g, terrainIn, (x, y, amp) => amp * fbm2(salt, x / lam + 11.5, y / lam + 7.25, 3), [(ctx.frame.minX + ctx.frame.maxX) / 2, (ctx.frame.minY + ctx.frame.maxY) / 2]));
  } else {
    for (let i = 0; i < N; i++) {
      const p = nodePos(g, i);
      h[i] = A + 1 + A * fbm2(salt, p[0] / lam + 11.5, p[1] / lam + 7.25, 3);
    }
  }
  const given = terrainIn !== null ? Float64Array.from(h) : null;
  // Coastal ramp.
  if (coast !== null) {
    for (let i = 0; i < N; i++) {
      const p = nodePos(g, i);
      if (coast.sea.some((s) => pointInPolygon(p, s))) {
        const dd = p[0] * coast.d[0] + p[1] * coast.d[1] - coast.base;
        h[i] = -4 - 6 * Math.min(1, Math.max(0, dd) / coast.seaSpan);
        kind[i] = 1;
      }
    }
    forNodesNear(g, coast.line, 300, (i, c) => {
      if (kind[i] === 1) return;
      const t = Math.min(1, c.d / 300);
      h[i] = 0.5 + (Math.max(h[i]!, 0.5) - 0.5) * t * t * (3 - 2 * t);
    });
  }
  // Lakes: flattened below their shores.
  for (const l of lakes) {
    let lo = Infinity;
    for (const v of l.ring.outer) lo = Math.min(lo, sampleRaw(g, h, v));
    l.level = Math.max(0.3, q(lo - 0.5));
    forNodesIn(g, l.ring, (i) => { h[i] = l.level; kind[i] = 2; });
  }
  // Rivers: a strictly falling profile, parents first; valleys blend back to the relief.
  const levelOf = new Map<string, (s: number) => number>();
  const byId = new Map(rivers.map((r) => [r.spec.id, r]));
  for (const r of rivers) {
    const total = r.cum[r.cum.length - 1]!;
    let mouth: number;
    const mouthPt = r.cl[r.cl.length - 1]!;
    if (r.spec.exit.kind === "coast") mouth = 0.5;
    else if (r.spec.exit.kind === "lake") mouth = lakes.reduce((b, l) => (dist(l.ring.outer[0]!, mouthPt) < dist(b.ring.outer[0]!, mouthPt) ? l : b)).level + 0.1;
    else if (r.parent !== null) mouth = levelOf.get(r.parent)!(r.joinS ?? 0);
    else mouth = Math.max(0.5, Math.min(sampleRaw(g, h, mouthPt), sampleRaw(g, h, r.cl[0]!)) - 3);
    const gMax = Math.max(0.5, Math.min(3, 30 / g.cellM));
    const fall = ctx.rng("terrain", "river", r.spec.id).float(0.5, gMax) / 1000;
    const level = (s: number): number => Math.floor((mouth + fall * (total - s)) * 10 + 1e-9) / 10;
    levelOf.set(r.spec.id, level);
    r.level = level;
    void byId;
    const band = (s: number): number => Math.max((r.widths[0]! + (r.widths[r.widths.length - 1]! - r.widths[0]!) * (s / total)) / 2, 1.5 * g.cellM);
    const reach = 4 * r.width + 1.5 * g.cellM;
    forNodesNear(g, r.cl, reach, (i, c) => {
      if (kind[i] === 1 || kind[i] === 2) return;
      const lv = level(c.s);
      const b = band(c.s);
      if (c.d <= b) {
        h[i] = kind[i] === 3 ? Math.min(h[i]!, lv) : lv;
        kind[i] = 3;
      } else if (kind[i] !== 3) {
        const t = Math.min(1, (c.d - b) / Math.max(1, 4 * r.width));
        const land = Math.max(h[i]!, lv + 0.5);
        h[i] = lv + 0.5 + (land - lv - 0.5) * t * t * (3 - 2 * t);
      }
    });
  }
  // Basin: flattened to its parent's water level.
  if (basin !== null) {
    let lv = -2;
    if (basin.parentKey.startsWith("river:")) {
      const r = byId.get(basin.parentKey.slice(6))!;
      lv = r.level(closestOnPolyline(basin.poly.outer[0]!, r.cl).s);
    } else if (basin.parentKey.startsWith("lake:")) lv = lakes.find((l) => `lake:${l.id}` === basin.parentKey)!.level;
    forNodesIn(g, basin.poly, (i) => { h[i] = lv; kind[i] = 2; });
  }
  // Land stays above 0, sea below; quantize to 0.1 m.
  const heights: number[] = new Array(N);
  for (let i = 0; i < N; i++) heights[i] = kind[i] === 1 ? Math.min(q(h[i]!), -0.1) : kind[i] === 0 ? Math.max(q(h[i]!), 0.3) : q(h[i]!);
  enforceDownhill(g, heights, rivers.map((r) => r.cl));
  if (given !== null) {
    // FR-85: the water spec wins; report how far the caller's terrain had to move.
    let maxChange = 0;
    for (let i = 0; i < N; i++) maxChange = Math.max(maxChange, Math.abs(heights[i]! - given[i]!));
    ctx.log.info("external terrain adjusted to the water spec", { layer: ctx.layer.id, maxChangeM: Math.round(maxChange * 10) / 10 });
  }
  return { cellM: g.cellM, origin: [g.ox, g.oy], cols: g.cols, rows: g.rows, heights };
}

function sampleRaw(g: Grid, h: ArrayLike<number>, p: Vec): number {
  const { idx, w } = stencil(g, p);
  return h[idx[0]]! * w[0] + h[idx[1]]! * w[1] + h[idx[2]]! * w[2] + h[idx[3]]! * w[3];
}

function forNodesIn(g: Grid, poly: Polygon, fn: (i: number) => void): void {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of poly.outer) { minX = Math.min(minX, v[0]); minY = Math.min(minY, v[1]); maxX = Math.max(maxX, v[0]); maxY = Math.max(maxY, v[1]); }
  const c0 = Math.max(0, Math.floor((minX - g.ox) / g.cellM)), c1 = Math.min(g.cols - 1, Math.ceil((maxX - g.ox) / g.cellM));
  const r0 = Math.max(0, Math.floor((minY - g.oy) / g.cellM)), r1 = Math.min(g.rows - 1, Math.ceil((maxY - g.oy) / g.cellM));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * g.cols + c;
    if (pointInPolygon(nodePos(g, i), poly)) fn(i);
  }
}

/** Calls fn for every node within `reach` of the polyline, with its nearest point (distance, arc length). */
function forNodesNear(g: Grid, pl: readonly Vec[], reach: number, fn: (i: number, c: { d: number; s: number }) => void): void {
  // Bucket the segments on a coarse grid so each node only checks nearby segments.
  const B = Math.max(reach, 4 * g.cellM);
  const buckets = new Map<string, number[]>();
  const cum = arcLengths(pl);
  for (let k = 1; k < pl.length; k++) {
    const a = pl[k - 1]!, b = pl[k]!;
    const x0 = Math.floor((Math.min(a[0], b[0]) - reach) / B), x1 = Math.floor((Math.max(a[0], b[0]) + reach) / B);
    const y0 = Math.floor((Math.min(a[1], b[1]) - reach) / B), y1 = Math.floor((Math.max(a[1], b[1]) + reach) / B);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const key = `${x},${y}`;
      let l = buckets.get(key);
      if (l === undefined) buckets.set(key, (l = []));
      l.push(k);
    }
  }
  for (let i = 0; i < g.cols * g.rows; i++) {
    const p = nodePos(g, i);
    const list = buckets.get(`${Math.floor(p[0] / B)},${Math.floor(p[1] / B)}`);
    if (list === undefined) continue;
    let best = { d: Infinity, s: 0 };
    for (const k of list) {
      const a = pl[k - 1]!, b = pl[k]!;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
      const d = Math.sqrt((a[0] + dx * t - p[0]) ** 2 + (a[1] + dy * t - p[1]) ** 2);
      if (d < best.d) best = { d, s: cum[k - 1]! + t * Math.sqrt(l2) };
    }
    if (best.d <= reach) fn(i, best);
  }
}

/**
 * Repair pass that makes INV-W1 hold by construction: walking each centreline downstream at the
 * invariant's sample spacing, any node of a sample's stencil above the previous sample's height is
 * lowered (to the 0.1 m grid, downward). Heights only decrease, so the loop terminates.
 */
export function enforceDownhill(g: Grid, heights: number[], centrelines: readonly (readonly Vec[])[]): void {
  for (let pass = 0; pass < 200; pass++) {
    let changed = false;
    for (const cl of centrelines) {
      const pts = samplePoints(cl, g.cellM);
      let prev = Infinity;
      for (const p of pts) {
        const { idx, w } = stencil(g, p);
        let v = heights[idx[0]]! * w[0] + heights[idx[1]]! * w[1] + heights[idx[2]]! * w[2] + heights[idx[3]]! * w[3];
        if (v > prev) {
          const cap = Math.floor(prev * 10 + 1e-9) / 10;
          for (const k of idx) if (heights[k]! > cap) { heights[k] = cap; changed = true; }
          v = heights[idx[0]]! * w[0] + heights[idx[1]]! * w[1] + heights[idx[2]]! * w[2] + heights[idx[3]]! * w[3];
        }
        prev = v;
      }
    }
    if (!changed) return;
  }
}
