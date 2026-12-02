// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Turns the working graph, blocks and lots into core entities with ids from the allocator, in a fixed
// order: street nodes, street edges, blocks (only those holding a lot, or kept explicitly), lots, then
// the garden lots that cover freed block land (FR-32, amendment 12).
import type { Block, IdAllocator, Lot, StreetEdge, StreetNode } from "@burgwright/core";
import { isSimplePolygon, polygonArea, qPolygon } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";
import { contained, differencePieces, intersection, intersectionArea, union, unionValid } from "../geom2/boolean.ts";
import { L3_MIN_M2, L3_SHARE } from "./invariants.ts";
import type { StreetGraph } from "./graph.ts";
import { coverBlock, touches } from "./lots.ts";
import type { LotOut } from "./lots.ts";

/** Area (m²) a lot may stick out of its cut-down block after quantization (INV-L2 allows 0.5). */
const HOLD_M2 = 0.3;
/** Most area (m²) a lot gives up where rounding pinches it outside its exact-land block (more only if
 *  INV-L3's margin of the block holds it). */
const CLIP_M2 = 2;
/** A part whose free land exceeds this share of INV-L3's tolerance becomes the land of its lots. */
const COVER_TOL_SHARE = 0.8;

/** Distance from p to ring r's boundary. */
function distToRing(p: readonly number[], r: readonly (readonly number[])[]): number {
  let d = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!;
    const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, l2 = dx * dx + dy * dy;
    const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / l2));
    const ex = a[0]! + u * dx - p[0]!, ey = a[1]! + u * dy - p[1]!;
    d = Math.min(d, Math.sqrt(ex * ex + ey * ey));
  }
  return d;
}

export interface LotAttrs {
  use: string;
  density: number;
  storeys?: number;
  tags?: Record<string, string>;
  name?: string;
}

export interface Assembled {
  nodes: StreetNode[];
  edges: StreetEdge[];
  blocks: Block[];
  lots: Lot[];
  nodeId: Map<number, string>;
  edgeId: Map<number, string>;
  blockId: Map<number, string>;
  /** Index into the `lots` argument → emitted lot. */
  lotId: Map<number, string>;
}

export function assemble(
  ids: IdAllocator, layer: string, g: StreetGraph, blocks: readonly Polygon[], lots: readonly LotOut[],
  attrs: (l: LotOut, i: number) => LotAttrs, keepBlocks: ReadonlySet<number> = new Set(),
): Assembled {
  const { nodes, edges, nodeId, edgeId } = g.emit(ids, layer);
  const used = new Set(lots.map((l) => l.block));
  const blockId = new Map<number, string>();
  const outBlocks: Block[] = [];
  // Blocks stay covered (FR-32, INV-L3): each street face keeps the land near and between its lots, and
  // the land its lots leave free goes to them or becomes gardens (coverBlock); a face with no lot is no
  // block. Kept blocks (plaza, church) are emitted as they are.
  const byBlock = new Map<number, number[]>();
  lots.forEach((l, i) => void (byBlock.get(l.block) ?? byBlock.set(l.block, []).get(l.block)!).push(i));
  const lotBlock: string[] = [];
  const lotPoly: Polygon[] = lots.map((l) => l.poly);
  const gardens: { poly: Polygon; edge: number; block: string; nb: number; sh: readonly (readonly [number, number])[] }[] = [];
  /** INV-L3 on the 0.1 m grid, with a margin: the part's free land is within COVER_TOL_SHARE of the tolerance. */
  const covered = (area: Polygon, held: readonly Polygon[]): boolean => {
    const qa = qPolygon(area), A = polygonArea(qa);
    let c = 0;
    for (const p of held) { const qp = qPolygon(p); c += contained(qp, qa) ? polygonArea(qp) : intersectionArea(qp, qa); }
    return A - c <= COVER_TOL_SHARE * Math.max(L3_MIN_M2, L3_SHARE * A);
  };
  /**
   * Emits face i's lots `ls` and gardens `gs` (polygons `held0`, lots first; empty: the lots' current
   * polygons) on blocks that are exactly their land (unionValid), one block per piece; false, with
   * nothing emitted, if some lot or garden fits no piece.
   */
  const emitCovered = (i: number, ls: readonly number[], gs: readonly { poly: Polygon; edge: number; nb: number; sh: readonly (readonly [number, number])[] }[], held0: readonly Polygon[]): boolean => {
    const held = (held0.length > 0 ? held0 : ls.map((k) => lotPoly[k]!)).map((p) => qPolygon(p));
    if (held.length === 0) return false;
    const pieces = unionValid(held);
    if (pieces.length === 0) return false;
    const fitsIn = (qp: Polygon, x: Polygon): boolean => contained(qp, x) || polygonArea(qp) - intersectionArea(qp, x) <= HOLD_M2;
    const at = held.map((qp) => pieces.findIndex((x) => fitsIn(qp, x)));
    // Rounding a vertex where lot edges cross can leave a lot a little outside its piece: the piece takes it
    // in; if it cannot (the rounding pinches the same bit off again, baroque-residenz s2), the lot gives up
    // the bit outside the piece, which is cut out with the slivers (FR-32).
    const gs2 = gs.map((x) => ({ ...x }));
    const setHeld = (t: number, p: Polygon): void => {
      held[t] = p;
      if (t < ls.length) lotPoly[ls[t]!] = p; else gs2[t - ls.length]!.poly = p;
    };
    const clipped = new Set<number>();
    for (let t = 0; t < held.length; t++) {
      if (at[t]! >= 0) continue;
      let k = -1, best = 0;
      pieces.forEach((x, j) => { const a = intersectionArea(held[t]!, x); if (a > best) { best = a; k = j; } });
      if (k < 0 || polygonArea(held[t]!) - best > CLIP_M2) return false;
      const grownP = unionValid([pieces[k]!, held[t]!]);
      if (grownP.length === 1) {
        const at2 = at.map((x, u) => (x === k || u === t ? (fitsIn(held[u]!, grownP[0]!) ? k : -2) : x));
        if (!at2.some((x) => x === -2)) {
          pieces[k] = grownP[0]!;
          at.splice(0, at.length, ...at2);
          continue;
        }
      }
      // The pinch can split the lot: it keeps its largest part, and the rest (free land of the piece, which
      // the neighbours may take below) must stay within the INV-L3 margin of the piece.
      const cut = intersection(held[t]!, pieces[k]!).map((p) => qPolygon(p)).filter((p) => isSimplePolygon(p)).sort((x, y) => polygonArea(y) - polygonArea(x));
      // It keeps its frontage (INV-06): the largest part still on its street (city s16).
      const front = g.edges[t < ls.length ? lots[ls[t]!]!.edge : gs[t - ls.length]!.edge]!;
      const c = cut.find((p) => touches(front, p)) ?? null;
      const PA = polygonArea(pieces[k]!);
      const rest = c === null ? Infinity : polygonArea(held[t]!) - polygonArea(c);
      if (c === null || rest > Math.max(CLIP_M2, COVER_TOL_SHARE * Math.max(L3_MIN_M2, L3_SHARE * PA)) || !fitsIn(c, pieces[k]!)) return false;
      held[t] = c;
      clipped.add(t);
      at[t] = k;
    }
    // Free land left inside a piece (a hole too thin to keep: its land fills back in) goes to the lot
    // or garden sharing most of its edge, if that keeps the lot one simple piece clear of the others.
    for (const t of clipped) setHeld(t, held[t]!);
    /** Gives the free land of `area` to the lots holding it (see above); true if `area` is then covered. */
    const fillFree = (area: Polygon, mine: readonly number[]): boolean => {
      if (covered(area, mine.map((t) => held[t]!))) return true;
      const free = differencePieces(area, mine.map((t) => held[t]!)).filter((f) => polygonArea(f) >= 0.2).sort((x, y) => polygonArea(y) - polygonArea(x));
      for (const f of free) {
        const near = (t: number): number => f.outer.reduce((c, v) => c + (distToRing(v, held[t]!.outer) <= 0.15 ? 1 : 0), 0);
        const cands = mine.map((t) => ({ t, n: near(t) })).filter((x) => x.n >= 2).sort((x, y) => y.n - x.n || x.t - y.t);
        for (const { t } of cands) {
          const u = unionValid([held[t]!, qPolygon(f)]);
          if (u.length !== 1 || u[0]!.holes !== undefined || polygonArea(u[0]!) < polygonArea(held[t]!) - 0.1) continue;
          const g2 = u[0]!;
          if (!fitsIn(g2, area) || mine.some((o) => o !== t && intersectionArea(g2, held[o]!) > 0.4)) continue;
          setHeld(t, g2);
          break;
        }
      }
      return covered(area, mine.map((t) => held[t]!));
    };
    pieces.forEach((area, k) => {
      const mine = held.map((_, t) => t).filter((t) => at[t] === k);
      if (covered(area, mine.map((t) => held[t]!))) return;
      // The union can fill the ends of a thin gap between lots (a crack) and keep its middle as a hole: the
      // free ends then cannot go to a lot without the hole. First try the piece without its holes; if its lots
      // then cover it, the gap was given to them and the piece is kept whole (baroque-residenz s9, Step 23k).
      if (area.holes !== undefined) {
        const before = mine.map((t) => held[t]!);
        const solid: Polygon = { outer: area.outer };
        // (Not if another piece lies in a hole: the blocks would overlap.)
        if (!pieces.some((x, j) => j !== k && contained(x, solid))) {
          if (fillFree(solid, mine)) { pieces[k] = solid; return; }
          mine.forEach((t, j) => setHeld(t, before[j]!));
        }
      }
      fillFree(area, mine);
    });
    let first = true;
    pieces.forEach((area, k) => {
      const mineL = ls.filter((_, t) => at[t] === k);
      const mineG = gs2.filter((_, t) => at[ls.length + t] === k);
      if (mineL.length === 0 && mineG.length === 0) return;
      const id = ids.next("blocks");
      if (first && !blockId.has(i)) blockId.set(i, id);
      first = false;
      outBlocks.push({ id, layer, origin: "generated", area });
      for (const t of mineL) lotBlock[t] = id;
      for (const x of mineG) gardens.push({ ...x, block: id });
    });
    return true;
  };
  blocks.forEach((b, i) => {
    if (!used.has(i) && !keepBlocks.has(i)) return;
    const mine = byBlock.get(i) ?? [];
    if (keepBlocks.has(i)) {
      const id = ids.next("blocks");
      blockId.set(i, id);
      for (const k of mine) lotBlock[k] = id;
      outBlocks.push({ id, layer, origin: "generated", area: b });
      return;
    }
    const cv = coverBlock(g, b, mine.map((k) => lots[k]!));
    // INV-L2 on the 0.1 m grid the model stores: if a cut-down block no longer holds one of its lots or
    // gardens (a slit cut along a lot's side, river-village P150 s2), the face stays whole, uncovered.
    // One quantized copy per block area: contained() then reuses its PolyIndex (cached per object).
    const qAreas = new Map<Polygon, Polygon>();
    const holds = (area: Polygon, p: Polygon): boolean => {
      let qa = qAreas.get(area);
      if (qa === undefined) qAreas.set(area, (qa = qPolygon(area)));
      const qp = qPolygon(p);
      return contained(qp, qa) || polygonArea(qp) - intersectionArea(qp, qa) <= HOLD_M2;
    };
    // A part that rounding leaves a lot sticking out of first takes in the bits that stick out.
    const fits = cv.parts.every((pt) => {
      const held = [...pt.lots.map((j) => cv.polys[j]!), ...pt.gardens.map((gi) => cv.gardens[gi]!.poly)];
      const out = held.filter((p) => !holds(pt.area, p));
      if (out.length === 0) return true;
      const u = union(qPolygon(pt.area), ...out.map((p) => qPolygon(p)));
      if (u.length !== 1 || !isSimplePolygon(u[0]!) || !held.every((p) => holds(u[0]!, p))) return false;
      pt.area = u[0]!;
      return true;
    });
    if (!fits) {
      // The face cannot be cut down part by part: its blocks are the land of its lots (FR-32), else it stays whole.
      if (!emitCovered(i, mine, [], [])) {
        const id = ids.next("blocks");
        blockId.set(i, id);
        for (const k of mine) lotBlock[k] = id;
        outBlocks.push({ id, layer, origin: "generated", area: b });
      }
      return;
    }
    for (const part of cv.parts) {
      const ls = part.lots.map((j) => mine[j]!);
      for (const j of part.lots) lotPoly[mine[j]!] = cv.polys[j]!;
      const gs = part.gardens.map((gi) => ({ poly: cv.gardens[gi]!.poly, edge: cv.gardens[gi]!.edge, nb: cv.gardens[gi]!.nb >= 0 ? mine[cv.gardens[gi]!.nb]! : -1, sh: cv.gardens[gi]!.sh.map(([j, l]) => [mine[j]!, l] as const) }));
      const held = [...ls.map((k) => lotPoly[k]!), ...gs.map((x) => x.poly)];
      // Free land the cover rules left in the part (slivers they could not cut out) is cut out now, on the
      // 0.1 m grid the model stores: the part becomes the land of its lots and gardens (FR-32, INV-L3).
      if (!covered(part.area, held) && emitCovered(i, ls, gs, held)) continue;
      const id = ids.next("blocks");
      if (!blockId.has(i)) blockId.set(i, id);
      outBlocks.push({ id, layer, origin: "generated", area: part.area });
      for (const k of ls) lotBlock[k] = id;
      for (const x of gs) gardens.push({ ...x, block: id });
    }
    // A lot no part holds (it lay outside every piece of the face) gets its own land as block, else the face.
    const lost = mine.filter((k) => lotBlock[k] === undefined);
    if (lost.length > 0 && !emitCovered(i, lost, [], [])) {
      const id = ids.next("blocks");
      outBlocks.push({ id, layer, origin: "generated", area: b });
      for (const k of lost) lotBlock[k] = id;
      if (!blockId.has(i)) blockId.set(i, id);
    }
  });
  const outLots: Lot[] = [];
  const lotId = new Map<number, string>();
  // A garden beside shanty lots is part of the shanty (FR-37: informal land lines the approach roads): it is
  // informal when informal lots hold most of the boundary it shares with lots (Step 23v: a road-long garden
  // along a shanty row also touching one formal lot at its end is shanty land; city s14).
  const informal = new Set<number>();
  const informalGarden = (gd: { nb: number; sh: readonly (readonly [number, number])[] }): boolean => {
    let all = 0, inf = 0;
    for (const [j, l] of gd.sh) { all += l; if (informal.has(j)) inf += l; }
    return all > 0 ? inf > all / 2 : informal.has(gd.nb);
  };
  lots.forEach((l, i) => {
    const front = edgeId.get(l.edge);
    if (front === undefined) throw new Error(`assemble: lot ${i} fronts a dead edge ${l.edge}`);
    const a = attrs(l, i);
    const id = ids.next("lots");
    lotId.set(i, id);
    const lot: Lot = { id, layer, origin: "generated", area: lotPoly[i]!, block: lotBlock[i]!, frontage: front, use: a.use, buildings: "derived", density: Math.round(a.density * 100) / 100 };
    if (a.storeys !== undefined) lot.storeys = a.storeys;
    if (a.tags !== undefined) lot.tags = a.tags;
    if (a.name !== undefined) lot.name = a.name;
    outLots.push(lot);
    if (a.tags?.["informal"] === "1") informal.add(i);
  });
  for (const gd of gardens) {
    const front = edgeId.get(gd.edge);
    if (front === undefined) continue;
    outLots.push({ id: ids.next("lots"), layer, origin: "generated", area: gd.poly, block: gd.block, frontage: front, use: "yard", buildings: "derived", density: 0, tags: informalGarden(gd) ? { garden: "1", informal: "1" } : { garden: "1" } });
  }
  return { nodes, edges, blocks: outBlocks, lots: outLots, nodeId, edgeId, blockId, lotId };
}
