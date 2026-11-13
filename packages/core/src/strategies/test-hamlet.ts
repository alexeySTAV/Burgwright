// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Strategy "test.hamlet" (FR-17): a crossroads, 4–12 lots with frontage, one protected chapel.
// Honours a river from the layers below: the hamlet sits on one bank, the road toward the river
// crosses it on a bridge edge, and no lot touches water. A test fixture, not a real village layout.
import { atan2, cos, sin } from "../math/det.ts";
import { areaCentroid, dist, isCCW, rectContainsPoint } from "../geom/basic.ts";
import { lineRectParams } from "../geom/clip.ts";
import { polygonEdges, polygonsOverlap, polylineIntersectsPolygonInterior, segmentsIntersect } from "../geom/predicates.ts";
import { q, qRing, qVec } from "../geom/quantize.ts";
import type { Polygon, Rect, Vec } from "../geom/types.ts";
import type { LayerContext, LayerStrategy } from "../generate/types.ts";
import type { Block, Landmark, Lot, StreetClass, StreetEdge, StreetNode, WaterBody } from "../model/types.ts";

const MAIN_NAMES = ["High Street", "Mill Road", "Long Street", "Market Way", "Kings Road"];
const CROSS_NAMES = ["Church Lane", "Well Lane", "Green Lane", "Brook Lane", "Back Lane"];
const CHAPEL_NAMES = ["St Mary's Chapel", "St Anne's Chapel", "St Michael's Chapel", "Chapel of St John"];
const USES = ["residential", "residential", "residential", "agricultural", "commercial"];

interface Params {
  lots?: number;
}

const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k];
const unit = (ang: number): Vec => [cos(ang), sin(ang)];
const left = (d: Vec): Vec => [-d[1], d[0]];

/** Parameters t along p + t·d where the segment p→p+L·d crosses the boundary of a polygon, sorted. */
function boundaryHits(p: Vec, d: Vec, L: number, poly: Polygon): number[] {
  const out: number[] = [];
  const e = add(p, d, L);
  for (const [a, b] of polygonEdges(poly)) {
    if (!segmentsIntersect(p, e, a, b)) continue;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const den = d[0] * ey - d[1] * ex;
    if (Math.abs(den) < 1e-12) continue;
    out.push(((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den);
  }
  return out.sort((x, y) => x - y);
}

interface ArmPiece {
  from: number; // node index
  to: number;
  bridgeOver?: string;
  startsAtCentre: boolean;
}

export const testHamlet: LayerStrategy = {
  id: "test.hamlet",
  version: 1,
  kind: "village",
  params: {
    lots: { type: "number", integer: true, min: 4, max: 12, optional: true, doc: "Number of lots (default: random 4–12)." },
  },
  generate(ctx: LayerContext) {
    const p = ctx.layer.params as Params;
    const f = ctx.frame;
    const inner: Rect = { minX: f.minX + 5, minY: f.minY + 5, maxX: f.maxX - 5, maxY: f.maxY - 5 };
    const water: WaterBody[] = Object.keys(ctx.below.water)
      .map((id) => ctx.below.water[id] as WaterBody)
      .filter((w) => w.demolishedBy === undefined);
    const polys: { id: string; poly: Polygon }[] = water.flatMap((w) => w.area.map((poly) => ({ id: w.id, poly })));

    // 1. Crossroads centre and directions.
    const roads = ctx.rng("roads");
    const fc: Vec = [(f.minX + f.maxX) / 2, (f.minY + f.maxY) / 2];
    const river = water.find((w) => w.centreline !== undefined && w.centreline.length >= 2);
    let theta: number;
    let centre: Vec;
    if (river !== undefined) {
      const a = river.centreline![0]!;
      const b = river.centreline![river.centreline!.length - 1]!;
      theta = atan2(b[1] - a[1], b[0] - a[0]);
      const d = unit(theta);
      const n = left(d);
      const t = (fc[0] - a[0]) * d[0] + (fc[1] - a[1]) * d[1];
      const foot = add(a, d, t);
      const off = (river.widthM ?? 20) / 2 + 70;
      const candidates = [1, -1].map((s) => add(foot, n, s * off)).filter((c) => rectContainsPoint(inner, c));
      centre = candidates.length === 0 ? fc : candidates.length === 1 ? candidates[0]! : roads.pick(candidates);
    } else {
      theta = roads.float(0, Math.PI);
      centre = [fc[0] + roads.float(-40, 40), fc[1] + roads.float(-40, 40)];
    }
    centre = qVec(centre);
    const phi = theta + Math.PI / 2 + roads.float(-0.25, 0.25);
    const names = ctx.rng("names");
    const mainName = names.pick(MAIN_NAMES);
    const crossName = names.pick(CROSS_NAMES);
    const arms: { d: Vec; cls: StreetClass; width: number; name: string }[] = [
      { d: unit(theta), cls: "street", width: 6, name: mainName },
      { d: unit(phi), cls: "lane", width: 4, name: crossName },
      { d: unit(theta + Math.PI), cls: "street", width: 6, name: mainName },
      { d: unit(phi + Math.PI), cls: "lane", width: 4, name: crossName },
    ];

    // 2. Street nodes and edges; arms crossing water get a bridge or stop at the bank.
    const nodes: { at: Vec; type: StreetNode["type"] }[] = [{ at: centre, type: "junction" }];
    const pieces: (ArmPiece & { arm: number })[] = [];
    arms.forEach((arm, ai) => {
      const span = lineRectParams(centre, arm.d, inner);
      let len = Math.min(roads.float(150, 230), span === null ? 0 : span[1]);
      const wet = polys
        .map((w) => ({ w, hits: boundaryHits(centre, arm.d, len, w.poly) }))
        .filter((x) => x.hits.length > 0)
        .sort((x, y) => x.hits[0]! - y.hits[0]!)[0];
      if (wet === undefined) {
        if (len < 30) return;
        nodes.push({ at: qVec(add(centre, arm.d, len)), type: span !== null && span[1] - len < 1 ? "frameEdge" : "end" });
        pieces.push({ arm: ai, from: 0, to: nodes.length - 1, startsAtCentre: true });
        return;
      }
      const tIn = wet.hits[0]!;
      const tOut = wet.hits.length >= 2 ? wet.hits[1]! : Infinity;
      if (tOut + 2 + 30 <= len) {
        nodes.push({ at: qVec(add(centre, arm.d, tIn - 2)), type: "bridgeHead" });
        const h1 = nodes.length - 1;
        nodes.push({ at: qVec(add(centre, arm.d, tOut + 2)), type: "bridgeHead" });
        const h2 = nodes.length - 1;
        nodes.push({ at: qVec(add(centre, arm.d, len)), type: "end" });
        pieces.push({ arm: ai, from: 0, to: h1, startsAtCentre: true });
        pieces.push({ arm: ai, from: h1, to: h2, bridgeOver: wet.w.id, startsAtCentre: false });
        pieces.push({ arm: ai, from: h2, to: nodes.length - 1, startsAtCentre: false });
      } else {
        len = tIn - 5;
        if (len < 30) return;
        nodes.push({ at: qVec(add(centre, arm.d, len)), type: "end" });
        pieces.push({ arm: ai, from: 0, to: nodes.length - 1, startsAtCentre: true });
      }
    });
    const nodeEnts: StreetNode[] = nodes.map((n) => ({ id: ctx.ids.next("streetNodes"), layer: ctx.layer.id, origin: "generated", at: n.at, ...(n.type !== undefined ? { type: n.type } : {}) }));
    const edgeEnts: StreetEdge[] = pieces.map((pc) => {
      const arm = arms[pc.arm]!;
      const e: StreetEdge = {
        id: ctx.ids.next("streetEdges"), layer: ctx.layer.id, origin: "generated",
        from: nodeEnts[pc.from]!.id, to: nodeEnts[pc.to]!.id, class: arm.cls,
        path: [nodes[pc.from]!.at, nodes[pc.to]!.at], widthM: arm.width, name: arm.name,
      };
      if (pc.bridgeOver !== undefined) e.crossing = { type: "bridge", over: pc.bridgeOver };
      return e;
    });

    // 3. Lot slots along every non-bridge edge, both sides; accept non-conflicting ones.
    const lotsRng = ctx.rng("lots");
    const want = p.lots ?? lotsRng.int(4, 12);
    type Slot = { edge: number; side: 1 | -1; s: number; wid: number; poly: Polygon };
    const slots: Slot[] = [];
    pieces.forEach((pc, ei) => {
      if (pc.bridgeOver !== undefined) return;
      const a = nodes[pc.from]!.at;
      const b = nodes[pc.to]!.at;
      const len = dist(a, b);
      const d: Vec = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const half = arms[pc.arm]!.width / 2 + 0.5;
      for (const side of [1, -1] as const) {
        const n: Vec = [left(d)[0] * side, left(d)[1] * side];
        let s = pc.startsAtCentre ? 50 : 10;
        for (;;) {
          const wid = lotsRng.float(14, 22);
          const depth = lotsRng.float(25, 40);
          if (s + wid > len - 5) break;
          const p0 = add(add(a, d, s), n, half);
          const p1 = add(add(a, d, s + wid), n, half);
          let ring = qRing([p0, p1, add(p1, n, depth), add(p0, n, depth)]);
          if (!isCCW(ring)) ring = ring.reverse();
          slots.push({ edge: ei, side, s, wid, poly: { outer: ring } });
          s += wid + lotsRng.float(2, 6);
        }
      }
    });
    const accepted: Slot[] = [];
    for (const slot of lotsRng.shuffle(slots)) {
      if (accepted.length >= want) break;
      if (!slot.poly.outer.every((v) => rectContainsPoint(f, v))) continue;
      if (polys.some((w) => polygonsOverlap(slot.poly, w.poly))) continue;
      if (edgeEnts.some((e) => polylineIntersectsPolygonInterior(e.path, slot.poly))) continue;
      if (accepted.some((o) => polygonsOverlap(slot.poly, o.poly))) continue;
      accepted.push(slot);
    }
    accepted.sort((x, y) => x.edge - y.edge || y.side - x.side || x.s - y.s);

    // 4. Blocks: one per (edge, side) run of lots, or one per lot if the run's hull touches water.
    const blocks: Block[] = [];
    const blockOf = new Map<Slot, string>();
    const groups = new Map<string, Slot[]>();
    for (const s of accepted) {
      const k = `${s.edge}:${s.side}`;
      const g = groups.get(k);
      if (g === undefined) groups.set(k, [s]);
      else g.push(s);
    }
    for (const k of [...groups.keys()].sort()) {
      const g = groups.get(k)!;
      const first = g[0]!.poly.outer;
      const last = g[g.length - 1]!.poly.outer;
      // Corners of a lot ring are [front-start, front-end, back-end, back-start] up to orientation;
      // the run's hull is spanned by the extreme corners along the edge.
      const hull = runHull(first, last);
      const hullOk = hull !== null && !polys.some((w) => polygonsOverlap(hull, w.poly)) && !edgeEnts.some((e) => polylineIntersectsPolygonInterior(e.path, hull));
      if (hullOk) {
        const id = ctx.ids.next("blocks");
        blocks.push({ id, layer: ctx.layer.id, origin: "generated", area: hull });
        for (const s of g) blockOf.set(s, id);
      } else {
        for (const s of g) {
          const id = ctx.ids.next("blocks");
          blocks.push({ id, layer: ctx.layer.id, origin: "generated", area: s.poly });
          blockOf.set(s, id);
        }
      }
    }

    // 5. Lots; the one nearest the crossroads hosts the protected chapel.
    let chapelSlot = accepted[0];
    for (const s of accepted) {
      if (dist(areaCentroid(s.poly), centre) < dist(areaCentroid(chapelSlot!.poly), centre)) chapelSlot = s;
    }
    const lots: Lot[] = accepted.map((s) => {
      const lot: Lot = {
        id: ctx.ids.next("lots"), layer: ctx.layer.id, origin: "generated", area: s.poly,
        block: blockOf.get(s)!, frontage: edgeEnts[s.edge]!.id,
        use: s === chapelSlot ? "religious" : lotsRng.pick(USES),
        buildings: "derived",
        density: q(lotsRng.float(0.3, 0.8)),
        storeys: s === chapelSlot ? 1 : lotsRng.int(1, 2),
      };
      return lot;
    });
    const landmarks: Landmark[] = [];
    if (chapelSlot !== undefined) {
      const lot = lots[accepted.indexOf(chapelSlot)]!;
      landmarks.push({
        id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: "chapel",
        name: ctx.rng("chapel").pick(CHAPEL_NAMES), at: qVec(areaCentroid(lot.area)), lot: lot.id, protected: true,
      });
    }
    ctx.log.debug("test.hamlet generated", { nodes: nodeEnts.length, edges: edgeEnts.length, lots: lots.length, wanted: want });
    return {
      entities: { streetNodes: nodeEnts, streetEdges: edgeEnts, blocks, lots, landmarks },
      demolish: [],
    };
  },
};

/** The quadrilateral spanning the first and last lot of a run (both rings CCW, same orientation). */
function runHull(first: Vec[], last: Vec[]): Polygon | null {
  // Each slot ring was built as [p0, p1, p1+n·depth, p0+n·depth] and maybe reversed to CCW.
  // Take the corner set and build the hull of the 8 points (convex, all lots lie on one strip).
  const pts = [...first, ...last];
  const hull = convexHull(pts);
  return hull.length >= 3 ? { outer: hull } : null;
}

/** Monotone-chain convex hull, CCW, no collinear points. */
function convexHull(points: Vec[]): Vec[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Vec, a: Vec, b: Vec): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Vec[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Vec[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

