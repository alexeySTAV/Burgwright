// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:land-value
//
// Land-value constants (M2 §6.5.8, Amendment 24). All [VERIFY] against the §13 invariants (Wealth, Land value).

/** Wealth base: W = clamp(LV_W0 + LV_WA·A + LV_WC·h(V), 0, 1). */
export const LV_W0 = -0.1;
export const LV_WA = 0.3;
export const LV_WC = 1.3;
/** Above this frontage value the hump falls (the rich live in a ring just off the busiest frontage). */
export const LV_RING_V = 0.75;
/** Drop of h(1) below LV_RING_V, lerped over era.to LV_DROP_YEAR0 → LV_DROP_YEAR1. */
export const LV_DROP0 = 0.1;
export const LV_DROP1 = 0.35;
export const LV_DROP_YEAR0 = 1600;
export const LV_DROP_YEAR1 = 1800;
/** Year used when a layer has no era.to. */
export const LV_DEFAULT_YEAR = 1800;
/** Periphery amenity penalty and its ramp length inside the outline (m). */
export const LV_PERIPHERY_A = -0.3;
export const LV_PERIPHERY_M = 150;
/** Floodplain: land less than LV_FLOOD_H_M above the nearest river surface within LV_FLOOD_R_M. */
export const LV_FLOOD_A = -0.4;
export const LV_FLOOD_H_M = 2;
export const LV_FLOOD_R_M = 150;
/** Street factor by class (London 1693/4: street : lane : court ≈ 1 : 0.7 : 0.6). */
export const LV_S_MAIN = 1.0;
export const LV_S_STREET = 0.85;
export const LV_S_QUAY = 0.85;
export const LV_S_LANE = 0.7;
export const LV_S_PATH = 0.5;
