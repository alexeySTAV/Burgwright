// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Land-first calibration (M2 §6.5.1 step 9, Amendment 20, Step 28d): the lot count is set by the footprint area,
// never by removing lots. Steps 3–8 (footprint, mains, back lane, split, reserves, series partition) and the suburb
// ribbons run once at A_core; A_core is then rescaled by (interior target ÷ interior count), at most CALIB_PASSES
// times, stopping early within CALIB_TOL. The run closest to the target is kept.
//
// Lot count: FR-21's base-plot equivalents — the frontage of the plots inside the footprint ÷ LOT_DIMS.core's mean
// width, plus ribbon frontage ÷ LOT_DIMS.suburb's mean width. Target N = residential + non-residential lots of the size
// plan (shanty lots are placed elsewhere; non-residential uses are taken from these plots in equivalents, as town.ts
// does); ribbons take RIBBON_SHARE of N. The raw plot count is reported alongside.
import { streamFor } from "@burgwright/core";
import { areaCentroid, distPointSegment, polygonArea } from "@burgwright/core/geom";
import { log, pow } from "@burgwright/core/math";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { sizePlan } from "../../size/model.ts";
import { esplanadeWidth, CALIB_PASSES, CALIB_STALL, CALIB_TOL, LF_COUNT_BIAS, LF_WIDTH, LOT_DIMS, MAINS_CITY_POPULATION, RIBBON_SHARE, SUBURB_SHARE } from "../../tuning.ts";

/** Strip (m) either side of a quay centreline that the footprint includes. */
const QUAY_STRIP_M = 32;
/** A quay stretch farther than this from the town's own footprint is trimmed: the strip taken in along it would build
 *  quay-side lots out in empty land, and the outline (INV-T1) closes over the bay between them and the town (Step 32b6, fx39). */
const QUAY_REACH_M = 40;

/** Each quay cut to its longest stretch within QUAY_REACH_M of the footprint (sampled every 8 m); a quay wholly out of reach is kept as it was. */
function trimQuays(quays: readonly (readonly Vec[])[], fp: readonly Polygon[]): (readonly Vec[])[] {
  const near = (p: Vec): boolean => {
    for (const q of fp) for (const ring of [q.outer, ...(q.holes ?? [])]) for (let i = 0; i < ring.length; i++) if (distPointSegment(p, ring[i]!, ring[(i + 1) % ring.length]!) <= QUAY_REACH_M) return true;
    return false;
  };
  return quays.map((q) => {
    const pts = resample(q, 8);
    let best: Vec[] = [], cur: Vec[] = [];
    for (const p of pts) {
      if (near(p)) { cur.push(p); if (cur.length > best.length) best = cur; } else cur = [];
    }
    return best.length >= 2 && best.length < pts.length ? best : q;
  });
}
const mid = (r: readonly number[]): number => (r[0]! + r[1]!) / 2;
import type { Site } from "../site.ts";
import { coreArea, footprint } from "./footprint.ts";
import type { Footprint } from "./footprint.ts";
import { mains } from "./mains.ts";
import type { MainsResult } from "./mains.ts";
import { resample } from "../../geom2/util.ts";
import { bufferPolyline, grow } from "../../geom2/buffer.ts";
import { difference, union } from "../../geom2/boolean.ts";
import { capGreenHoles, despikeLots, mergeUnbuildable, partition, quantizeLots, ribbons } from "./plots.ts";
import { HOLE_GRID_M, HOLE_MAX_R_M } from "../../invariants/holes.ts";
import type { PartitionStats, Plot } from "./plots.ts";
import { backLane, castleLane, placeReserves } from "./reserves.ts";
import type { Reserves } from "./reserves.ts";
import { cathedralSite, placeSites, siteSources } from "./sites.ts";
import type { Sites } from "./sites.ts";
import { buildLandValueField } from "../landvalue/index.ts";
import type { FieldContext, LandValueField } from "../landvalue/index.ts";
import type { CultureProfile } from "../../culture/index.ts";
import type { WaterBody } from "@burgwright/core";
import { splitBlocks } from "./split.ts";
import type { SplitResult } from "./split.ts";

export interface LandFirstInput {
  site: Site;
  plaza: Polygon;
  market: Vec;
  citadel: Polygon | null;
  /** Esplanade width (m); drawn from [seed, layer, "esplanade", "castle"] when absent. */
  esplanadeM?: number;
  approaches: readonly (readonly Vec[])[];
  population: number;
  shanty?: boolean;
  /** Quay centrelines (port towns) and their width (Step 28e). */
  quays?: readonly (readonly Vec[])[];
  quayW?: number;
  seed: string;
  layer: string;
  /** Step 5b attractor sites (Amendment 24): placed only when the culture profile is given. */
  culture?: CultureProfile;
  port?: boolean;
  mint?: boolean;
  /** The layer's `era.to` (1800 if absent). */
  year?: number;
}

export interface LandFirstPass {
  /** The castle esplanade (FR-34): the reserve round the citadel, a `yard` lot tagged esplanade=1; null without a citadel. */
  esplanade: Polygon | null;
  /** Step 5b sites (null without a culture profile) and the step 7b land-value field built from them. */
  sites: Sites | null;
  field: LandValueField | null;
  /** The context the step 7b field was built from (a walled town rebuilds it once its gates exist). */
  fieldCtx: FieldContext | null;
  aCore: number;
  fp: Footprint;
  ms: MainsResult;
  lanes: Vec[][];
  split: SplitResult;
  reserves: Reserves;
  /** Every lot: plots, yards (gardens), churchyards, parks, ribbons. */
  plots: Plot[];
  partition: PartitionStats;
  /** Base-plot equivalents inside the footprint and on ribbons (FR-21), and their raw plot counts. */
  inside: number;
  ribbon: number;
  insidePlots: number;
  ribbonPlots: number;
  greenM2: number;
  fpAreaM2: number;
}

export interface LandFirstResult extends LandFirstPass {
  /** N (the lot target) and the counts per pass. */
  target: number;
  passes: { aCore: number; count: number; inside: number }[];
  /** The ribbons were resized to close the residual. */
  ribbonFlex: boolean;
}

/** Mean frontage of a rank-4 series plot (§6.5.1 step 8: module 6-10 m: its midpoint), for the ribbon plot target. */
const RIBBON_MEAN_W_M = 7;

/** Ribbon input for `eq` base-plot equivalents of ribbons (a ribbon plot is about RIBBON_MEAN_W_M ÷ mid(suburb width) eq). */
function ribbonInput(inp: LandFirstInput, fp: Footprint, aCore: number, eq: number, field: LandValueField | null = null, gates?: readonly Vec[]) {
  const big = inp.population >= MAINS_CITY_POPULATION, rCore = Math.sqrt(aCore / Math.PI);
  return { site: inp.site, fp, routes: inp.approaches, target: Math.round((eq * mid(LOT_DIMS.suburb.width)) / RIBBON_MEAN_W_M), rCore, roadW: LF_WIDTH.main[big ? 1 : 0], seed: inp.seed, layer: inp.layer, field, ...(gates !== undefined ? { gates } : {}) };
}

export function landFirstPass(inp: LandFirstInput, aCore: number, target: number): LandFirstPass {
  const { site, plaza, market, citadel, approaches, population, seed, layer } = inp;
  const espM = inp.esplanadeM ?? esplanadeWidth(seed, layer);
  const fp0 = footprint(site, plaza, citadel, aCore, streamFor(seed, layer, "footprint"), { approaches });
  // A quay lies 4.5 m inland of the water; the smoothed outline can stop short of it, leaving the quay no block beside it
  // (port-town s2, Step 30k2: every wharf plot ended on the quay link). The outline takes in QUAY_STRIP_M along each quay.
  const quays = inp.quays === undefined ? undefined : trimQuays(inp.quays, fp0.polygon);
  const fp: Footprint = quays === undefined || quays.length === 0 ? fp0
    : { ...fp0, polygon: difference(union(...fp0.polygon, ...quays.flatMap((q) => bufferPolyline(q, QUAY_STRIP_M))), ...site.water.pieces.map((w) => w.poly)) };
  const ms = mains({ site, fp, plaza, market, approaches, population, citadel, esplanadeM: espM, rng: streamFor(seed, layer, "mains") });
  const lanes = [...backLane(fp, plaza, citadel), ...castleLane(fp, plaza, citadel, site.waterCut(), ms.mains.map((m) => m.path), espM)];
  const rCoreP = Math.sqrt(aCore / Math.PI);
  const sites = inp.culture === undefined ? null : placeSites({ site, fp, plaza, market, citadel, mains: ms.mains, quays: quays ?? [], quayW: inp.quayW ?? 9, lanes, culture: inp.culture, population, port: inp.port === true, mint: inp.mint === true, year: inp.year ?? 1800, rCore: rCoreP, seed, layer });
  const esp = citadel === null ? null : grow([citadel], espM).reduce<Polygon | null>((b, q) => (b === null || polygonArea(q) > polygonArea(b) ? q : b), null);
  const split = splitBlocks({ fp, plaza, market, mains: ms.mains, reserves: [...(esp !== null ? [esp] : []), ...site.waterCut(), ...(sites?.markets.map((m) => m.poly) ?? [])], lanes, ...(quays !== undefined ? { quays, quayW: inp.quayW ?? 9 } : {}), population, seed, layer });
  const fpAreaM2 = fp.polygon.reduce((t, p) => t + polygonArea(p), 0);
  const reserves = placeReserves({ split, fp, market, population, seed, layer });
  let field: LandValueField | null = null;
  let fieldCtx: FieldContext | null = null;
  if (sites !== null) {
    cathedralSite(sites, reserves, split.streets);
    // Step 7b. The outline is the footprint here (the wall ring is drawn after the land-first pass). The market source is the plaza centroid, where the market landmark is emitted.
    const rivers = site.water.bodies.filter((w): w is WaterBody => w.type === "river");
    fieldCtx = { sources: siteSources(sites, { market: areaCentroid(plaza), citadel, quays: split.edges.filter((e) => e.role === "quay").map((e) => e.path), reserves }), outline: fp.polygon, rivers, terrain: site.terrain, year: inp.year ?? 1800 };
    field = buildLandValueField(fieldCtx);
  }
  const part = partition({ blocks: reserves.blocks, streets: split.streets, market, rCore: Math.sqrt(aCore / Math.PI), seed, layer, field, outline: fp.polygon, ...(sites !== null ? { gates: sites.gates } : {}) });
  const rib = ribbons(ribbonInput(inp, fp, aCore, RIBBON_SHARE * target, field, sites?.gates));
  // Step 29b6: a sliver that cannot host a building joins its strip plot before rounding; the rest is merged below.
  const pre = mergeUnbuildable(part.plots, split.streets, false);
  const qz = quantizeLots(pre.plots, reserves.blocks);
  qz.plots = despikeLots(qz.plots).plots;
  const mg = mergeUnbuildable([...qz.plots, ...rib], split.streets);
  qz.plots = mg.plots.filter((p) => !p.ribbon);
  const ribM = mg.plots.filter((p) => p.ribbon);
  // Holes rule: margin of one grid step under the limit (the measure's own grid may differ).
  const ch = capGreenHoles(qz.plots, fp.polygon, [plaza, ...(citadel !== null ? [citadel] : [])], split.edges.filter((e) => e.cls !== "path"), HOLE_MAX_R_M - HOLE_GRID_M / 2, HOLE_GRID_M);
  const plots = [...ch.plots, ...ribM];
  const inP = ch.plots.filter((p) => p.kind === "plot");
  const inside = inP.reduce((t, p) => t + p.frontM, 0) / mid(LOT_DIMS.core.width);
  const ribbon = ribbonEq(ribM);
  return { esplanade: esp === null || citadel === null ? null : { outer: esp.outer, holes: [citadel.outer] }, sites, field, fieldCtx, aCore, fp, ms, lanes, split, reserves, plots, partition: { ...part.stats, quantKept: qz.kept, quantPinched: qz.pinched }, inside, ribbon, insidePlots: inP.length, ribbonPlots: ribM.length, greenM2: ch.plots.filter((p) => p.garden).reduce((t, p) => t + polygonArea(p.polygon), 0) + reserves.stats.parkM2, fpAreaM2 };
}

/** §6.5.1 steps 3–9 (first half) with the A_core calibration. */
export function landFirst(inp: LandFirstInput): LandFirstResult {
  const r = landFirstRun(inp);
  landFirstTap.last = r;
  landFirstTap.input = inp;
  return r;
}

/** Test tap (never read by generation): the result of the latest `landFirst` call, so a test can compare the generation
 *  field with the one rebuilt from the model it produced (Step 30b3). */
export const landFirstTap: { last: LandFirstResult | null; input: LandFirstInput | null } = { last: null, input: null };

function landFirstRun(inp: LandFirstInput): LandFirstResult {
  const plan = sizePlan(inp.population, "town", { shanty: inp.shanty === true });
  // × LF_COUNT_BIAS: the model's FR-21 count (kerb frontage of each lot on its one frontage edge, residential lots only)
  // comes out below this pass measure (corner lots, churchyards, parks, joined back land); Step 28e, measured.
  const target = Math.round((plan.residential + plan.nonResidential) * LF_COUNT_BIAS);
  const tol = CALIB_TOL * target;
  let a = coreArea(plan);
  const passes: { aCore: number; count: number; inside: number }[] = [];
  let best: { r: LandFirstPass; err: number } | null = null;
  for (let k = 0; k <= CALIB_PASSES; k++) {
    const r = landFirstPass(inp, a, target);
    passes.push({ aCore: a, count: r.inside + r.ribbon, inside: r.inside });
    // The pass whose count is nearest N is kept (DECISIONS 28e3); its residual is closed by the ribbon flex below.
    const err = Math.abs(r.inside + r.ribbon - target);
    if (best === null || err < best.err) best = { r, err };
    if (Math.abs(r.inside + r.ribbon - target) <= tol) break;
    // Next A_core: interpolate (log–log) between the passes bracketing the interior goal; failing that, rescale by
    // goal ÷ count, to the power 1/e with e the count's measured elasticity in A_core (1 on the first rescale).
    const goal = Math.max(1, target - r.ribbon);
    const lo = passes.filter((p) => p.inside < goal).sort((x, y) => y.inside - x.inside)[0];
    const hi = passes.filter((p) => p.inside >= goal).sort((x, y) => x.inside - y.inside)[0];
    if (lo !== undefined && hi !== undefined && lo.inside > 0 && hi.inside > lo.inside) {
      const t = log(goal / lo.inside) / log(hi.inside / lo.inside);
      a = lo.aCore * pow(hi.aCore / lo.aCore, t);
      // The count is not monotone (one cut can flip on a small footprint change): an area within CALIB_STALL of one
      // already tried would repeat its count, so the bracket's geometric middle is tried instead (DECISIONS 28e3).
      if (passes.some((p) => Math.abs(log(a / p.aCore)) < CALIB_STALL)) {
        // Neighbouring tried areas (in A_core order) whose counts straddle the goal; the widest such gap is halved.
        const byA = [...passes].sort((x, y) => x.aCore - y.aCore);
        let gap = 0, mid = -1;
        for (let q = 0; q + 1 < byA.length; q++) {
          const p0 = byA[q]!, p1 = byA[q + 1]!, g = log(p1.aCore / p0.aCore);
          if ((p0.inside - goal) * (p1.inside - goal) <= 0 && g > CALIB_STALL / 8 && g > gap) { gap = g; mid = Math.sqrt(p0.aCore * p1.aCore); }
        }
        if (mid < 0) break;
        a = mid;
      }
    } else {
      let e = 1;
      if (passes.length >= 2) {
        const p0 = passes[passes.length - 2]!, p1 = passes[passes.length - 1]!;
        const d = log(p1.aCore / p0.aCore);
        if (Math.abs(d) > 1e-6 && p1.inside > 0 && p0.inside > 0) e = Math.max(0.5, Math.min(2.5, log(p1.inside / p0.inside) / d));
      }
      a *= pow(goal / Math.max(1, r.inside), 1 / e);
    }
  }
  const b = best!.r;
  if (best!.err <= tol) return { ...b, target, passes, ribbonFlex: false };
  // Ribbons flexed within their normal range [0, SUBURB_SHARE·N] (DECISIONS 28d, 28e3), bounded by what the arms hold;
  // the arms keep their nominal length (FR-84: ≤ RIBBON_ARM_RCORE·R_core).
  const want = target - b.inside;
  const cap = ribbonEq(ribbons(ribbonInput(inp, b.fp, b.aCore, Math.min(Math.max(want, 0), SUBURB_SHARE * target), b.field, b.sites?.gates)));
  const ribEq = Math.max(0, Math.min(cap, want));
  const rib = mergeUnbuildable(ribbons(ribbonInput(inp, b.fp, b.aCore, ribEq, b.field, b.sites?.gates)), b.split.streets).plots;
  return { ...b, plots: [...b.plots.filter((p) => !p.ribbon), ...rib], ribbon: ribbonEq(rib), ribbonPlots: rib.length, target, passes, ribbonFlex: true };
}

const ribbonEq = (rib: readonly Plot[]): number => rib.reduce((t, p) => t + p.frontM, 0) / mid(LOT_DIMS.suburb.width);
