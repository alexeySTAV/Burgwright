// Module-form copy of polygon-clipping.d.ts (82b0ac2 + hang fixes 4da7cb6, MIT, see ../LICENSE.md) so that a relative import of
// polygon-clipping.esm.js is typed, plus the Burgwright step-budget patch exports (M2 §6.9).
// polygon-clipping.d.ts is the unchanged upstream file (ambient form).
export type Pair = [number, number];
export type Ring = Pair[];
export type Polygon = Ring[];
export type MultiPolygon = Polygon[];
type Geom = Polygon | MultiPolygon;
export function intersection(geom: Geom, ...geoms: Geom[]): MultiPolygon;
export function xor(geom: Geom, ...geoms: Geom[]): MultiPolygon;
export function union(geom: Geom, ...geoms: Geom[]): MultiPolygon;
export function difference(subjectGeom: Geom, ...clipGeoms: Geom[]): MultiPolygon;
declare const pc: { intersection: typeof intersection; xor: typeof xor; union: typeof union; difference: typeof difference };
export default pc;

/** Budgeted loops of the patch. */
export type PcLoop = "sweep" | "neighbour" | "consume" | "ringWalk" | "enclosingRing";
/** Thrown when one call exceeds a loop's step budget (limit = perSegment · n + floor). */
export class PcBudgetError extends Error {
  readonly loop: PcLoop;
  /** Input segments of the call. */
  readonly n: number;
  readonly limit: number;
  /** "the call" (per-call budget) or "one walk" (a neighbour walk longer than the sweep-line tree). */
  readonly scope: string;
}
export const PC_BUDGET: Readonly<Record<PcLoop, Readonly<{ perSegment: number; floor: number }>>>;
/** Dev only: called after every call that returns; null (the default) turns it off. */
export function setPcCountHook(fn: ((r: { op: string; n: number; counts: Record<PcLoop, number> }) => void) | null): void;
/** Test only: multiplies every step budget (default 1). */
export function setPcBudgetScale(s: number): void;
