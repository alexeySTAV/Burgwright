// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (weights from RESEARCH §1–§4; M2 §6.5.5).
// Household draw for a plot slot: weighted by street rank, adjusted by wealth, corner and gate (§6.5.5).
import { HOUSEHOLD_WEIGHTS, RICH_MIX, SHOP_HOUSEHOLDS, WHARF_MIX } from "../tuning.ts";

export interface HouseholdCtx {
  corner: boolean;
  nearGate: boolean;
  /** Merchant houses and inns are cut as wide plots; false when the slot cannot take one. */
  planned: boolean;
  /** The slot's W is at least the town's W_merchant (the (1 - RICH_SLOT_PCT) quantile of W over rank 1-2 samples, §6.5.5); a rank 1-2 rich slot draws from the rich mix. */
  rich: boolean;
  /** Only types this accepts may be drawn (the type's frontage range fits the room left, §6.5.1 step 8). */
  fits?: (type: string) => boolean;
}

/** The household type for a uniform draw u in [0,1), a rank 1..4 and a wealth. */
export function drawHousehold(u: number, rank: number, _wealth: number, c: HouseholdCtx): string {
  if (c.rich && rank <= 2) {
    const tot = RICH_MIX.reduce((a, [, w]) => a + w, 0);
    let y = u * tot;
    for (const [t, w] of RICH_MIX) { y -= w; if (y < 0) return (t === "merchant" || t === "inn") && !c.planned ? "shop-house" : t; }
    return "shop-house";
  }
  const row = HOUSEHOLD_WEIGHTS[Math.min(4, Math.max(1, rank)) - 1]!;
  const ws = row.map(([t, w0]) => {
    let w = w0;
    if (c.fits !== undefined && !c.fits(t)) w = 0;
    if (t === "merchant" || t === "inn") w = 0; // only the rich mix (or the wharf mix) draws them (Amendment 26)
    if ((t === "inn" || t === "shop-house") && c.corner) w *= 2;
    if (t === "smithy" && c.nearGate) w *= 2;
    return w;
  });
  const tot = ws.reduce((a, b) => a + b, 0);
  let x = u * tot;
  for (let i = 0; i < ws.length; i++) { x -= ws[i]!; if (x < 0) return row[i]![0]; }
  return "row-house";
}

export const hasShop = (household: string): boolean => SHOP_HOUSEHOLDS.includes(household);

/** The household of a quay-frontage slot (wharf mix, §6.6); a merchant house needs room for a wide plot, else it is a shop house. */
export function drawWharf(u: number, planned: boolean): string {
  const ws = WHARF_MIX.map(([t, w]) => (t === "merchant" && !planned ? 0 : w));
  const tot = ws.reduce((a, b) => a + b, 0);
  let x = u * tot;
  for (let i = 0; i < ws.length; i++) { x -= ws[i]!; if (x < 0) return WHARF_MIX[i]![0]; }
  return "shop-house";
}
