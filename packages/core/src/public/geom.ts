// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Public, semver-stable subpath `@burgwright/core/geom` (amendment 3 C1): the geometry kernel for
// plugins (types, quantize, basic measures, predicates, SpatialGrid, clipping). Browser-safe.
export type { Polygon, Polyline, Rect, Ring, Vec } from "../geom/types.ts";
export * from "../geom/quantize.ts";
export * from "../geom/basic.ts";
export * from "../geom/predicates.ts";
export { SpatialGrid } from "../geom/grid.ts";
export * from "../geom/clip.ts";
