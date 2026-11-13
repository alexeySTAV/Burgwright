// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Geometry kernel (internal). No polygon clipping in M1 (§10 Step 6).
export * from "./types.ts";
export * from "./quantize.ts";
export * from "./basic.ts";
export * from "./predicates.ts";
export { SpatialGrid } from "./grid.ts";
export * from "./clip.ts";
