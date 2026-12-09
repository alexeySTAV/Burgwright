// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Rebuild the land-value field from a model (M2 §6.5.8 "Rebuild from the model"): the layer's
// `attractor=<type>`-tagged entities, the town outline, terrain, rivers and era.to.
import type { Polygon, Vec } from "@burgwright/core/geom";
import type { LayerId, ReadonlyModel } from "@burgwright/core";
import type { Terrain, WaterBody } from "@burgwright/core";
import { townOutlineMask, wallInterior, edt2, INF } from "../outline.ts";
import { attractorSpec } from "./registry.ts";
import { buildLandValueField, type AttractorSource, type LandValueField } from "./field.ts";
import { LV_DEFAULT_YEAR } from "./constants.ts";

const OUTLINE_STEP_M = 4;

/** The attractor sources a layer's entities carry (§6.5.8). */
export function modelSources(model: ReadonlyModel, layer: LayerId): AttractorSource[] {
  const sources: AttractorSource[] = [];
  const add = (kind: string, id: string, tags: Readonly<Record<string, string>> | undefined, geo: Partial<AttractorSource>): void => {
    const type = tags?.attractor;
    if (type === undefined) return;
    if (attractorSpec(type) === undefined) throw new Error(`landvalue: ${kind} ${id} has unregistered attractor type "${type}"`);
    const s: AttractorSource = { type, id: `${kind}:${id}`, ...geo };
    if (tags?.goods !== undefined) s.goods = tags.goods;
    sources.push(s);
  };
  const live = (e: { layer: string; demolishedBy?: string }): boolean => e.layer === layer && e.demolishedBy === undefined;
  for (const id of Object.keys(model.landmarks)) { const e = model.landmarks[id]!; if (live(e)) add("landmark", id, e.tags, { at: [e.at[0], e.at[1]] }); }
  for (const id of Object.keys(model.streetNodes)) { const e = model.streetNodes[id]!; if (live(e)) add("node", id, e.tags, { at: [e.at[0], e.at[1]] }); }
  for (const id of Object.keys(model.gates)) { const e = model.gates[id]!; if (live(e)) add("gate", id, e.tags, { at: [e.at[0], e.at[1]] }); }
  for (const id of Object.keys(model.streetEdges)) { const e = model.streetEdges[id]!; if (live(e)) add("edge", id, e.tags, { line: e.path.map((v): Vec => [v[0], v[1]]) }); }
  for (const id of Object.keys(model.lots)) { const e = model.lots[id]!; if (live(e)) add("lot", id, e.tags, { area: e.area as Polygon }); }

  return sources;
}

export function landValueFromModel(model: ReadonlyModel, layer: LayerId): LandValueField {
  const lay = model.layers.find((l) => l.id === layer);
  const year = lay?.era?.to ?? LV_DEFAULT_YEAR;
  const sources = modelSources(model, layer);
  const rivers: WaterBody[] = [];
  for (const id of Object.keys(model.water)) { const w = model.water[id]!; if (w.type === "river") rivers.push(w as WaterBody); }

  const { outline, outlineDepth } = modelOutline(model, layer);
  const ctx: Parameters<typeof buildLandValueField>[0] = { sources, outline, rivers, year };
  if (model.terrain !== null) ctx.terrain = model.terrain as Terrain;
  if (outlineDepth !== undefined) ctx.outlineDepth = outlineDepth;
  return buildLandValueField(ctx);
}

/** The town outline of a layer as the field sees it: the wall interior, else a signed-depth function over the raster outline. */
export function modelOutline(model: ReadonlyModel, layer: LayerId): { outline: Polygon[]; outlineDepth?: (p: Vec) => number } {
  let outline: Polygon[] = [];
  let outlineDepth: ((p: Vec) => number) | undefined;
  const wall = wallInterior(model, layer);
  if (wall !== null) outline = [wall];
  else {
    const o = townOutlineMask(model, layer, OUTLINE_STEP_M);
    if (o !== null) {
      // Signed depth from the raster: distance to the outline edge, positive inside, negative outside.
      const { mask, g } = o;
      const N = g.nx * g.ny;
      const fin = new Float64Array(N), fout = new Float64Array(N);
      for (let k = 0; k < N; k++) { fin[k] = mask[k] === 1 ? INF : 0; fout[k] = mask[k] === 1 ? 0 : INF; }
      edt2(fin, g.nx, g.ny); edt2(fout, g.nx, g.ny);
      outlineDepth = (p) => {
        const ix = Math.floor((p[0] - g.x0) / g.s), iy = Math.floor((p[1] - g.y0) / g.s);
        if (ix < 0 || iy < 0 || ix >= g.nx || iy >= g.ny) return -1;
        const k = iy * g.nx + ix;
        return mask[k] === 1 ? Math.sqrt(fin[k]!) * g.s : -Math.sqrt(fout[k]!) * g.s;
      };
    }
  }
  return outlineDepth === undefined ? { outline } : { outline, outlineDepth };
}
