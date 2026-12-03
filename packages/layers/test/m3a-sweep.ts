// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 13: shared body of the per-preset sweeps (one test file per preset so `node --test`
// runs the slow ones concurrently). One test per seed; every seed is generated, then violations and
// validate() errors are listed with the seed id.
// Step 19f: each seed runs in a worker thread that is terminated at the time limit (3 x budget, or
// BURGWRIGHT_SWEEP_TIMEOUT_S), because `generate` is synchronous and cannot be interrupted otherwise.
import test from "node:test";
import assert from "node:assert/strict";
import { Worker } from "node:worker_threads";
import { SEEDS } from "./sweep.ts";
import { median, orientationPeaks } from "./planned-metrics.ts";
import { LOT_TARGET_BAND, PATCHWORK_ORIENTATION, PLANNED_BLOCK_SHAPE, PLANNED_COVER_BAND, PLANNED_DENSITY_BAND } from "../src/planned/tuning.ts";

/** Typical solo seconds per seed; the limit is 3 x this. Over budget is reported, not a failure. */
export const BUDGET_S: Record<string, number> = {
  "open-town-1900": 60,
  "baroque-residenz": 120,
  "grid-port": 180,
  "planned-city": 180,
  "ring-city": 180,
  "haussmann-city": 300,
};

/** The planned layer's numbers for one seed (m3a-sweep-worker.ts, Step 24d). */
interface PlannedResult {
  population: number; lotsTarget: number; lotsActual: number; areaM2: number; targetM2: number;
  year: number; baroque: boolean; shorts: number[]; aspects: number[]; thinLimitM: number;
  residual: number; residualHa: number; perimeterCovers: number[]; villaCovers: number[];
  style: string; patchwork: boolean; parcels: number; seams: number; diagonals: number; orientShares: number[];
}

interface SeedResult {
  ok: boolean;
  planned?: PlannedResult | null;
  refusals?: string;
  lots?: number;
  violations?: string[];
  invalid?: unknown[];
}

function runSeed(preset: string, seed: unknown, limitS: number): Promise<SeedResult> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("./m3a-sweep-worker.ts", import.meta.url), { workerData: { preset, seed } });
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      void w.terminate();
      reject(new Error(`${preset} ${seed}: timeout after ${limitS} s`));
    }, limitS * 1000);
    w.once("message", (m: SeedResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      void w.terminate();
      resolve(m);
    });
    w.once("error", (e) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(e);
    });
    w.once("exit", (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error(`${preset} ${seed}: worker exited with code ${code}`));
    });
  });
}

export function sweepPreset(preset: string, shard?: 0 | 1): void {
  const budget = BUDGET_S[preset] ?? 180;
  const envLimit = Number(process.env.BURGWRIGHT_SWEEP_TIMEOUT_S);
  const limitS = envLimit > 0 ? envLimit : 3 * budget;
  const pooled: (PlannedResult & { seed: string })[] = [];
  SEEDS.forEach((seed, i) => {
    if (shard !== undefined && i % 2 !== shard) return;
    test(`${preset} ${seed}: generates, zero violations, valid`, { timeout: (limitS + 30) * 1000 }, async () => {
      const t0 = performance.now();
      const r = await runSeed(preset, seed, limitS);
      assert.equal(r.ok, true, `${preset} ${seed}: ${r.refusals}`);
      const t = Math.round((performance.now() - t0) / 1000);
      console.log(
        `${preset} ${seed}: ${r.lots} lots, ${r.violations!.length} violations, ${t} s (budget ${budget} s)${t > budget ? " OVER BUDGET" : ""}`,
      );
      assert.deepEqual(r.violations, [], `${preset} ${seed} violations`);
      assert.deepEqual(r.invalid, [], `${preset} ${seed} validate`);
      // §6.5 / §13: planned residential lots within ±10% of the §8.2 target, every run.
      const p = r.planned;
      assert.ok(p !== null && p !== undefined, `${preset} ${seed}: no planned layer`);
      pooled.push({ ...p, seed });
      const err = p.lotsActual / p.lotsTarget - 1;
      console.log(`${preset} ${seed}: planned lots ${p.lotsActual}/${p.lotsTarget} (${(100 * err).toFixed(1)}%), E ${(p.areaM2 / 1e4).toFixed(1)}/A_t ${(p.targetM2 / 1e4).toFixed(1)} ha, ${(p.population / (p.areaM2 / 1e4)).toFixed(0)} people/ha`);
      // §6.4 Patchwork (Step 25): a patchwork layer has parcels; with E >= 50 ha its planned streets (role planned, seam,
      // diagonal) fill >= 4 orientation bins of 10° with >= 8% of the length each.
      const orient = orientationPeaks(p.orientShares, PATCHWORK_ORIENTATION.share, PATCHWORK_ORIENTATION.peakSepDeg, PATCHWORK_ORIENTATION.binDeg);
      console.log(`${preset} ${seed}: patchwork ${p.patchwork} parcels ${p.parcels} seams ${p.seams} diagonals ${p.diagonals}; orientation peaks [${orient.peaks.map((b) => b * PATCHWORK_ORIENTATION.binDeg).join(",")}]° of bins [${p.orientShares.map((x) => Math.round(100 * x)).join(",")}]`);
      // §6.4 [Amendment 5]: diagonals only for styles grid and mixed (radial's percées are its diagonals; not baroque).
      if (p.style !== "grid" && p.style !== "mixed") assert.equal(p.diagonals, 0, `${preset} ${seed}: style ${p.style} has ${p.diagonals} diagonals`);
      if (p.patchwork) {
        assert.ok(p.parcels >= 2, `${preset} ${seed}: patchwork layer with ${p.parcels} parcels`);
        if (p.areaM2 >= PATCHWORK_ORIENTATION.minHa * 1e4) assert.ok(orient.ok, `${preset} ${seed}: orientation peaks [${orient.peaks.map((b) => b * PATCHWORK_ORIENTATION.binDeg).join(",")}]° do not include two >= ${PATCHWORK_ORIENTATION.peakSepDeg}° apart holding >= ${100 * PATCHWORK_ORIENTATION.share}% each (mod 90°)`);
      }
      assert.ok(p.lotsTarget > 0 && Math.abs(err) <= LOT_TARGET_BAND, `${preset} ${seed}: ${p.lotsActual} planned lots vs target ${p.lotsTarget} (±${100 * LOT_TARGET_BAND}%)`);
    });
  });
  // Pooled over this shard's seeds (DECISIONS, Step 24b2: §6.4 shape and the §6.5 medians are judged per preset).
  test(`${preset}${shard === undefined ? "" : ` shard ${shard}`}: block shape (§6.4), built cover (§6.5), density (§8.2)`, () => {
    assert.ok(pooled.length > 0, `${preset}: no seed generated a planned layer`);
    const baroque = pooled[0]!.baroque, year = pooled[0]!.year;
    const shorts = pooled.flatMap((p) => p.shorts), aspects = pooled.flatMap((p) => p.aspects);
    const thinM = pooled[0]!.thinLimitM;
    const thin = shorts.filter((x) => x < thinM).length / shorts.length;
    const shortMin = baroque ? PLANNED_BLOCK_SHAPE.baroqueShortMin : PLANNED_BLOCK_SHAPE.shortMin;
    const per = pooled.flatMap((p) => p.perimeterCovers), vil = pooled.flatMap((p) => p.villaCovers);
    const band = baroque ? PLANNED_COVER_BAND.baroque : year >= PLANNED_COVER_BAND.modernFrom ? PLANNED_COVER_BAND.modern : PLANNED_COVER_BAND.early;
    const dens = median(pooled.map((p) => p.population / (p.areaM2 / 1e4)));
    const dBand = year >= PLANNED_DENSITY_BAND.lateFrom ? PLANNED_DENSITY_BAND.late : PLANNED_DENSITY_BAND.early;
    console.log(`${preset} pooled over ${pooled.length} seeds: shape n${shorts.length} short ${median(shorts).toFixed(0)} m asp ${median(aspects).toFixed(2)} thin ${(100 * thin).toFixed(0)}%, residual ${pooled.reduce((a, p) => a + p.residual, 0)} pieces/${pooled.reduce((a, p) => a + p.residualHa, 0).toFixed(1)} ha; cover perimeter n${per.length} ${median(per).toFixed(2)}, villa n${vil.length} ${vil.length > 0 ? median(vil).toFixed(2) : "-"}; density ${dens.toFixed(0)} people/ha`);
    // §6.4 [Amendment 5]: a pool of fewer than 10 measured blocks is reported, not judged.
    if (shorts.length < 10) console.log(`${preset}: shape pool ${shorts.length} blocks (< 10), reported not judged`);
    else {
    assert.ok(median(shorts) >= shortMin, `${preset}: median short side ${median(shorts).toFixed(1)} m < ${shortMin} m`);
    assert.ok(median(aspects) <= PLANNED_BLOCK_SHAPE.aspectMax, `${preset}: median aspect ${median(aspects).toFixed(2)} > ${PLANNED_BLOCK_SHAPE.aspectMax}`);
    assert.ok(thin <= PLANNED_BLOCK_SHAPE.thinMax, `${preset}: ${(100 * thin).toFixed(1)}% of ${shorts.length} blocks thinner than ${thinM} m`);
    }
    assert.ok(per.length > 0, `${preset}: no perimeter block checked for built cover`);
    assert.ok(median(per) >= band.min && median(per) <= band.max, `${preset}: perimeter built cover median ${median(per).toFixed(3)} outside ${band.min}–${band.max} (year ${year})`);
    if (vil.length > 0) assert.ok(median(vil) >= PLANNED_COVER_BAND.villa.min && median(vil) <= PLANNED_COVER_BAND.villa.max, `${preset}: villa built cover median ${median(vil).toFixed(3)} outside ${PLANNED_COVER_BAND.villa.min}–${PLANNED_COVER_BAND.villa.max} over ${vil.length} blocks`);
    assert.ok(dens >= dBand.min && dens <= dBand.max, `${preset}: gross density of E ${dens.toFixed(0)} people/ha outside ${dBand.min}–${dBand.max} (year ${year})`);
  });
}
