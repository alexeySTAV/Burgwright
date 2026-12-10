// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Turns the working graph, blocks and lots into core entities with ids from the allocator, in a fixed
// order: street nodes, street edges, blocks (only those holding a lot, or kept explicitly), lots, then
// the garden lots that cover freed block land (FR-32, amendment 12).
import { HAIR_HULL_MIN, hullRatio } from "./landfirst/plots.ts";
import { canHostBuilding } from "@burgwright/core";
import type { Block, IdAllocator, Lot, StreetEdge, StreetNode } from "@burgwright/core";
import { dist, distPolylineRing, isSimplePolygon, pointStrictlyInPolygon, polygonArea, qPolygon } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { contained, differencePieces, intersection, intersectionArea, union, unionValid } from "../geom2/boolean.ts";
import { L3_MIN_M2, L3_SHARE } from "./invariants.ts";
import type { StreetGraph } from "./graph.ts";
import { coverBlock, touches } from "./lots.ts";
import { grow, sausage, shrink } from "../geom2/buffer.ts";
import { edt2, fillPolys, INF } from "./outline.ts";
import type { Grid } from "./outline.ts";
import type { LotOut } from "./lots.ts";
import { segDist } from "./lots.ts";

const FRONT_TOL_M = 1.2, FRONT_MIN_M = 3;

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
  inside: { area: Polygon; exclude: readonly Polygon[] } | null = null,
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
  const doFace = (b: Polygon, i: number): void => {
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
  };
  /** Face index → its emitted blocks (outBlocks[from, to)). */
  const faceSpan = new Map<number, readonly [number, number]>();
  blocks.forEach((b, i) => {
    const n0 = outBlocks.length;
    doFace(b, i);
    faceSpan.set(i, [n0, outBlocks.length]);
  });
  // Intra-mural gardens (FR-33, Amendment 19): land inside the wall that no block holds (a face with no lot,
  // or the part of a face between its outermost lots and the wall) becomes blocks of `yard` lots tagged
  // `garden=1, orchard=1`, one per hole-free piece that fronts a street of the face.
  const orchards: { poly: Polygon; edge: number; block: string; blk: Block }[] = [];
  if (inside !== null) {
    let back: Polygon[] = [];
    const ia = qPolygon(inside.area);
    const ib = bboxOf(ia.outer);
    // Lots may stick out of their blocks by rounding (≤ 0.5 m², INV-L2): they are cut out too.
    const exclQ = inside.exclude.map((p) => qPolygon(p));
    const exclSet = new Set(exclQ);
    // Lots and gardens lie in their blocks (up to INV-L2's rounding, which `fit` re-cuts), so the blocks stand for them: far fewer clip operands.
    const taken = [...outBlocks.map((b) => b.area as Polygon), ...exclQ];
    const takenBox = taken.map((p) => bboxOf(p.outer));
    const openRing = (p: Polygon, cut: readonly Polygon[]): Polygon => {
      // Opened (shrunk, regrown), then kept inside the original so it can only lose land: no new overlap.
      const op = shrink(p, ORCHARD_OPEN_M).flatMap((x) => grow([x], ORCHARD_OPEN_M)).flatMap((x) => intersection(x, p));
      if (op.length !== 1 || (op[0]!.holes?.length ?? 0) > 0 || polygonArea(op[0]!) < 0.98 * polygonArea(p)) return p;
      const oq = qPolygon(op[0]!);
      return isSimplePolygon(oq) && !cut.some((t) => boxesMeet(boxOfP(t), boxOfP(oq)) && mayOverlap(oq, boxOfP(oq), t) && intersectionArea(oq, t) > ORCHARD_OVERLAP_M2) ? oq : p;
    };
    const fit = (raw: Polygon, cut: readonly Polygon[]): Polygon | null => {
      let piece: Polygon | null = qPolygon(raw);
      // Rounding to the 0.1 m grid can leave a piece over a neighbour (INV-L1/L2 allow 0.5 m²): it is cut again with a
      // growing margin (the neighbours clipped to a window round the piece first, so a whole face is never buffered), else dropped.
      for (let t = 0; piece !== null; t++) {
        const pq: Polygon = piece;
        const qb = bboxOf(pq.outer);
        const over = cut.filter((c) => boxesMeet(boxOfP(c), qb) && mayOverlap(pq, qb, c) && intersectionArea(pq, c) > ORCHARD_OVERLAP_M2);
        if (over.length === 0) break;
        if (t === ORCHARD_CUT_MARGINS_M.length) { piece = null; break; }
        const m = ORCHARD_CUT_MARGINS_M[t]!;
        const win: Polygon = { outer: [[qb.x0 - 2, qb.y0 - 2], [qb.x1 + 2, qb.y0 - 2], [qb.x1 + 2, qb.y1 + 2], [qb.x0 - 2, qb.y1 + 2]] };
        const near = m === 0 ? over : grow(over.flatMap((c) => intersection(c, win)), m);
        const again = differencePieces(pq, near).map((x) => qPolygon(x)).sort((x, y) => polygonArea(y) - polygonArea(x));
        piece = again.length > 0 ? again[0]! : null;
      }
      return piece === null ? null : openRing(piece, cut);
    };
    const place = (raw: Polygon, cut: readonly Polygon[]): void => {
      const piece = fit(raw, cut);
      if (piece === null) return;
      const A = polygonArea(piece);
      if (A < ORCHARD_MIN_M2 || !isSimplePolygon(piece) || (2 * A) / ringLength(piece.outer) < ORCHARD_THIN_M) return;
      const e = frontOf(g, piece);
      if (e === null) { back.push(piece); return; }
      const id = ids.next("blocks");
      const blk: Block = { id, layer, origin: "generated", area: piece };
      outBlocks.push(blk);
      orchards.push({ poly: piece, edge: e, block: id, blk });
    };
    const faces: Polygon[] = [];
    blocks.forEach((b, i) => {
      if (keepBlocks.has(i)) return;
      const bb = bboxOf(b.outer);
      if (!boxesMeet(bb, ib)) return;
      faces.push(b);
      const qb = qPolygon(b);
      const whole = contained(qb, ia);
      if (whole) {
        // Most faces lie inside the wall and are their lots' land: skip them without a clipper call.
        const [f0, f1] = faceSpan.get(i)!;
        let held = 0;
        for (let k = f0; k < f1; k++) held += polygonArea(outBlocks[k]!.area as Polygon);
        if (polygonArea(qb) - held < ORCHARD_MIN_M2) return;
      }
      for (const piece0 of whole ? [qb] : intersection(qb, ia)) {
        const pb = bboxOf(piece0.outer);
        const cutF = taken.filter((_, k) => boxesMeet(takenBox[k]!, pb));
        for (const raw of differencePieces(piece0, cutF)) place(raw, cutF);
      }
    });
    // Land inside the wall in no face (a face reaching the frame keeps only lot depth from its streets, FR-32):
    // the wall interior minus faces, carriageways, water and everything already held.
    {
      // Found on a raster first (land over REST_GAP_M from every face and water cell), then cut exactly in a window round each find.
      const s0 = 4;
      const grid: Grid = { x0: ib.x0 - 2 * s0, y0: ib.y0 - 2 * s0, nx: Math.ceil((ib.x1 - ib.x0) / s0) + 4, ny: Math.ceil((ib.y1 - ib.y0) / s0) + 4, s: s0 };
      const held = new Uint8Array(grid.nx * grid.ny);
      fillPolys(held, grid, [...faces, ...exclQ]);
      const inW = new Uint8Array(held.length);
      fillPolys(inW, grid, [ia]);
      const f = new Float64Array(held.length);
      for (let k = 0; k < f.length; k++) f[k] = held[k] === 1 || inW[k] === 0 ? 0 : INF;
      edt2(f, grid.nx, grid.ny);
      const g2 = (REST_GAP_M / s0) ** 2;
      const wins: Box[] = [];
      for (let k = 0; k < f.length; k++) {
        if (f[k]! <= g2) continue;
        const x = grid.x0 + ((k % grid.nx) + 0.5) * s0, y = grid.y0 + (Math.floor(k / grid.nx) + 0.5) * s0;
        const hit = wins.find((w) => x >= w.x0 - REST_WIN_M && x <= w.x1 + REST_WIN_M && y >= w.y0 - REST_WIN_M && y <= w.y1 + REST_WIN_M);
        if (hit !== undefined) { hit.x0 = Math.min(hit.x0, x); hit.x1 = Math.max(hit.x1, x); hit.y0 = Math.min(hit.y0, y); hit.y1 = Math.max(hit.y1, y); } else wins.push({ x0: x, y0: y, x1: x, y1: y });
      }
      // Grown windows that meet are merged, so the windows are disjoint and no land is cut twice.
      let grownW = wins.map((w0): Box => ({ x0: w0.x0 - REST_WIN_M, y0: w0.y0 - REST_WIN_M, x1: w0.x1 + REST_WIN_M, y1: w0.y1 + REST_WIN_M }));
      for (let merged = true; merged;) {
        merged = false;
        const out: Box[] = [];
        for (const w of grownW) {
          const o = out.find((x) => boxesMeet(x, w));
          if (o === undefined) { out.push({ ...w }); continue; }
          o.x0 = Math.min(o.x0, w.x0); o.y0 = Math.min(o.y0, w.y0); o.x1 = Math.max(o.x1, w.x1); o.y1 = Math.max(o.y1, w.y1);
          merged = true;
        }
        grownW = out;
      }
      const live = g.live();
      const now = [...taken, ...orchards.map((o) => o.poly)];
      const nOrch = orchards.length;
      for (const w of grownW) {
        const box: Polygon = { outer: [[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.y1], [w.x0, w.y1]] };
        const streets = live.filter((e) => boxesMeet(bboxOf(e.path), w)).flatMap((e) => sausage(e.path, e.width / 2, 0.15));
        const cut = [...faces, ...now].filter((p) => boxesMeet(boxOfP(p), w));
        for (const area of intersection(box, ia)) for (const raw of differencePieces(area, [...cut, ...streets])) {
          const rb = bboxOf(raw.outer);
          // Orchards this pass placed count too: `fit` may move a shared vertex of an earlier piece (Step 28e3, city s2).
          place(raw, [...cut, ...orchards.slice(nOrch).map((o) => o.poly)].filter((p) => boxesMeet(boxOfP(p), rb)));
        }
      }
    }
    // A piece with no street (behind the outermost lots, against the wall) joins the garden beside it — an
    // intra-mural one, else a garden of the face — and that garden's block grows with it.
    const blockById = new Map(outBlocks.map((b) => [b.id, b]));
    type Host = { poly: Polygon; blk: Block; set: (p: Polygon) => void; orchard: boolean };
    const gardenHosts: Host[] = [
      ...orchards.map((o) => ({ poly: o.poly, blk: o.blk, set: (p: Polygon): void => { o.poly = p; }, orchard: true })),
      ...gardens.map((x) => ({ poly: x.poly, blk: blockById.get(x.block)!, set: (p: Polygon): void => { x.poly = p; }, orchard: false })),
    ];
    // Failing a garden, the lot sharing most boundary takes it as back land (FR-32: land without frontage goes to the lots around it).
    const lotHosts: Host[] = [];
    lots.forEach((l, k) => {
      const b = blockById.get(lotBlock[k] ?? "");
      if (b === undefined || keepBlocks.has(l.block) || l.maxM2 !== undefined) return;
      lotHosts.push({ poly: lotPoly[k]!, blk: b, set: (p: Polygon): void => { lotPoly[k] = p; }, orchard: false });
    });
    const shared = (h: Polygon, p: Polygon): number => p.outer.filter((v) => distPolylineRing([v as Vec, v as Vec], h.outer) < ORCHARD_BRIDGE_M + 0.1).length;
    for (const tier of [gardenHosts, lotHosts]) for (let round = 0; round < 4 && back.length > 0; round++) {
      const left: Polygon[] = [];
      for (const p of back) {
        const pb = bboxOf(p.outer);
        let done = false;
        const cands = tier.filter((h) => boxesMeet(boxOfP(h.poly), pb)).map((h) => ({ h, n: shared(h.poly, p) })).filter((c) => c.n >= 1).sort((a, b) => b.n - a.n);
        for (const { h } of cands) {
          // Rounding leaves hair gaps (≤ 0.3 m) between the piece and its neighbours: it is grown across them, then cut back off the others.
          const others = [...outBlocks.map((x) => x.area as Polygon), ...lotPoly, ...gardens.map((x) => x.poly), ...orchards.map((o) => o.poly), ...exclQ].filter((t) => t !== h.poly && t !== h.blk.area && boxesMeet(boxOfP(t), { x0: pb.x0 - 1, y0: pb.y0 - 1, x1: pb.x1 + 1, y1: pb.y1 + 1 }) && (exclSet.has(t) || !(boxesMeet(boxOfP(t), boxOfP(h.poly)) && mayOverlap(h.poly, boxOfP(h.poly), t) && intersectionArea(h.poly, t) > ORCHARD_OVERLAP_M2)));
          const u = union(h.poly, ...grow([p], ORCHARD_BRIDGE_M));
          if (u.length !== 1) continue;
          const uc = differencePieces(u[0]!, others).sort((x, y) => polygonArea(y) - polygonArea(x));
          if (uc.length === 0) continue;
          const uq0 = fit(uc[0]!, others);
          if (uq0 === null) continue;
          let uq = uq0;
          // A ring that folds back on itself within a few decimetres (a neck, a spike) makes intersectionArea unreliable: it is opened (shrunk, regrown) first.
          uq = openRing(uq0, others);
          // Step 31b2: a host does not take land as a hair-thin tail.
          if (!h.orchard && hullRatio(uq.outer) < HAIR_HULL_MIN) continue;
          if (!isSimplePolygon(uq) || polygonArea(uq) < polygonArea(h.poly) + 0.9 * polygonArea(p) || intersectionArea(h.poly, uq) < polygonArea(h.poly) - Math.max(ORCHARD_HOST_LOSS_M2, ORCHARD_HOST_LOSS_SHARE * polygonArea(h.poly))) continue;
          let nb = uq;
          if (!h.orchard) {
            let bu = union(h.blk.area as Polygon, uq);
            // A hair gap left between the block and the piece (rounding, ≤ ORCHARD_HOLE_FILL_M2, holding nothing) is filled:
            // the lot takes it when it stays simple, else it stays bare block land within INV-L3's allowance.
            if (bu.length === 1 && (bu[0]!.holes?.length ?? 0) > 0) {
              const hs = bu[0]!.holes!.map((r): Polygon => ({ outer: [...r].reverse() }));
              const hA = hs.reduce((t, x) => t + Math.abs(polygonArea(x)), 0);
              if (hs.every((x) => Math.abs(polygonArea(x)) <= ORCHARD_HOLE_FILL_M2 && !others.some((t) => boxesMeet(boxOfP(t), bboxOf(x.outer)) && intersectionArea(x, t) > ORCHARD_OVERLAP_M2))) {
                const lu = union(uq, ...grow(hs, 0.05));
                const lq = lu.length === 1 && (lu[0]!.holes?.length ?? 0) === 0 ? qPolygon(lu[0]!) : null;
                if (lq !== null && isSimplePolygon(lq) && !others.some((t) => boxesMeet(boxOfP(t), boxOfP(lq)) && intersectionArea(lq, t) > ORCHARD_OVERLAP_M2)) { uq = lq; bu = [{ outer: bu[0]!.outer }]; }
                else if (hA <= ORCHARD_HOLE_BARE_SHARE * polygonArea(bu[0]!)) bu = [{ outer: bu[0]!.outer }];
              }
            }
            if (bu.length !== 1 || (bu[0]!.holes?.length ?? 0) > 0) continue;
            nb = qPolygon(bu[0]!);
            if (!isSimplePolygon(nb)) continue;
            // Every lot and garden of the block stays inside it (INV-L2) after rounding.
            const nq = nb;
            // The old block is on the 0.1 m grid already, so re-rounding moves only the new vertices, round the piece.
            const ub = boxOfP(uq), near: Box = { x0: ub.x0 - 1, y0: ub.y0 - 1, x1: ub.x1 + 1, y1: ub.y1 + 1 };
            const mine = [uq, ...lotPoly.filter((_, k) => lotBlock[k] === h.blk.id), ...gardens.filter((x) => x.block === h.blk.id).map((x) => x.poly)].filter((x) => x !== h.poly && boxesMeet(boxOfP(x), near));
            if (mine.some((x) => polygonArea(x) - intersectionArea(x, nq) > ORCHARD_OVERLAP_M2)) continue;
          }
          if (nb !== uq && others.some((t) => boxesMeet(boxOfP(t), boxOfP(nb)) && mayOverlap(nb, boxOfP(nb), t) && intersectionArea(nb, t) > ORCHARD_OVERLAP_M2 && intersectionArea(h.blk.area as Polygon, t) <= ORCHARD_OVERLAP_M2)) continue;
          h.set(uq);
          h.poly = uq;
          h.blk.area = nb;
          done = true;
          break;
        }
        if (!done) left.push(p);
      }
      if (left.length === back.length) break;
      back = left;
    }
  }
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
  // A lot cut or merged away from its street (plaza civic sites, wedges beside a market) may touch another edge
  // far more than the one it was cut on: its frontage is the edge it borders most (kerb + 1.2 m, as the wealth
  // checks measure it), so frontage-based figures see what the lot really fronts (Step 28j).
  const liveEdges = g.live();
  const frontLen = (poly: Polygon, e: { path: readonly Vec[]; width: number }): number => {
    const lim = e.width / 2 + FRONT_TOL_M;
    const near = (p: Vec): boolean => {
      for (let k = 0; k + 1 < e.path.length; k++) if (segDist(p, e.path[k]!, e.path[k + 1]!) <= lim) return true;
      return false;
    };
    const r = poly.outer;
    let sum = 0;
    for (let k = 0; k < r.length; k++) { const a = r[k]!, b = r[(k + 1) % r.length]!; if (near(a) && near(b)) sum += dist(a, b); }
    return sum;
  };
  const frontEdge = (l: LotOut, poly: Polygon): number => {
    const own = g.edges[l.edge];
    const have = own === undefined ? 0 : frontLen(poly, own);
    if (have >= FRONT_MIN_M) return l.edge;
    let best = l.edge, bestLen = have;
    for (const e of liveEdges) {
      if (e.id === l.edge) continue;
      const len = frontLen(poly, e);
      if (len > bestLen + 1e-6) { best = e.id; bestLen = len; }
    }
    return best;
  };
  // A block never ends up with unbuildable gardens only (INV-T3, Step 29b7): when every residential/commercial lot of a block fails
  // the footprint test, the largest keeps its use (the plot partition judged it against another front).
  const keepUse = new Set<number>();
  {
    const per = new Map<string, { all: boolean; top: number; area: number }>();
    lots.forEach((l, i) => {
      const u = attrs(l, i).use;
      if (u !== "residential" && u !== "commercial") return;
      const fe = frontEdge(l, lotPoly[i]!);
      const bad = !canHostBuilding(lotPoly[i]!, g.edges[fe]?.path ?? []);
      const r = per.get(lotBlock[i]!) ?? { all: true, top: i, area: -1 };
      per.set(lotBlock[i]!, r);
      const A = polygonArea(lotPoly[i]!);
      if (!bad) r.all = false;
      if (A > r.area) { r.area = A; r.top = i; }
    });
    for (const r of per.values()) if (r.all) keepUse.add(r.top);
  }
  lots.forEach((l, i) => {
    const fe = frontEdge(l, lotPoly[i]!);
    const front = edgeId.get(fe);
    if (front === undefined) throw new Error(`assemble: lot ${i} fronts a dead edge ${l.edge}`);
    const a0 = attrs(l, i);
    // §6.6 Unbuildable lots (Amendment 22): a residential or commercial lot no sound footprint fits is a garden.
    const unbuildable = !keepUse.has(i) && (a0.use === "residential" || a0.use === "commercial") && !canHostBuilding(lotPoly[i]!, g.edges[fe]?.path ?? []);
    const a = unbuildable ? { ...a0, use: "yard", density: 0, tags: { ...(a0.tags ?? {}), garden: "1", unbuildable: "1" } } : a0;
    const id = ids.next("lots");
    lotId.set(i, id);
    const lot: Lot = { id, layer, origin: "generated", area: lotPoly[i]!, block: lotBlock[i]!, frontage: front, use: a.use, buildings: "derived", density: Math.round(a.density * 100) / 100 };
    if (a.storeys !== undefined) lot.storeys = a.storeys;
    if (a.tags !== undefined) {
      lot.tags = a.tags;
      if (a.tags["back"] !== undefined) { // a through plot's quay edge: graph id -> model id (dropped when the edge is gone)
        const { back, ...rest } = a.tags;
        const bid = edgeId.get(Number(back));
        lot.tags = bid !== undefined ? { ...rest, back: bid } : rest;
      }
      if (a.tags["corner"] !== undefined) { // a corner plot's second street: graph id -> model id
        const { corner, ...rest } = lot.tags!;
        const cid = edgeId.get(Number(corner));
        lot.tags = cid !== undefined ? { ...rest, corner: cid } : rest;
      }
    }
    if (a.name !== undefined) lot.name = a.name;
    outLots.push(lot);
    if (a.tags?.["informal"] === "1") informal.add(i);
  });
  for (const gd of gardens) {
    const front = edgeId.get(gd.edge);
    if (front === undefined) continue;
    outLots.push({ id: ids.next("lots"), layer, origin: "generated", area: gd.poly, block: gd.block, frontage: front, use: "yard", buildings: "derived", density: 0, tags: informalGarden(gd) ? { garden: "1", informal: "1" } : { garden: "1" } });
  }
  for (const o of orchards) {
    const front = edgeId.get(o.edge);
    if (front === undefined) continue;
    outLots.push({ id: ids.next("lots"), layer, origin: "generated", area: o.poly, block: o.block, frontage: front, use: "yard", buildings: "derived", density: 0, tags: { garden: "1", orchard: "1" } });
  }
  return { nodes, edges, blocks: outBlocks, lots: outLots, nodeId, edgeId, blockId, lotId };
}

/** Smallest intra-mural garden piece (m²); smaller free land inside the wall stays bare. [VERIFY] */
const ORCHARD_MIN_M2 = 20;
/** Land in no face farther than this (m) from every face is looked for on a raster, then cut exactly in a window
 *  REST_WIN_M wider than what the raster found. */
const REST_GAP_M = 8;
const REST_WIN_M = 40;
/** Narrowest intra-mural garden (mean width 2A/perimeter, m): thinner pieces are street-side slivers. [VERIFY] */
const ORCHARD_THIN_M = 2;
/** Gap (m) a piece without frontage is grown across to join its host (rounding and re-cut margins leave up to ~0.7 m). */
const ORCHARD_BRIDGE_M = 0.8;
/** Necks and spikes narrower than twice this are opened away from an orchard ring (28i2). */
const ORCHARD_OPEN_M = 0.15;
/** A gap (m²) the merged block would enclose that is filled instead (it holds nothing). */
const ORCHARD_HOLE_FILL_M2 = 400;
/** Share of the block that filled gaps may leave without a lot (INV-L3 allows 1%). */
const ORCHARD_HOLE_BARE_SHARE = 0.003;
/** Margins (m) of the successive re-cuts of a garden piece left over a neighbour by rounding. */
const ORCHARD_CUT_MARGINS_M = [0, 0.2, 0.5] as const;
/** Overlap (m²) an intra-mural garden may keep with a neighbouring block after rounding (INV-L1/L2 allow 0.5). */
const ORCHARD_OVERLAP_M2 = 0.2;
/** Land (m²) a host garden or lot may lose to rounding when it takes in a piece without frontage. */
const ORCHARD_HOST_LOSS_M2 = 1;
/** ...or this share of it (a large host meets many neighbours, each re-cut by a hair). */
const ORCHARD_HOST_LOSS_SHARE = 0.01;

type Box = { x0: number; y0: number; x1: number; y1: number };
function bboxOf(r: readonly (readonly number[])[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of r) { x0 = Math.min(x0, v[0]!); y0 = Math.min(y0, v[1]!); x1 = Math.max(x1, v[0]!); y1 = Math.max(y1, v[1]!); }
  return { x0, y0, x1, y1 };
}
const boxCache = new WeakMap<Polygon, Box>();
const boxOfP = (p: Polygon): Box => { let b = boxCache.get(p); if (b === undefined) boxCache.set(p, (b = bboxOf(p.outer))); return b; };
const boxesMeet = (a: Box, b: Box): boolean => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
/** Cheap pre-test for an overlap left by rounding a piece cut off `c`: a vertex of one strictly inside the other
 *  (rounding moves vertices, so a drift overlap always puts one across; a true crossing overlap cannot arise from a difference). */
function mayOverlap(p: Polygon, pb: Box, c: Polygon): boolean {
  const cb = boxOfP(c);
  for (const v of p.outer) if (v[0]! >= cb.x0 && v[0]! <= cb.x1 && v[1]! >= cb.y0 && v[1]! <= cb.y1 && pointStrictlyInPolygon(v as Vec, c)) return true;
  for (const r of [c.outer, ...(c.holes ?? [])]) for (const v of r) if (v[0]! >= pb.x0 && v[0]! <= pb.x1 && v[1]! >= pb.y0 && v[1]! <= pb.y1 && pointStrictlyInPolygon(v as Vec, p)) return true;
  return false;
}
function ringLength(r: readonly (readonly number[])[]): number {
  let t = 0;
  for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; t += Math.sqrt((b[0]! - a[0]!) ** 2 + (b[1]! - a[1]!) ** 2); }
  return t;
}

/** The live non-crossing edge whose carriageway the piece's boundary comes within 0.9 m of (INV-06 with margin), longest shared reach first; null if none. */
function frontOf(g: StreetGraph, p: Polygon): number | null {
  let best: { id: number; n: number } | null = null;
  const seen = new Set<number>();
  for (const v of p.outer) {
    const ne = g.nearestEdge(v as Vec, 12, (e) => e.crossing === undefined);
    if (ne === null || seen.has(ne.e.id)) continue;
    seen.add(ne.e.id);
    if (distPolylineRing(ne.e.path, p.outer) > ne.e.width / 2 + 0.9) continue;
    let n = 0;
    for (const w of p.outer) if (distPolylineRing(ne.e.path, [w, w]) <= ne.e.width / 2 + 1.5) n++;
    if (best === null || n > best.n) best = { id: ne.e.id, n };
  }
  return best?.id ?? null;
}
