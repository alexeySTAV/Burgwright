// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// §6.4 orientation invariant [Amendment 5]: a single grid fails, two grids 30° apart pass (folded mod 90°, circular 10° bins).
import { test } from "node:test";
import assert from "node:assert/strict";
import { orientationPeaks } from "./planned-metrics.ts";

/** Shares per 9 bins of 10° from (angle, length) street runs, folded mod 90°. */
const bin = (runs: readonly [number, number][]): number[] => {
  const b = new Array<number>(9).fill(0);
  let tot = 0;
  for (const [deg, len] of runs) { b[Math.floor((((deg % 90) + 90) % 90) / 10)]! += len; tot += len; }
  return b.map((x) => x / tot);
};

test("a single grid (both families) fails; two grids 30° apart pass", () => {
  const one = bin([[5, 100], [95, 100]]); // one grid: its two families fold to one direction
  assert.equal(orientationPeaks(one, 0.1, 15).ok, false);
  const two = bin([[5, 100], [95, 100], [35, 100], [125, 100]]);
  const r = orientationPeaks(two, 0.1, 15);
  assert.equal(r.ok, true);
  assert.deepEqual(r.peaks, [0, 3]);
  // Adjacent bins (10° apart) are not two grids.
  assert.equal(orientationPeaks(bin([[5, 100], [15, 100]]), 0.1, 15).ok, false);
  // The circle wraps: bins 0 and 8 are 10° apart.
  assert.equal(orientationPeaks(bin([[5, 100], [85, 100]]), 0.1, 15).ok, false);
});
