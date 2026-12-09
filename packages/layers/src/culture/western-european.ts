// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The default culture profile (§6.8): English-flavoured names, churches and cathedrals. The name lists
// are those the town and village strategies used before the profile existed (their order is part of
// the determinism contract: changing one changes generated output).
import type { CultureProfile } from "./profile.ts";

const PARISH = ["St Mary", "St Peter", "St Paul", "St Michael", "St Nicholas", "St Martin", "St Giles", "St Andrew", "All Saints", "St Laurence",
  "St Botolph", "St Clement", "St Helen", "St Margaret", "St John", "Holy Cross", "St Swithin", "St Olave", "St Mildred", "St Bride"].map((s) => `${s}'s Church`);
const VILLAGE = ["St Mary", "St Andrew", "St Michael", "All Saints", "St Peter", "St Lawrence", "Holy Trinity", "St Giles", "St Margaret", "St John"].map((s) => `${s}'s Church`);

export const westernEuropean: CultureProfile = {
  id: "western-european",
  worship: {
    principal: { type: "church", names: PARISH },
    major: { type: "cathedral", names: ["Cathedral Church of St Mary"] },
    minor: { type: "church", names: PARISH },
    village: { type: "church", names: VILLAGE },
  },
  names: { market: "Market Place", castle: "The Castle", marketCross: "Market Cross" },
  streets: { bridge: ["Bridge Street", "Bridgegate", "Bridge End"], castle: ["Castle Street"], worship: ["Minster Street"] },
  marketGoods: [{ goods: "fish", name: "Fish Market" }, { goods: "cattle", name: "Cattle Market" }, { goods: "hay", name: "Hay Market" }, { goods: "corn", name: "Corn Market" }],
  civic: [
    { type: "townhall", use: "civic", minPopulation: 1000, site: "market", areaM2: [200, 500], name: "Town Hall" },
    { type: "guildhall", use: "civic", minPopulation: 10000, site: "market", areaM2: [300, 700], name: "Guildhall" },
    { type: "bishops-palace", use: "religious", minPopulation: 0, site: "cathedral", requires: ["major-worship"], areaM2: [240, 900], name: "Bishop's Palace" },
    { type: "hospital", use: "civic", minPopulation: 3000, site: "gate", areaM2: [300, 700], name: "St X's Hospital" },
    { type: "customhouse", use: "civic", minPopulation: 0, site: "quay", requires: ["port"], areaM2: [200, 500], name: "Custom House" },
    { type: "exchange", use: "civic", minPopulation: 25000, minYear: 1550, site: "main-street", areaM2: [300, 700], name: "The Exchange" },
    { type: "almshouse", use: "civic", minPopulation: 5000, site: "edge", areaM2: [200, 500], name: "Almshouses" },
    { type: "mint", use: "civic", minPopulation: 0, site: "core", requires: ["mint"], areaM2: [200, 500], name: "The Mint" },
  ],
  noxious: [
    { kind: "tannery", minPopulation: 1500, site: "downstream", name: "Tan Yard" },
    { kind: "dyehouse", minPopulation: 6000, site: "downstream", name: "Dye House" },
    { kind: "slaughterhouse", minPopulation: 4000, site: "gate", name: "Slaughterhouse" },
  ],
};
