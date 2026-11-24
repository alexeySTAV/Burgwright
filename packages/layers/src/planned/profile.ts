// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Planned-layer culture profiles (M3a §7.5): landmark and street names of the planned extension.
// Adding a culture is adding an entry here. Church names come from the culture profile (C7 worship.minor).
export type PlannedLandmarkType = "square" | "park" | "school" | "market-hall" | "theatre" | "opera" | "barracks" | "palace";
export interface PlannedProfile {
  id: string;
  names: Record<PlannedLandmarkType, string[]>;
  ring: string[];
  avenue: string[];
}

const westernEuropean: PlannedProfile = {
  id: "western-european",
  names: {
    square: ["Victoria Square", "Albert Square", "Wellington Square", "Station Square", "Nelson Square", "Trafalgar Square", "Regent Square", "Union Square", "Waterloo Square", "Alexandra Square"],
    park: ["The Public Gardens", "Victoria Park", "People's Park", "Albert Park", "The Arboretum", "Regent's Park"],
    school: ["Board School", "Grammar School", "National School", "Central School", "Girls' School", "Commercial School"],
    "market-hall": ["Central Market Hall", "Covered Market", "Corn Exchange", "Fish Hall"],
    theatre: ["Theatre Royal", "The Lyceum", "The Alhambra", "The Empire"],
    opera: ["Opera House", "Grand Opera"],
    barracks: ["Infantry Barracks", "Cavalry Barracks", "Garrison Barracks"],
    palace: ["The Palace"],
  },
  ring: ["The Ring", "Boulevard", "Promenade"],
  avenue: ["King's Avenue", "Victoria Avenue", "Park Avenue", "Queen's Avenue"],
};

const PROFILES: readonly PlannedProfile[] = [westernEuropean].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** The planned profile of a culture, or undefined (the strategy then refuses with invalid-params). */
export function plannedProfile(culture: string): PlannedProfile | undefined {
  return PROFILES.find((p) => p.id === culture);
}
export function plannedProfileIds(): string[] { return PROFILES.map((p) => p.id); }
