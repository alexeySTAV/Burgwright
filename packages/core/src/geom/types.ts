// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

/** A point in metres, settlement-local frame (§8.1): x east, y north. */
export type Vec = [x: number, y: number];
/** Implicitly closed ring, no repeated last point. Outer rings CCW, holes CW (INV-03). */
export type Ring = Vec[];
export interface Polygon {
  outer: Ring;
  holes?: Ring[];
}
export type Polyline = Vec[];
export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
