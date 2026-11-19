// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The culture-profile registry (§6.8). Adding a profile is adding a module and listing it here.
import { FeatureRefused } from "../robust.ts";
import type { CultureProfile } from "./profile.ts";
import { westernEuropean } from "./western-european.ts";

export type { CultureProfile } from "./profile.ts";
export const DEFAULT_CULTURE = "western-european";

const PROFILES: readonly CultureProfile[] = [westernEuropean].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export function cultureProfile(id: string): CultureProfile | undefined {
  return PROFILES.find((p) => p.id === id);
}

/** Known profile ids, sorted. */
export function cultureIds(): string[] {
  return PROFILES.map((p) => p.id);
}

/** The profile for a layer's `culture` param (default western-european); an unknown id refuses with invalid-params listing the known ones. */
export function requireCulture(id: string | undefined): CultureProfile {
  const p = cultureProfile(id ?? DEFAULT_CULTURE);
  if (p === undefined) throw new FeatureRefused("culture", `invalid-params: unknown culture "${id}"; known: ${cultureIds().join(", ")}`);
  return p;
}
