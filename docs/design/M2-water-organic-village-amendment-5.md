---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-11-19"
caller-mode: "human"
change-count: 2
cross-cutting-count: 1
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 3
downstream-docs-count: 0
ready-to-apply: true
status: proposed
---

# M2 amendment 5: main-street spines to bridges, the castle and an off-market cathedral

Source: Alexey, 2026-11-19, after card 16a. Decisions from the interview: the rule covers **both** town
strategies (`organic.streets` and `organic.wards`), not villages. The major place of worship is
included **conditionally**: today it always sits beside the plaza, so the rule does nothing for it
until a later change moves it. Spines are **named from the culture profile** ("Bridge Street",
"Castle Street"), and an edge that already has a name keeps it.

## 1. Change Set

[C1] CROSS-CUTTING / changed data contract: which edges are main streets. Today a main street is an
     approach route inside R (`organic.streets`) or a shortest gate→plaza path (`organic.wards`). Now
     it also includes **spines**: shortest paths on the existing street graph from each bridge, the
     citadel, and an off-market major place of worship to the main market. Spines don't add edges,
     they only upgrade them.
[C2] CROSS-CUTTING / changed data contract: `CultureProfile` gains `streets` (spine names). The
     interface isn't implemented yet (Step 17a), so no code consumes it today.

## 2. Patches

#### [C1] Spines

**§6.5.1 step 3**
Replace:
> 3. **Main streets.** The approach routes inside R, joined at the plaza.

With:
> 3. **Main streets.** The approach routes inside R, joined at the plaza. Spines (§6.5.7) are added
>    after step 7. [Amendment 5]

**§6.5.1 step 7**
Replace:
> 7. **Walls, gates, citadel, quays, crossings** (FR-31…36); the wall ring per FR-33.

With:
> 7. **Walls, gates, citadel, quays, crossings** (FR-31…36); the wall ring per FR-33. Then the
>    main-street spines (§6.5.7). [Amendment 5]

**§6.5.1 step 9**
Replace:
> Then remove streets left with no lots and no through role (approach routes are kept).

With:
> Then remove streets left with no lots and no through role (approach routes and main streets,
> spines included, are kept). [Amendment 5]

**§6.5.2 step 4**
Replace:
> 4. **Streets.** Main streets are shortest paths on the patch-edge graph from each gate to the plaza.
>    Outer roads run from the gates to approach entries via §6.3.

With:
> 4. **Streets.** Main streets are shortest paths on the patch-edge graph from each gate to the plaza.
>    Outer roads run from the gates to approach entries via §6.3. After the bridges, the main-street
>    spines (§6.5.7) are added, before the ward interiors are cut. [Amendment 5]

**New §6.5.7** (insert after §6.5.6, before §6.6)
> #### 6.5.7 Main-street spines [Amendment 5]
> Both town strategies, not villages. A spine joins a landmark that draws traffic to the main market
> as a main street.
> - **Targets**, in this order: each bridge, nearest the market first (ties by edge id; an island
>   crossing, i.e. two bridges and the island junction, counts as one target); then the citadel, if
>   any; then the major place of worship, **only if its site does not face the main market** (today
>   it always does, so this target is empty).
> - **Anchor.** For a bridge, the bridgehead farther from the market, so the path runs over the
>   bridge. For the citadel, its gate if its wall has one, else the street node nearest its footprint.
>   For worship, the street node nearest its site.
> - **Path.** The shortest path by length on the current street graph from the anchor to the main
>   market node, over existing edges only. It stops early at the first node already on an approach
>   route or main street. For a bridge, it also continues past the far bridgehead to the nearest
>   approach route or main street on that bank within the town (core envelope or city patches), if
>   there is one; otherwise it ends at the bridgehead.
> - **Upgrade.** Every edge on the path without a `crossing` becomes role `main` and class `street`,
>   at the main-street width (unless its class is already `street` or wider, which is kept). Edges with
>   a `crossing` (the bridge itself) keep their class and width. No edge is added, and no wall crossing
>   is created, so FR-33's gates are unaffected.
> - **Names.** Edges that already have a `name` keep it. The rest take the profile's
>   `streets.<kind>[k]`, where k is the 0-based index of the spine among targets of that kind. Past
>   the end of the list they stay unnamed.
> - A target with no path (unreachable) is skipped and logged at DEBUG.

**§3, after FR-43** (insertion)
> - FR-44 [REQUIRED] — Main-street spines [Amendment 5] (§6.5.7): in both town strategies, every
>   bridge, the citadel and an off-market major place of worship are joined to the main market by
>   main streets, named from the culture profile.

**§13 Success Criteria, after the "Islands" bullet** (insertion)
> - Spines [Amendment 5] (20 seeds; town, river-town, walled-town, city, ward-town, ward-city): from
>   each bridge's far bridgehead and from the citadel's anchor, a path of `street`-class-or-wider
>   edges (plus the bridge) reaches the main market. The test counts bridge spines and citadel
>   spines over all seeds and fails if either count is 0. The ward-city sweep has at least one
>   street named "Bridge Street".

#### [C2] Profile spine names

**§6.8 interface**
Replace:
>   names: { market: string; castle: string; marketCross: string };

With:
>   names: { market: string; castle: string; marketCross: string };
>   streets: { bridge: string[]; castle: string[]; worship: string[] };   // spine names, §6.5.7 [Amendment 5]

**§6.8 `western-european` paragraph**
Replace:
> list); market names as today ("Market Place", "Market Cross"), castle "The Castle"; goods

With:
> list); market names as today ("Market Place", "Market Cross"), castle "The Castle"; spine streets
> bridge "Bridge Street", "Bridgegate", "Bridge End", castle "Castle Street", worship "Minster
> Street" [Amendment 5]; goods

**Header**: append `; [5](M2-water-organic-village-amendment-5.md) (2026-11-19, main-street spines to
bridges, castle, off-market cathedral; approved, folded in)` to **Amendments:**.

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 3 (main streets) | UPDATE | patch above |
| §6.5.1 step 7 (walls … crossings) | UPDATE | spines run after crossings, since bridges must exist first |
| §6.5.1 step 9 (prune keeps approach routes) | UPDATE | also keeps main streets, which the code already does (`pruneStreets` keeps `main`) |
| §6.5.2 step 4 (gate→plaza) | UPDATE | patch above; spines run before the ward cuts, so lots see final widths |
| §6.5.2 step 6 / FR-32 (blocks, lots) | UNAFFECTED | spines are final before blocks in both strategies |
| FR-31 (extra bridges link major streets) | UNAFFECTED | still chooses bridges; spines only connect them onward |
| FR-33 (every street crossing the wall does so at a gate) | UNAFFECTED | spines use existing edges only, and those already obey FR-33 |
| FR-34 (citadel) | UNAFFECTED | the footprint and wall are unchanged; its anchor is read from them |
| FR-35 (principal worship at the main market) | UNAFFECTED | that's why the worship target is conditional |
| §6.5.5 wealth (+0.15 on an approach/main street) | UNAFFECTED (intended) | spine lots get the bonus; the gradient invariant is checked by 17c, which now runs after the spines |
| §6.4 islands | UNAFFECTED | an island crossing is one spine target |
| INV-05, INV-07, INV-08 | UNAFFECTED | no geometry or node type changes; bridgeheads keep their type |
| §7.4 output model (`StreetEdge.class`, `name`) | UNAFFECTED | existing fields, new values only |
| Performance criteria (city < 20 s) | UNAFFECTED | a few shortest paths per town |
| Card 16a (done) | UNAFFECTED | its bridge-end rule stands; spines start from bridges that lead somewhere |
| Card 16c (running) | UNAFFECTED | the approach-route fix is still needed; spines are a separate pass |
| Card 17a (culture) | UNAFFECTED | the `streets` field is added by 17b2; 17a may add it too, unused |
| Card 17b (islands) | UNAFFECTED | its island crossings feed 17b2 |
| Card 17c (wealth) | UPDATE | depends on 17b2 (wealth must see the final main streets) |
| Card 17g (gallery, README) | UPDATE | the README mentions spines |
| §13 | UPDATE | Spines criterion |
| New §6.5.7, FR-44, card 17b2 | NEW | above / §6 |

#### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.8 interface and `western-european` | UPDATE | patches above |
| FR-43 (unknown culture refused) | UNAFFECTED | registry behaviour unchanged |
| Card 17a's byte-identical test | UNAFFECTED | the names are unused until 17b2; 17a's hashes predate the spines |

## 4. Contradiction Check

Paired: §6.5.2 step 4 "main streets are shortest paths from each gate to the plaza" ↔ §6.5.7 spines.
  Verdict: CONFLICT as written (a spine is a main street but not a gate→plaza path).
  Resolution: step 4 now names the spines explicitly (patch above).
Paired: §6.5.1 step 9 pruning ↔ spines. Spines are role `main`, which the pruning keeps. Holds.
Paired: §6.5.5 wealth invariant (centre beats the rim by ≥ 0.3) ↔ spine bonus near the citadel. Both
  can hold, since the bonus is 0.15, below the 0.3 margin. 17c verifies this, after 17b2.

## 5. Invariant Ledger

| Value | Invariant | Supplied number | Verify? |
|---|---|---|---|
| spine width | equals the strategy's existing main-street width | unchanged (6 m in wards) | no |
| bridge far-bank continuation reach | stays within the town (envelope / city patches); never builds new edges | none | no |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 17b2 — Main-street spines | NEW | — | [C1], [C2] |
| Step 17c — Wealth and wealth-driven lots | CHANGED (depends only) | no | [C1] |
| Step 17g — Gallery and docs | CHANGED (README line) | no | [C1] |

**Step 17b2 — Main-street spines to bridges, the castle and an off-market cathedral.**  model: sonnet · parallel-ok: no · depends: Step 17b
Goal: in both town strategies, every bridge and the citadel reach the main market along main streets named from the culture profile.
Read: §6.5.7, FR-44, §6.5.1 (steps 3, 7, 9), §6.5.2 (step 4), §6.8 (interface, `western-european`), §13 (Spines)
Files: packages/layers/src/shared/spines.ts (new), src/strategies/{organic-streets,organic-wards}.ts, src/culture/** (the `streets` field), test/spines.test.ts (new)
Do:
- add `streets` to `CultureProfile` and to `western-european` per §6.8
- one shared `addSpines(g, …)` per §6.5.7, called in `organic.streets` after step 7 (crossings) and in `organic.wards` after the bridges and the gate→plaza walk, before the ward cuts
- test per §13 Spines; count bridge and citadel spines over all seeds and fail on 0
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/spines.test.ts packages/layers/test/town.test.ts packages/layers/test/city.test.ts packages/layers/test/wards.test.ts` passes (shared code: AGENTS.md step 5).
Out of scope: wealth, markets, civic; new street edges.

**Step 17c (CHANGED)**: header `depends: Step 17b` → `depends: Step 17b2`. Rest unchanged.

**Step 17g (CHANGED)**: README bullet `README: culture profiles (and how to add one), wealth, markets,
civic buildings, …` gains "main-street spines" after "culture profiles (and how to add one)".

## 7. Downstream Contracts

None. No drafted downstream doc consumes M2's main-street rule or `CultureProfile` (M3 and M4 are
`planned`).

## 8. Open Questions

None. Alexey decided scope, cathedral handling and names on 2026-11-19.
