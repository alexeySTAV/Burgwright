// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:land-value
//
// Attractor registry (M2 §6.5.8). The type is the `attractor=` tag value. Weights and radii are [VERIFY].

export type Falloff =
  | { kind: "power"; d0: number; k: number }
  | { kind: "half"; halfM: number }
  | { kind: "band"; fullM: number; zeroM: number };

export interface AttractorSpec {
  type: string;
  c?: { w: number; falloff: Falloff };
  a?: { w: number; falloff: Falloff };
  /** The source counts only when the field's year is at least this. */
  minYear?: number;
  /** The A term applies only to sources whose `goods` is in this list (the C term is not gated). */
  onlyIfGoods?: string[];
}

const REG = new Map<string, AttractorSpec>();

export function registerAttractor(spec: AttractorSpec): void {
  if (REG.has(spec.type)) throw new Error(`landvalue: attractor type "${spec.type}" is already registered`);
  REG.set(spec.type, spec);
}

export function attractorSpec(type: string): AttractorSpec | undefined {
  return REG.get(type);
}

const pw = (d0: number, k: number): Falloff => ({ kind: "power", d0, k });
const hf = (halfM: number): Falloff => ({ kind: "half", halfM });
const bd = (fullM: number, zeroM: number): Falloff => ({ kind: "band", fullM, zeroM });

const DEFAULTS: AttractorSpec[] = [
  // provisional, 30c closest set; bands pending Alexey (2026-12-09)
  { type: "market-main", c: { w: 1.0, falloff: pw(60, 0.43) }, a: { w: -0.3, falloff: bd(60, 150) } },
  { type: "quay-head", c: { w: 0.8, falloff: pw(60, 0.43) } },  // provisional, 30c closest set; bands pending Alexey (2026-12-09)
  { type: "market-secondary", c: { w: 0.45, falloff: hf(80) }, a: { w: -0.2, falloff: bd(40, 100) }, onlyIfGoods: ["fish", "cattle"] },
  { type: "gate", c: { w: 0.3, falloff: hf(60) } },  // provisional, 30c closest set; bands pending Alexey (2026-12-09)
  { type: "bridgehead", c: { w: 0.2, falloff: hf(60) } },  // provisional, 30c closest set; bands pending Alexey (2026-12-09)
  { type: "quay", c: { w: 0.5, falloff: hf(80) }, a: { w: -0.4, falloff: bd(30, 100) } },
  { type: "customhouse", c: { w: 0.7, falloff: hf(100) }, a: { w: 0.4, falloff: bd(0, 100) } },
  { type: "exchange", c: { w: 0.9, falloff: hf(150) }, a: { w: -0.5, falloff: bd(80, 150) }, minYear: 1550 },
  { type: "townhall", a: { w: 0.4, falloff: hf(250) } },
  { type: "guildhall", a: { w: 0.4, falloff: hf(250) } },
  { type: "cathedral", a: { w: 0.5, falloff: hf(300) } },
  { type: "castle", a: { w: 0.4, falloff: hf(250) } },
  { type: "park", a: { w: 0.2, falloff: hf(100) } },
  { type: "tannery", a: { w: -0.8, falloff: bd(100, 250) } },
  { type: "dyehouse", a: { w: -0.8, falloff: bd(100, 250) } },
  { type: "slaughterhouse", a: { w: -0.8, falloff: bd(100, 250) } },
  { type: "planned-frontage", a: { w: 0.6, falloff: bd(0, 40) }, minYear: 1600 },
];
for (const s of DEFAULTS) registerAttractor(s);
