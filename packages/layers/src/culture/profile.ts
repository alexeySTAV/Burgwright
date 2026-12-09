// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Culture profiles (M2 §6.8): the names, worship ranks, market goods and civic set a settlement's
// landmarks are drawn from. Profile ids and landmark types are open strings.
export interface CultureProfile {
  id: string;
  worship: Record<"principal" | "major" | "minor" | "village", { type: string; names: string[] }>;
  names: { market: string; castle: string; marketCross: string };
  /** Spine street names (§6.5.7). Nothing reads these before step 17b2. */
  streets: { bridge: string[]; castle: string[]; worship: string[] };
  /** Order = siting priority after `fish`. */
  marketGoods: { goods: string; name: string }[];
  civic: {
    type: string; use: "civic" | "religious"; minPopulation: number;
    /** Fires only when the layer's `era.to` (1800 if absent) is at least this (Amendment 24). */
    minYear?: number;
    site: "market" | "cathedral" | "gate" | "quay" | "main-street" | "edge" | "core";
    requires?: ("port" | "major-worship" | "mint")[];
    areaM2: [number, number]; name: string;
  }[];
  /** Noxious trades (Amendment 24, §6.5.1 step 5b): each kind at most once per town. `downstream` falls back to `gate` without a river. */
  noxious: { kind: string; minPopulation: number; site: "downstream" | "gate"; name: string }[];
}
