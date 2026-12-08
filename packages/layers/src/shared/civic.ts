// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Civic buildings (M2 §6.5.6, FR-42): the culture profile's civic rules, applied in list order. Each takes
// 1-3 adjacent lots on one frontage (merged into their convex hull when more than one) with a footprint.
import { areaCentroid, dist, polygonArea, qPolygon, polygonsOverlap, polylineIntersectsPolygonInterior } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import type { Rng } from "@burgwright/core";
import { convexHull } from "../geom2/util.ts";
import { contained, difference, intersectionArea } from "../geom2/boolean.ts";
import { segDist } from "./replot.ts";
import { WEALTH_MERCHANT } from "../tuning.ts";
import type { CultureProfile } from "../culture/index.ts";
import type { StreetGraph } from "./graph.ts";
import { footprintIn } from "./landmarks.ts";
import type { LotOut } from "./lots.ts";
import type { Site } from "./site.ts";

export type CivicRule = CultureProfile["civic"][number];
export interface CivicPlacement { rule: CivicRule; name: string; poly: Polygon; footprint: Polygon; from: LotOut[]; edge: number; block: number;
  /** Land of the one lot left over when the site was cut out of it (a quay lot too big for the rule): becomes yard. */
  rest?: Polygon[] }

export interface CivicInput {
  g: StreetGraph;
  site: Site;
  culture: CultureProfile;
  population: number;
  port: boolean;
  majorWorship: Vec | null;
  mint: boolean;
  market: Vec;
  /** Lots a civic site may take (strip lots with no market or parish use). */
  free: readonly LotOut[];
  others: readonly Polygon[];
  blocks: readonly Polygon[];
  /** Gate positions (walled) or approach entry points (unwalled). */
  gates: readonly Vec[];
  isCore(p: Vec): boolean;
  rho(p: Vec): number;
  rng: Rng;
  skip(rule: CivicRule, why: string): void;
}

const AREA_SLACK = 0.75;
const RICH = WEALTH_MERCHANT;

export function placeCivic(inp: CivicInput): CivicPlacement[] {
  const { g, site } = inp;
  const out: CivicPlacement[] = [];
  const taken = new Set<LotOut>();
  const cent = new Map(inp.free.map((l) => [l, areaCentroid(l.poly)] as const));
  const paths = g.live().map((e) => e.path);
  const waterCut = site.waterCut();

  const build = (seed: LotOut, area: [number, number]): { poly: Polygon; from: LotOut[] } | null => {
    const sc = cent.get(seed)!;
    const mates = inp.free.filter((l) => !taken.has(l) && l !== seed && l.block === seed.block && l.edge === seed.edge && dist(cent.get(l)!, sc) <= 60)
      .sort((a, b) => dist(cent.get(a)!, sc) - dist(cent.get(b)!, sc));
    const from = [seed];
    for (let k = 0; ; k++) {
      const poly: Polygon = from.length === 1 ? seed.poly : { outer: convexHull(from.flatMap((l) => l.poly.outer)) };
      const a = polygonArea(poly);
      if (a >= area[0] * AREA_SLACK) {
        if (a > area[1] * 1.3) return null;
        if (from.length === 1) return { poly, from };
        const fromSet = new Set(from);
        if (intersectionArea(inp.blocks[seed.block]!, poly) < a - 0.05) return null;
        if (inp.others.some((o) => polygonsOverlap(o, poly) && intersectionArea(o, poly) > 0.2)) return null;
        if (inp.free.some((l) => !fromSet.has(l) && polygonsOverlap(l.poly, poly) && intersectionArea(l.poly, poly) > 0.2)) return null;
        if (waterCut.some((w) => polygonsOverlap(w, poly) && intersectionArea(w, poly) > 0.05)) return null;
        if (paths.some((p) => polylineIntersectsPolygonInterior(p, poly))) return null;
        return { poly, from };
      }
      if (from.length >= 3 || mates[k] === undefined) return null;
      from.push(mates[k]!);
    }
  };

  const byDist = (pt: Vec, within: number): LotOut[] =>
    inp.free.filter((l) => dist(cent.get(l)!, pt) <= within).sort((a, b) => dist(cent.get(a)!, pt) - dist(cent.get(b)!, pt));
  const nearEdge = (): LotOut[] => inp.free.filter((l) => inp.isCore(cent.get(l)!)).sort((a, b) => Math.abs(1 - inp.rho(cent.get(a)!)) - Math.abs(1 - inp.rho(cent.get(b)!)));
  // The quay path a lot really touches (measured, not l.edge, which can name a quay edge the lot does not reach).
  const quayEdges = Object.values(g.edges).filter((e) => e.role === "quay");
  const quayPath = (l: LotOut): Vec[] | null => {
    const lim = Math.sqrt(polygonArea(l.poly)) / 2 + 2;
    const ring = l.poly.outer;
    let best: Vec[] | null = null, bd = Infinity;
    for (const e of quayEdges) {
      let d = Infinity;
      for (let i = 0; i < ring.length; i++) for (let k = 1; k < e.path.length; k++) d = Math.min(d, segDist(ring[i]!, e.path[k - 1]!, e.path[k]!));
      if (d <= lim && d < bd) { bd = d; best = e.path; }
    }
    return best;
  };
  const candidates = (rule: CivicRule): LotOut[] => {
    switch (rule.site) {
      case "market": return byDist(inp.market, 250);
      case "cathedral": return inp.majorWorship === null ? [] : byDist(inp.majorWorship, 250);
      case "gate": return [...inp.gates.flatMap((p) => byDist(p, 120)), ...nearEdge()];
      case "quay": return inp.free.filter((l) => quayPath(l) !== null).sort((a, b) => dist(cent.get(a)!, inp.market) - dist(cent.get(b)!, inp.market));
      case "edge": return nearEdge();
      case "core": return inp.rng.shuffle(inp.free.filter((l) => inp.isCore(cent.get(l)!)));
    }
  };
  const saints = inp.culture.worship.minor.names.map((n) => /^(.*?)'s /.exec(n)?.[1]).filter((s): s is string => s !== undefined);

  for (const rule of inp.culture.civic) {
    if (inp.population < rule.minPopulation) continue;
    const req = rule.requires ?? [];
    const missing = req.find((r) => (r === "port" ? !inp.port : r === "major-worship" ? inp.majorWorship === null : !inp.mint));
    if (missing !== undefined) continue;
    let done = false;
    // Rich lots (merchant and courtyard houses, FR-40) are the last resort for a civic site.
    const cands = candidates(rule).filter((l) => l.courtyard !== true);
    const order = [...cands.filter((l) => (l.wealth ?? 0) < RICH), ...cands.filter((l) => (l.wealth ?? 0) >= RICH)];
    for (const l of order) {
      if (taken.has(l)) continue;
      const b = build(l, rule.areaM2);
      if (b === null) continue;
      const a = polygonArea(b.poly);
      const w = Math.sqrt(a * 0.6) * 1.4;
      let fp = footprintIn(b.poly, (rule.site === "quay" ? quayPath(l) : null) ?? g.edges[l.edge]!.path, [w, w / 2], 2);
      if (fp === null) {
        // An irregular (waterfront) lot: face each of its longer sides in turn, longest first.
        const ring = b.poly.outer;
        const sides = ring.map((p, i) => [p, ring[(i + 1) % ring.length]!] as [Vec, Vec]).filter(([p, q]) => dist(p, q) >= 8).sort((x, y) => dist(y[0], y[1]) - dist(x[0], x[1]));
        for (const sd of sides) {
          fp = footprintIn(b.poly, sd, [w, w / 2], 2);
          if (fp !== null) break;
        }
      }
      if (fp === null) continue;
      b.from.forEach((x) => taken.add(x));
      const name = rule.name.includes("St X's") && saints.length > 0 ? rule.name.replace("St X's", `${saints[inp.rng.int(0, saints.length - 1)]!}'s`) : rule.name;
      out.push({ rule, name, poly: b.poly, footprint: fp, from: b.from, edge: l.edge, block: l.block });
      done = true;
      break;
    }
    if (!done && rule.site === "quay") {
      // A port never goes without its customhouse: cut a regular lot of the rule's size out of the best quay lot that is too big.
      const target = (rule.areaM2[0] + rule.areaM2[1]) / 2;
      for (const l of cands) {
        if (taken.has(l)) continue;
        const ring = l.poly.outer, n = ring.length, path = quayPath(l) ?? g.edges[l.edge]!.path;
        if (polygonArea(l.poly) < target || l.poly.holes !== undefined) continue;
        let a2 = 0;
        for (let i = 0; i < n; i++) a2 += ring[i]![0] * ring[(i + 1) % n]![1] - ring[(i + 1) % n]![0] * ring[i]![1];
        const sg = a2 > 0 ? 1 : -1;
        const sides = ring.map((p, i) => {
          const q = ring[(i + 1) % n]!, m: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          let d = Infinity;
          for (let k = 1; k < path.length; k++) d = Math.min(d, segDist(m, path[k - 1]!, path[k]!));
          return { p, q, d, len: dist(p, q) };
        }).filter((x) => x.len >= 8);
        if (sides.length === 0) continue;
        const dMin = Math.min(...sides.map((x) => x.d));
        const fs = sides.filter((x) => x.d <= dMin + 0.5).sort((x, y) => y.len - x.len)[0]!;
        const u: Vec = [(fs.q[0] - fs.p[0]) / fs.len, (fs.q[1] - fs.p[1]) / fs.len], nn: Vec = [-u[1] * sg, u[0] * sg];
        let poly: Polygon | undefined;
        const P = (s: number, t: number): Vec => [fs.p[0] + u[0] * s + nn[0] * t, fs.p[1] + u[1] * s + nn[1] * t];
        const ss = ring.map((v) => (v[0] - fs.p[0]) * u[0] + (v[1] - fs.p[1]) * u[1]);
        const sLo = Math.min(...ss), sHi = Math.max(...ss);
        for (const d of [14, 18, 12, 10, 8, 22]) {
          const w = target / d;
          for (const t0 of [0, 2, 4, 6, 8]) for (let off = sLo; off + w <= sHi + 1e-9 && poly === undefined; off += 1.5) {
            const r = qPolygon({ outer: [P(off, t0), P(off + w, t0), P(off + w, t0 + d), P(off, t0 + d)] });
            if (contained(r, l.poly)) poly = r;
          }
          if (poly !== undefined) break;
        }
        if (poly === undefined) continue;
        const fp = footprintIn(poly, path, [Math.sqrt(polygonArea(poly) * 0.6) * 1.4, Math.sqrt(polygonArea(poly) * 0.6) * 0.7], 2);
        if (fp === null) continue;
        taken.add(l);
        out.push({ rule, name: rule.name, poly, footprint: fp, from: [l], edge: l.edge, block: l.block, rest: difference(l.poly, poly).filter((p) => polygonArea(p) >= 1) });
        done = true;
        break;
      }
    }
    if (!done) inp.skip(rule, "no free site");
  }
  return out;
}
