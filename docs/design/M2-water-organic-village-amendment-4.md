---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-20"
caller-mode: "human"
change-count: 6
cross-cutting-count: 5
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
ready-to-apply: true
status: folded
---

# M2 — Amendment 4 (CP-M2b: townscape — islands, culture profile, markets, wealth, civic buildings)

Source: Alexey's CP-M2b gallery review and answers, 2026-11-20. He accepted the orchestrator's
recommendations: river islands in the town's reach; a culture profile in M2 that reproduces today's
output; several typed markets; a wealth gradient that **changes geometry** ("a trader's house will be
bigger than a fisherman's"); civic buildings by population threshold. Real non-European cultures
and mixes stay roadmap OQ-2 (later). The ward-city "bridges to nowhere" bug is card 16a (already
dispatched, not part of this amendment).

## 1. Change set
```
[C1] CROSS-CUTTING / changed lifecycle — river islands are placed in the town's reach first; a crossing
     whose line meets an island becomes two bridges joined by a street node on the island.
[C2] CROSS-CUTTING / new entity kind (code-level) — CultureProfile: worship types by rank, names, civic
     set, market goods. Landmark types and names come from the profile; one profile, `western-european`,
     reproduces today's output byte-for-byte. New param `culture` (town and village layers) and
     SettlementRequest.culture.
[C3] CROSS-CUTTING / changed data contract — a town has one main market plus typed secondary markets
     by population (tag `goods`), sited at gates, outer approaches and the waterfront.
[C4] CROSS-CUTTING / changed data contract + lifecycle — every town lot gets a wealth value (tag
     `wealth`), districts get `District.wealth`; wealth sets lot frontage width and storeys, and core
     derivation draws merchant/courtyard houses on rich lots.
[C5] CROSS-CUTTING / new entity kind (landmark types) — civic buildings from the profile by population,
     site and preconditions (town hall, guildhall, bishop's palace, hospital, custom house, almshouse,
     mint). New SettlementRequest.capital and .mint (mint defaults to capital).
[C6] ADDITIVE — §13 kind assertions and gallery checks for C1–C5.
```

## 2. Patches (folded into the doc)

**P1 — §2 Behavioural spec, new items 13–15**
> 13. A town has a recognisable social geography: lots get richer towards the market, along main
>     streets and on the waterfront. Rich lots are wider and taller and carry merchant or courtyard
>     houses; poor lots are narrow terraces; the shantytown is poorest. [Amendment 4]
> 14. Landmarks follow a culture profile: places of worship by rank, civic buildings by population
>     (town hall, hospital, custom house in ports, …) and their names. M2 ships one profile,
>     `western-european`. Larger towns have several markets with distinct goods. [Amendment 4]
> 15. A river island lies in the town's reach when the town has one, and a bridge may use it as a
>     stepping stone. [Amendment 4]

**P2 — FR-35 (replace)**
> FR-35 [REQUIRED] — Markets and worship [Amendment 4]. The main market (plaza) is an `open` lot with
> a `market` landmark (§6.5.1 step 2). Secondary markets: `extraMarkets = floor(P /
> MARKET_EXTRA_POPULATION)`, each an `open` lot of 600–1 500 m² with a `market` landmark tagged
> `goods=<g>`, sited per §6.5.4. Worship comes from the culture profile (§6.8): a principal place of
> worship at the main market; a major one at P ≥ `CATHEDRAL_POPULATION`; minor ones at about one per
> `PARISH_POPULATION`. Landmark `type` and `name` come from the profile.

**P3 — new FR-41, FR-42, FR-43 (Shared settlement machinery)**
> - FR-41 [REQUIRED] — Wealth [Amendment 4] (§6.5.5): every town lot carries tag `wealth=<0.00–1.00>`;
>   every town district gets `District.wealth` = mean of its lots. Wealth drives lot frontage width
>   (FR-32) and `lot.storeys`. Villages: no wealth tags (unchanged).
> - FR-42 [REQUIRED] — Civic buildings [Amendment 4] (§6.5.6): the culture profile's civic set is
>   placed by population, site and preconditions, each as a `civic` (or `religious`) lot with a landmark
>   and footprint.
> - FR-43 [REQUIRED] — Culture profiles [Amendment 4] (§6.8): param `culture` (town and village
>   layers; default `western-european`). An unknown culture is refused (`invalid-params`, message lists
>   the known profiles).

**P4 — FR-32 (append)**
> Lot frontage width depends on lot wealth (§6.5.5); the depth rule is unchanged. [Amendment 4]

**P5 — FR-40 (append)**
> Rich town lots (tag `wealth` ≥ `WEALTH_MERCHANT`) get merchant houses, and courtyard houses where
> large enough (§6.6). Lots without a `wealth` tag behave as before. [Amendment 4]

**P6 — §6.2 step 5 (replace the island sentence)**
> Islands are lens polygons placed where width is ≥ 30 m and spaced at least 8 widths apart. The first
> island goes to the eligible reach nearest the frame centre (the settlement's centre), if one lies
> within `ISLAND_TOWN_REACH` (0.15 × frame side) of it; further islands follow along the river. Each
> is subtracted from the river polygon as a hole. [Amendment 4]

**P7 — §6.4 Crossings, new bullet after "Geometry"**
> - **Islands** [Amendment 4]. If a candidate crossing line meets an island, the crossing becomes two
>   bridges, each over the same river body, joined by a `junction` node on the island; W for the type
>   and span rules is the wider of the two spans. Among sites within the search window, a site via an
>   island wins when its wider span is ≤ 1.2 × the narrowest plain site. An island inside the envelope
>   is land for growth and lots like any bank.

**P8 — §6.5.1 step 8 and step 10 (replace)**
> 8. **Blocks and lots** (FR-32). Lot depth is 25–60 m in the core, shallower in suburbs. Frontage
>    width comes from wealth (§6.5.5): wealth is computed per frontage segment before subdivision.
> 10. **Wealth, markets, civic, landmarks, districts, shantytown** (FR-35, FR-37, FR-38, FR-41,
>    FR-42), in that order: wealth is final before markets and civic sites take lots.

**P9 — §6.5.2 step 2 and step 6 (append)**
> Secondary markets and civic buildings take cells or lots per §6.5.4 and §6.5.6; wealth per §6.5.5
> uses distance from the plaza cell. [Amendment 4]

**P10 — §6.5.3 (append)**
> The village church's `type` and name come from the culture profile's `village` worship rank.
> [Amendment 4]

**P11 — new §6.5.4 Markets, §6.5.5 Wealth, §6.5.6 Civic buildings**
> #### 6.5.4 Secondary markets [Amendment 4]
> - Count per FR-35. Candidate sites, in order: the waterfront (river or quay bank, ≤ 150 m from water)
>   for `fish` if the town has water; just inside a gate (walled) or where an approach road enters the
>   envelope (unwalled) for `cattle`, `hay`, `corn`, cycling through the profile's goods list; never
>   within 250 m of another market.
> - Each takes the lots of one frontage run (merged into one `open` lot, 600–1 500 m²) and gets a
>   `market` landmark, tag `goods`, name from the profile (e.g. "Fish Market", "Haymarket").
>
> #### 6.5.5 Wealth [Amendment 4]
> - For a frontage point p: `w = clamp((1 − d/R_core)^1.5, 0, 1)` with d the Euclidean distance to the
>   main market, plus bonuses: +0.20 facing a market, +0.15 on an approach/main street, +0.10 on the
>   waterfront of a port, then noise ±0.05 from stream `[seed, layer, "wealth", segmentId]`, clamped to
>   [0, 1]. Suburb lots: `min(w × 0.6, 0.5)`. Shanty lots: `min(w, 0.1)`. Quantized to 0.01.
> - Frontage width: `width = lerp(5.5, 20, w^1.5) ± 1 m` (rich ≈ 12–20 m: merged burgage plots;
>   poor ≈ 5.5–8 m).
> - Storeys (core): w < 0.3 → 2; 0.3–0.7 → 2–3; ≥ 0.7 → 3–4. Suburbs: 1–2. Shanty: 1.
> - Invariant: the mean wealth of lots within 0.3 R_core exceeds that beyond 0.7 R_core by ≥ 0.3, and
>   the mean frontage of the top wealth decile is ≥ 1.5 × that of the bottom decile.
>
> #### 6.5.6 Civic buildings [Amendment 4]
> - The profile's civic set is a list of rules `{ type, use, minPopulation, site, requires? }`, applied
>   in list order. Site kinds: `market` (a lot facing the main market), `cathedral` (adjacent to the
>   major place of worship), `gate` (just inside a gate, or where an approach enters the envelope),
>   `quay` (fronting a quay), `edge` (a core lot near the envelope edge), `core` (any core lot).
> - Each takes 1–3 adjacent lots on one frontage (merged; the area per type is in the profile), with
>   lot `use` from the rule, a landmark of the rule's `type` with a footprint (no derived buildings
>   under it) and a name from the profile. A rule with no free site is skipped and logged at INFO.

**P12 — new §6.8 Culture profiles**
> ### 6.8 Culture profiles (`layers/src/culture/`) [Amendment 4]
> ```ts
> interface CultureProfile {
>   id: string;
>   worship: Record<"principal" | "major" | "minor" | "village", { type: string; names: string[] }>;
>   names: { market: string; castle: string; marketCross: string };
>   marketGoods: { goods: string; name: string }[];          // order = siting priority after `fish`
>   civic: { type: string; use: "civic" | "religious"; minPopulation: number;
>            site: "market" | "cathedral" | "gate" | "quay" | "edge" | "core";
>            requires?: ("port" | "major-worship" | "mint")[];
>            areaM2: [number, number]; name: string }[];
> }
> function cultureProfile(id: string): CultureProfile | undefined;   // registry, sorted ids
> ```
> `western-european` (the default): worship principal/major/minor/village = `church`/`cathedral`/
> `church`/`church`, names as today ("Cathedral Church of St Mary", "St X's Church" from the current
> list); market names as today ("Market Place", "Market Cross"), castle "The Castle"; goods
> fish/cattle/hay/corn. Civic set [all VERIFY]:
>
> | type | use | min P | site | requires | name |
> |---|---|---|---|---|---|
> | `townhall` | civic | 1 000 | market | | Town Hall |
> | `guildhall` | civic | 10 000 | market | | Guildhall |
> | `bishops-palace` | religious | — | cathedral | major-worship | Bishop's Palace |
> | `hospital` | civic | 3 000 | gate | | St X's Hospital |
> | `customhouse` | civic | — | quay | port | Custom House |
> | `almshouse` | civic | 5 000 | edge | | Almshouses |
> | `mint` | civic | — | core | mint | The Mint |
>
> Profile ids and landmark types are open strings; adding a profile is adding a module. Mixed
> profiles (e.g. by district) are roadmap OQ-2, not M2.

**P13 — §7.1 SettlementRequest (add fields)**
> `culture?: string; // default "western-european" [Amendment 4]`
> `capital?: boolean; // default false [Amendment 4]`
> `mint?: boolean;    // default = capital; true for a mint town (e.g. near gold mines) [Amendment 4]`
> Routing: all three go to the town (or village) layer params; the planner resolves `mint` = `mint ?? capital`. Refusal: unknown culture.

**P14 — §6.7 CityParams (add row)**
> | (none) | `culture`, `capital`, `mint` — not in CityParams v1; default culture, `capital` and `mint` false. Listed for
> CityParams v2 (with road bearings and river flow). [Amendment 4] |

**P15 — §8 Data model**
> "M2 adds **no** schema fields" — unchanged (all via tags, open types, `District.wealth` from M1).
> §8.1 Tags in use: add lots `wealth=<0.00–1.00>`; landmarks `goods=fish|cattle|hay|corn`,
> `rank=cathedral|parish` unchanged (meaning major/minor in the profile).
> Landmark `type` values: add `townhall`, `guildhall`, `bishops-palace`, `hospital`, `customhouse`,
> `almshouse`, `mint` (plus whatever a profile names).
> §8.2 size model: built-area estimate uses the mean lot area **under the wealth width curve**
> (expected width × mean depth), not a fixed lot width.
> New constants (tuning.ts, VERIFY): `MARKET_EXTRA_POPULATION` 12 000 (a pre-industrial market served
> ~10–15k people); `ISLAND_TOWN_REACH` 0.15 × frame side; `WEALTH_MERCHANT` 0.7.

**P16 — §6.6 Building derivation (replace "Wide lot" bullet, add two)**
> - **Wide lot, no wealth tag or wealth < `WEALTH_MERCHANT`:** a detached house set back 2–6 m from the
>   frontage, with an optional outbuilding (as before).
> - **Merchant house** (town lot, wealth ≥ `WEALTH_MERCHANT`, width ≥ 12 m): a front range on the full
>   width, depth U[12, 18] m, plus a rear warehouse or wing.
> - **Courtyard house** (as above and lot area ≥ 600 m²): front range, two side ranges and a rear range
>   around an open court of ≥ 25% of the enclosed area.
> - Narrow-lot rule unchanged. Properties unchanged (inside lot, no overlaps, ≥ 12 m², quantized).

**P17 — §13 Success criteria (add)**
> - Culture: with `culture` absent, the culture refactor alone (card 17a) leaves every preset's output
>   hash unchanged; an unknown culture is refused naming the known ones.
> - Wealth (towns and city, 20 seeds): the §6.5.5 invariants hold; the city has ≥ 1 courtyard house.
> - Markets: city (P 40 000) has 4 markets including a `fish` market; town (P 4 000) has 1.
> - Civic: city has townhall, guildhall, bishops-palace, hospital, almshouse; port-town has a
>   customhouse; a town with `mint: true` has a mint, with `capital: true, mint: false` none; no rule
>   fires below its population or without its precondition.
> - Islands: in river-town, the island lies within `ISLAND_TOWN_REACH` of the frame centre in ≥ 80% of
>   seeds and at least one crossing uses an island in ≥ 50% of seeds [VERIFY].
> - All §13 Shape, performance and lot-count criteria still hold.

## 3. Impact table
| Consumer | Resolution |
|---|---|
| §2 items 2, 6, 9 | UNAFFECTED (islands still requested features; crossings still chosen; lots still face streets) — new items 13–15 (P1) |
| FR-31 crossings, bridge cap | UNAFFECTED — an island crossing is one crossing for the cap (two bridge edges) → stated in P7 |
| FR-32 lots | UPDATE (P4) |
| FR-33 walls / gates | UNAFFECTED — gates are inputs to market and civic siting |
| FR-35 | UPDATE (P2) |
| FR-36 quays | UNAFFECTED — consumed by `fish` market and `customhouse` siting |
| FR-37 shanty | UNAFFECTED — wealth cap 0.1 stated in §6.5.5 |
| FR-38 districts | UNAFFECTED for `use`; districts gain `wealth` (M1 field) via FR-41 |
| FR-40 derivation | UPDATE (P5, P16) |
| §6.2 step 5 | UPDATE (P6) |
| §6.4 | UPDATE (P7) |
| §6.5.1 steps 8, 10 | UPDATE (P8); steps 1–7, 9 UNAFFECTED |
| §6.5.2 | UPDATE (P9) |
| §6.5.3 villages | UPDATE (P10), worship names only |
| §6.6 | UPDATE (P16) |
| §6.7 CityParams | UPDATE (P14) |
| §7.1 SettlementRequest | UPDATE (P13) |
| §7.2 WaterSpec `islands` | UNAFFECTED (count only) |
| §7.3 presets | UNAFFECTED (defaults give the western profile; river-town keeps 1 island) |
| §7.5 strategy params | UNAFFECTED (rule: keys = routed request fields; `culture`, `capital`, `mint` follow it) |
| §8 / §8.1 / §8.2 | UPDATE (P15) |
| INV-05 (water) | UNAFFECTED — each island bridge crosses only its river body (P7) |
| INV-07 (connectivity) | UNAFFECTED — island node joins both banks |
| INV-L1/L2 (lots) | UNAFFECTED — merged market/civic lots are ordinary lots |
| Size model lot-count ±10% | UNAFFECTED for counts (residential lots still target N); built-area estimate UPDATE (P15) |
| §13 Shape thresholds | UNAFFECTED as thresholds; RISK: wider rich lots and an island in the reach may move compactness → done-checks run 20-seed shape sweeps |
| §13 Performance (city < 20 s) | UNAFFECTED as target; RISK noted for card 17c |
| Gallery (FR-82) | UPDATE — regenerate (card 17g) |
| Cards 1–16 | No change; DELTA work is in the new cards below |

## 4. Contradiction check
1. FR-35 "a `church` at the market" vs P12 (profile-driven types): resolved by P2 (type from the
   profile; the western profile gives `church`).
2. §8.1 `rank=cathedral|parish` vs profile ranks principal/major/minor: tag values kept for
   compatibility; P15 states their meaning (major/minor). No test changes.
Checked, no conflict: island bridges vs bridge cap (one crossing each); merged civic lots vs
lot-count accuracy (counts residential + agricultural only, §13); `District.wealth` is an M1 field.

## 5. Invariant ledger
| Value | Invariant | Note |
|---|---|---|
| `MARKET_EXTRA_POPULATION` 12 000 | one market per ~10–15k pre-industrial people; towns < 12k have one | VERIFY in gallery |
| wealth curve exponent 1.5, bonuses | §6.5.5 gradient and decile invariants | VERIFY by sweep |
| width lerp 5.5–20 m | rich plots 12–20 m (merged burgages), poor ≥ 5.5 m (a narrow house still ≥ 12 m² footprint) | VERIFY |
| `WEALTH_MERCHANT` 0.7 | roughly the top 15–25% of core lots | VERIFY |
| courtyard lot ≥ 600 m² | a court ≥ 25% of the enclosure fits with 6 m ranges | VERIFY |
| `ISLAND_TOWN_REACH` 0.15 × side | inside the built area of a typical river-town (R_core ≈ 0.12–0.2 side) | VERIFY |
| civic thresholds | ordered so that a P 4 000 town has a town hall and hospital, not a guildhall | VERIFY |

## 6. Re-issue list (NEW cards, after 16a; sequential unless noted)
- **17a** Culture profile module + western-european; refactor names/types through it; `culture`
  param and request field; output hash unchanged. (sonnet)
- **17b** Islands in the town reach + island bridges (§6.2 step 5, §6.4). (sonnet)
- **17c** Wealth: per-frontage wealth, wealth-driven frontage width and storeys, tags, District.wealth,
  built-area estimate. (sonnet; opus after two fails)
- **17d** Merchant and courtyard houses in core derivation (§6.6). (sonnet)
- **17e** Secondary markets (§6.5.4). (sonnet)
- **17f** Civic buildings (§6.5.6), `capital`, `mint`. (sonnet)
- **17g** Gallery regenerate + README (culture, wealth, markets, civic) + `BURGWRIGHT_SWEEP_SEEDS=3
  npm run check`. (haiku)
Full card texts are folded into §10.

## 7. Downstream contracts
None drafted (M3, M4 not drafted). Note for M4's renderer: tags `wealth`, `goods`, new landmark types.
FMG side: CityParams v2 wish-list gains `culture`/`capital`/`mint` (with road bearings, river flow).

## 8. Open questions — resolved by Alexey 2026-11-20
1. School: dropped from M2 (pre-modern grammar teaching happened in churches).
2. Mint: its own flag `mint`, default = `capital`, overridable (a mint town may sit by gold mines).
Approved 2026-11-20 ("All good"); folded.
