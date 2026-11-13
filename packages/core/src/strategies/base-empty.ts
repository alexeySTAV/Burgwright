// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Strategy "base.empty" (FR-17): the frame only, plus an optional single straight river.
import { cos, sin } from "../math/det.ts";
import { clipConvexToRect, dedupeRing, lineRectParams } from "../geom/clip.ts";
import { isCCW } from "../geom/basic.ts";
import { qRing, qVec } from "../geom/quantize.ts";
import type { Vec } from "../geom/types.ts";
import type { LayerStrategy } from "../generate/types.ts";
import type { WaterBody } from "../model/types.ts";

interface Params {
  river?: boolean;
  riverWidthM?: number;
  riverAngleDeg?: number;
  riverOffsetM?: number;
  riverName?: string;
}

const RIVER_NAMES = ["Avon", "Ouse", "Wey", "Brent", "Tame", "Colne", "Isis", "Lea"];

export const baseEmpty: LayerStrategy = {
  id: "base.empty",
  version: 1,
  kind: "base",
  params: {
    river: { type: "boolean", optional: true, doc: "Add one straight river across the frame (default false)." },
    riverWidthM: { type: "number", min: 4, max: 200, optional: true, doc: "River width in metres (default: random 12–30)." },
    riverAngleDeg: { type: "number", min: 0, max: 180, optional: true, doc: "River direction, degrees counter-clockwise from east (default: random)." },
    riverOffsetM: { type: "number", min: -10000, max: 10000, optional: true, doc: "Offset of the river from the frame centre, perpendicular to its direction (default: random within a quarter of the frame)." },
    riverName: { type: "string", minLength: 1, maxLength: 120, optional: true, doc: "River name (default: random)." },
  },
  generate(ctx) {
    const p = ctx.layer.params as Params;
    if (p.river !== true) return { entities: {}, demolish: [] };
    const f = ctx.frame;
    const rng = ctx.rng("river");
    const width = p.riverWidthM ?? Math.round(rng.float(12, 30));
    const angle = ((p.riverAngleDeg ?? rng.float(0, 180)) * Math.PI) / 180;
    const quarter = Math.min(f.maxX - f.minX, f.maxY - f.minY) / 4;
    const offset = p.riverOffsetM ?? rng.float(-quarter, quarter);
    const name = p.riverName ?? rng.pick(RIVER_NAMES);
    const d: Vec = [cos(angle), sin(angle)];
    const n: Vec = [-d[1], d[0]];
    const c: Vec = [(f.minX + f.maxX) / 2 + n[0] * offset, (f.minY + f.maxY) / 2 + n[1] * offset];
    const span = lineRectParams(c, d, f);
    if (span === null) {
      ctx.log.warn("base.empty: river offset puts it outside the frame; no river generated", { offset });
      return { entities: {}, demolish: [] };
    }
    const L = (f.maxX - f.minX + f.maxY - f.minY) * 2;
    const h = width / 2;
    const strip: Vec[] = [
      [c[0] - d[0] * L - n[0] * h, c[1] - d[1] * L - n[1] * h],
      [c[0] + d[0] * L - n[0] * h, c[1] + d[1] * L - n[1] * h],
      [c[0] + d[0] * L + n[0] * h, c[1] + d[1] * L + n[1] * h],
      [c[0] - d[0] * L + n[0] * h, c[1] - d[1] * L + n[1] * h],
    ];
    let outer = dedupeRing(qRing(clipConvexToRect(strip, f)));
    if (outer.length < 3) return { entities: {}, demolish: [] };
    if (!isCCW(outer)) outer = outer.reverse();
    const a = qVec([c[0] + d[0] * span[0], c[1] + d[1] * span[0]]);
    const b = qVec([c[0] + d[0] * span[1], c[1] + d[1] * span[1]]);
    const river: WaterBody = {
      id: ctx.ids.next("water"),
      layer: ctx.layer.id,
      origin: "generated",
      name,
      type: "river",
      area: [{ outer }],
      centreline: [a, b],
      widthM: width,
    };
    return { entities: { water: [river] }, demolish: [] };
  },
};
