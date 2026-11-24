// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — MapGenerator@f487e4c src/ts/impl/tensor_field.ts, src/ts/impl/basis_field.ts (street layout as a weighted sum of grid and radial basis tensor fields); ref:chen2008
//
// M3a §6.4 tensor field. A 2-D symmetric traceless tensor is stored as (a, b), the matrix
// [[a, b], [b, -a]]. A grid basis with unit direction d contributes (dx² − dy², 2·dx·dy), whose major
// eigenvector is d; a radial basis contributes the same built from the tangent around its centre, so
// its major eigenvectors are rings and its minor eigenvectors are spokes. Each basis is weighted by
// w·exp(−d²/σ²) from its source (σ = decay; decay null = constant weight, used for the global grid).
// Ideas only: written fresh, no upstream code. Pure geometry, no model types.
import { SpatialGrid } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { exp } from "@burgwright/core/math";
import { arcLengths, dirOf, pointAt } from "../geom2/util.ts";

/** §6.4 starting values ([VERIFY] at CP-M3a). */
export const FIELD_DECAY_M = 350;
/** Sampling interval of grid bases along banks, coast, avenues and the ring (§6.4). */
export const FIELD_SAMPLE_M = 150;
/** Weight of the global grid basis (§6.4). */
export const GLOBAL_GRID_WEIGHT = 0.2;
/** Bases beyond this many σ from a point are ignored (exp(−12.25) ≈ 5e-6). */
const CUTOFF_SIGMAS = 3.5;
/** Eigenvalue magnitude below which the field is degenerate. */
export const DEGENERATE_EPS = 1e-6;

export type Tensor = [a: number, b: number];

export interface GridBasis {
  kind: "grid";
  /** Source point (weight decays with distance from it). */
  centre: Vec;
  /** Unit direction of the major eigenvector. */
  dir: Vec;
  weight: number;
  /** σ of the Gaussian decay in metres, or null for a constant weight. */
  decay: number | null;
}

export interface RadialBasis {
  kind: "radial";
  centre: Vec;
  weight: number;
  decay: number | null;
}

export type BasisField = GridBasis | RadialBasis;

export function gridBasis(centre: Vec, dir: Vec, weight = 1, decay: number | null = FIELD_DECAY_M): GridBasis {
  const l = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1]);
  if (!(l > 0)) throw new RangeError("gridBasis: zero direction");
  return { kind: "grid", centre, dir: [dir[0] / l, dir[1] / l], weight, decay };
}

export function radialBasis(centre: Vec, weight = 1, decay: number | null = FIELD_DECAY_M): RadialBasis {
  return { kind: "radial", centre, weight, decay };
}

/** Global grid at `angle` radians with constant weight (§6.4: every point has a defined field). */
export function globalGrid(angle: number, weight = GLOBAL_GRID_WEIGHT): GridBasis {
  return gridBasis([0, 0], dirOf(angle), weight, null);
}

/**
 * Grid bases aligned to a polyline (bank, coast, avenue, ring), one per `spacing` metres of arc,
 * each with the local tangent as direction. `closed` adds the closing segment.
 */
export function gridBasesAlong(pl: readonly Vec[], closed = false, spacing = FIELD_SAMPLE_M, weight = 1, decay: number | null = FIELD_DECAY_M): GridBasis[] {
  const line = closed && pl.length > 2 ? [...pl, pl[0]!] : [...pl];
  if (line.length < 2) return [];
  const cum = arcLengths(line);
  const total = cum[cum.length - 1]!;
  if (!(total > 0)) return [];
  const n = Math.max(1, Math.round(total / spacing));
  const out: GridBasis[] = [];
  const count = closed ? n : n + 1;
  for (let i = 0; i < count; i++) {
    const s = Math.min(total, (i * total) / n);
    const { pt, dir } = pointAt(line, s, cum);
    if (dir[0] === 0 && dir[1] === 0) continue;
    out.push(gridBasis(pt, dir, weight, decay));
  }
  return out;
}

function basisTensor(f: BasisField, p: Vec): Tensor {
  let dx: number, dy: number;
  if (f.kind === "grid") {
    dx = f.dir[0];
    dy = f.dir[1];
  } else {
    const vx = p[0] - f.centre[0], vy = p[1] - f.centre[1];
    const l = Math.sqrt(vx * vx + vy * vy);
    if (l === 0) return [0, 0];
    // Tangent around the centre: major eigenvectors are rings.
    dx = -vy / l;
    dy = vx / l;
  }
  return [dx * dx - dy * dy, 2 * dx * dy];
}

/** Major eigenvector (unit) of (a, b), or null if degenerate. No trigonometry needed. */
export function majorOf(t: Tensor): Vec | null {
  const [a, b] = t;
  const lam = Math.sqrt(a * a + b * b);
  if (lam < DEGENERATE_EPS) return null;
  const v: Vec = a >= 0 ? [a + lam, b] : [b, lam - a];
  const l = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
  return [v[0] / l, v[1] / l];
}

/** Weighted sum of basis fields; nearby-basis lookup goes through a SpatialGrid, cached per cell. */
export class TensorField {
  private readonly bases: readonly BasisField[];
  private readonly global: number[] = [];
  private readonly grid: SpatialGrid | null;
  private readonly cell: number;
  private readonly perCell = new Map<string, number[]>();

  constructor(bases: readonly BasisField[]) {
    this.bases = bases;
    let maxDecay = 0;
    for (const f of bases) if (f.decay !== null) maxDecay = Math.max(maxDecay, f.decay);
    this.cell = maxDecay > 0 ? maxDecay : 1;
    this.grid = maxDecay > 0 ? new SpatialGrid(this.cell) : null;
    bases.forEach((f, i) => {
      if (f.decay === null) {
        this.global.push(i);
        return;
      }
      const r = CUTOFF_SIGMAS * f.decay;
      this.grid!.insert(String(i).padStart(8, "0"), { minX: f.centre[0] - r, minY: f.centre[1] - r, maxX: f.centre[0] + r, maxY: f.centre[1] + r });
    });
  }

  private near(p: Vec): readonly number[] {
    if (this.grid === null) return this.global;
    const cx = Math.floor(p[0] / this.cell), cy = Math.floor(p[1] / this.cell);
    const key = `${cx},${cy}`;
    let l = this.perCell.get(key);
    if (l === undefined) {
      const c = this.cell;
      const hits = this.grid.query({ minX: cx * c, minY: cy * c, maxX: (cx + 1) * c, maxY: (cy + 1) * c }).map(Number);
      l = [...this.global, ...hits].sort((x, y) => x - y);
      this.perCell.set(key, l);
    }
    return l;
  }

  /** Tensor at p (sum over bases in index order, so the result is deterministic). */
  at(p: Vec): Tensor {
    let a = 0, b = 0;
    for (const i of this.near(p)) {
      const f = this.bases[i]!;
      let w = f.weight;
      if (f.decay !== null) {
        const dx = p[0] - f.centre[0], dy = p[1] - f.centre[1];
        const d2 = dx * dx + dy * dy;
        const cut = CUTOFF_SIGMAS * f.decay;
        if (d2 > cut * cut) continue;
        w *= exp(-d2 / (f.decay * f.decay));
      }
      if (w === 0) continue;
      const t = basisTensor(f, p);
      a += w * t[0];
      b += w * t[1];
    }
    return [a, b];
  }

  /** Unit major eigenvector at p, or null at a degenerate point. */
  major(p: Vec): Vec | null {
    return majorOf(this.at(p));
  }

  /** Unit minor eigenvector at p (major rotated by 90°), or null at a degenerate point. */
  minor(p: Vec): Vec | null {
    const m = this.major(p);
    return m === null ? null : [-m[1], m[0]];
  }
}
