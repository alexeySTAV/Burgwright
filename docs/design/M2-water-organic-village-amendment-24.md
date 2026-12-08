---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-09"
caller-mode: "human"
change-count: 7
cross-cutting-count: 6
contradictions-found: 3
contradictions-resolved: 3
open-questions-count: 2
reissue-count: 10
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 Amendment 24: land-value field before plots

Inputs: Alexey's decision of 2026-12-10 ("option two with your recommendations in"), the
interview of 2026-12-09 (sites mixed, era-scaled hump, noxious trades placed, M3a gets the
contract only), research note `docs/research/land-value.md` (c099825, 3140c5e).

Why: wealth is computed after geometry, from distance to the main market. The street rank
(street class + g) sets plot widths, and the wealth tag sets the households, so two proxies
disagree. The frontage-decile rule held only through ~8% amalgamation (CI city s0 9.4 vs 8.1;
courtyard 0). Several markets (M3a) and financial quarters (the exchange) cannot be expressed
today. A24 computes one land-value field before plots, from reserved attractor sites. Rank,
wealth, household and plot width follow from it, at each slot of a series.

## 1. Change Set

```
[C1] CROSS-CUTTING / altered lifecycle: new step 5b "Attractor sites" between walls/quays (step 5)
     and the block split (step 6). Secondary markets become reserved polygons (were merged lots
     after wealth). Civic and noxious sites become reserved frontage points, claimed after the
     partition.
[C2] CROSS-CUTTING / new entity kind: land-value field (new §6.5.8, new FR-45), an attractor-type
     registry, step 7b "Land-value field" between reserves and plots, and attractor tags on
     source entities so the field can be rebuilt from the model.
[C3] CROSS-CUTTING / changed data contract: street rank (§6.5.1 step 8, FR-36) from the
     frontage value V = C × street factor, not from distance bands and g.
[C4] CROSS-CUTTING / changed data contract: wealth (§6.5.5, FR-41) = f(C, A) with an era-scaled
     hump, evaluated per slot before the household. The household is drawn per slot, its plot
     width follows the household (planned amalgamation). Replaces post-partition draw +
     amalgamation.
[C5] CROSS-CUTTING / new entity kind: noxious trades (tannery, dyehouse, slaughterhouse) placed
     in towns: culture profile list, landmarks, lot tag `trade=`.
[C6] CROSS-CUTTING / changed data contract: culture profile civic rules gain `minYear` and the
     site kind `main-street`; new civic type `exchange`.
[C7] CROSS-CUTTING / changed invariant: §13 Wealth criterion rewritten; new §13 Land value
     criterion.
```

## 2. Patches

#### [C1] Attractor sites before the split

**§6.5.1 step 5 — insertion after** the line `   the footprint.` (end of step 5), before step 6:

> 5b. **Attractor sites** [Amendment 24]. After walls, gates, quays and crossings, and before the
>    split, every attractor that is a site (§6.5.8 registry, column "placed in") is fixed. All
>    sites lie on mains, quays or the plaza boundary, because no other street exists yet.
>    - **Secondary markets** (§6.5.4): each reserves an irregular convex polygon of 600–1 500 m²
>      (scaled by P like the plaza), fronting a main at its site. The split treats it like the plaza.
>    - **Civic sites** (§6.5.6): each civic rule that fires gets a site point on a frontage of its
>      site kind. Points are ≥ 25 m apart. Nothing is reserved yet; the point is claimed after the
>      partition (step 10).
>    - **Noxious trades** (§6.8 `noxious`): each kind that fires gets a site point: on the
>      downstream bank where the river leaves the town outline (within 80 m inside it, on the
>      frontage of the nearest main or quay), or, without a river or for `site: gate`, on the
>      street just inside a gate (unwalled: where an approach enters the footprint). Kinds of one
>      town may share a site area; their points are ≥ 30 m apart.
>    - **Quay head** (ports): the street node where the main street nearest the market meets a
>      quay.
>    - Every source entity gets the tag `attractor=<type>` (§8.1) when it is emitted, so
>      `landValueFromModel` (§6.5.8) finds it. A site that finds no place is skipped and logged at
>      INFO, as a civic rule is today.

**§6.5.1 step 6 — What gets split**
Replace:
> The footprint minus streets, water, plaza and reserves (step 7) forms
>      cells.

With:
> The footprint minus streets, water, plaza, secondary-market reserves (step 5b) and reserves
>      (step 7) forms cells.

**§6.5.1 step 10**
Replace:
> 10. **Wealth, markets, civic, landmarks, districts, shantytown** (FR-35, FR-37, FR-38, FR-41,
>     FR-42), in that order: wealth is final before markets and civic sites take lots. [Amendment 4]

With:
> 10. **Claims, landmarks, districts, shantytown** (FR-35, FR-37, FR-38, FR-42), in that order
>     [Amendment 24]. Wealth and households are already set per slot (step 8, §6.5.5), and
>     secondary markets are already reserves (step 5b). Claims:
>     - each civic site point takes the 1–3 plots whose frontage lies within 15 m of it, merged
>       (§6.5.6);
>     - each noxious site point takes the 2–6 plots whose frontage midpoint lies within 40 m of
>       it. They become `household=workshop`, tag `trade=<kind>`, with the kind's landmark
>       (`lot` = the nearest plot) at the site point.
>     - A claim never takes a plot already claimed, a merchant or inn plot, or a corner plot of
>       another claim. Claimed plots keep their field wealth.

**§6.5.1 step 9 — Served pass**
Replace:
> They are expected to find almost
>      nothing.

With:
> They are expected to find almost
>      nothing. They never remove an edge or node tagged `attractor` [Amendment 24].

**§6.5.4 Secondary markets**
Replace:
> - Each takes the lots of one frontage run (merged into one `open` lot, 600–1 500 m²) and gets a
>   `market` landmark, tag `goods`, name from the profile (e.g. "Fish Market", "Haymarket").

With:
> - Each is sited in §6.5.1 step 5b, before the split [Amendment 24]. It reserves a polygon of
>   600–1 500 m² fronting a main, which becomes one `open` lot with a `market` landmark (tags
>   `goods`, `attractor=market-secondary`) and a name from the profile (e.g. "Fish Market",
>   "Haymarket"). Candidate sites are as above, on mains: the waterfront main or quay nearest the
>   bank for `fish`, the main just inside a gate (or where an approach enters the footprint) for
>   the others.

**§6.5.6 Civic buildings**
Replace:
> - The profile's civic set is a list of rules `{ type, use, minPopulation, site, requires? }`, applied
>   in list order. Site kinds: `market` (a lot facing the main market), `cathedral` (adjacent to the
>   major place of worship), `gate` (just inside a gate, or where an approach enters the envelope),
>   `quay` (fronting a quay), `edge` (a core lot near the envelope edge), `core` (any core lot).

With:
> - The profile's civic set is a list of rules `{ type, use, minPopulation, minYear?, site,
>   requires? }`, applied in list order. A rule with `minYear` fires only when the layer's
>   `era.to` (1800 if absent) ≥ `minYear` [Amendment 24]. Site kinds, each resolved to a site
>   point in §6.5.1 step 5b and claimed in step 10 [Amendment 24]: `market` (the plaza frontage),
>   `cathedral` (the frontage next to the major place of worship's reserve, step 7; its point is
>   fixed when the reserve is placed), `gate` (the main just inside a gate, or where an approach
>   enters the footprint), `quay` (quay frontage nearest the quay head), `main-street` (a main
>   60–200 m from the plaza edge, not facing it), `edge` (a main within 60 m of the outline),
>   `core` (a main within 0.4 R_core of the market).

Replace:
> - Each takes 1–3 adjacent lots on one frontage (merged; the area per type is in the profile), with
>   lot `use` from the rule, a landmark of the rule's `type` with a footprint (no derived buildings
>   under it) and a name from the profile. A rule with no free site is skipped and logged at INFO.

With:
> - Each claims the 1–3 adjacent plots at its site point (§6.5.1 step 10; merged; the area per type
>   is in the profile), with lot `use` from the rule, a landmark of the rule's `type` (tag
>   `attractor=<type>` when the type is in the §6.5.8 registry) with a footprint (no derived
>   buildings under it) and a name from the profile. The landmark's `at` is the site point. A rule
>   with no site point or no free plot there is skipped and logged at INFO.

#### [C2] The land-value field

**New §6.5.8 — insertion after §6.5.7** (before `### 6.6`):

> #### 6.5.8 Land-value field [Amendment 24]
> Idea sources: `docs/research/land-value.md`: Lesger 2013 (Amsterdam 1832, two fields and a quiet
> ring), Hull 1347 rental (peak at the main-street × quay junction, decay d^-0.43), London 1693/4
> (street : lane : court ≈ 1 : 0.7 : 0.6; wards 4–7 : 1), Deneweth (Bruges). The field does not
> move streets. It is built in step 7b, after the reserves and before the plots, and evaluated at
> each slot of each series (step 8), at infill and ribbon plots (step 9) and at shanty lots.
>
> - **Two fields.** For a point p:
>   - commercial value `C(p) = 1 − Π_i (1 − c_i(p))` over the commercial terms (saturating: the
>     strongest attractor dominates, a second adds with diminishing returns);
>   - residential amenity `A(p) = clamp(Σ_j a_j(p), −1, 1)` over the amenity terms.
>
>   A term is `w × falloff(d)`, with d the distance to its source (point, polyline or polygon
>   edge; 0 inside a polygon) and w × the source's `weight` (default 1).
> - **Falloffs.** `power`: (1 + d/d0)^−k. `half`: 2^(−d/halfM). `band`: 1 within fullM, linear to
>   0 at zeroM.
> - **Registry** (`registerAttractor`; the type is the `attractor=` tag value). All weights and
>   radii are [VERIFY] against the invariants of §13 (Wealth, Land value):
>
>   | type | C term | A term | min year | placed in | source entity |
>   |---|---|---|---|---|---|
>   | `market-main` | 1.0, power d0 40 k 0.43 | −0.3, band 60/150 | — | step 2 | market landmark |
>   | `quay-head` | 0.8, power d0 40 k 0.43 | — | — | 5b | street node |
>   | `market-secondary` | 0.45, half 80 | −0.2, band 40/100 (goods `fish`, `cattle` only) | — | 5b | market landmark |
>   | `gate` | 0.45, half 80 | — | — | 5 | gate, or street node where an approach enters the footprint |
>   | `bridgehead` | 0.5, half 80 | — | — | 5 | bridgeHead node |
>   | `quay` | 0.5, half 80 | −0.4, band 30/100 | — | 5 | quay edge (polyline) |
>   | `customhouse` | 0.7, half 100 | +0.4, band 0/100 (cancels the working-quay penalty) | — | 5b | landmark |
>   | `exchange` | 0.9, half 150 | −0.5, band 80/150 | 1550 | 5b | landmark |
>   | `townhall`, `guildhall` | — | +0.4, half 250 | — | 5b | landmark |
>   | `cathedral` | — | +0.5, half 300 | — | 7 | landmark (major worship) |
>   | `castle` | — | +0.4, half 250 | — | 2 | landmark |
>   | `park` | — | +0.2, half 100 | — | 7 | park lot (area) |
>   | `tannery`, `dyehouse`, `slaughterhouse` | — | −0.8, band 100/250 | — | 5b | landmark |
>   | `planned-frontage` | — | +0.6, band 0/40 | 1600 | (M3a) | street edge (polyline); M2 never places it |
>
>   Implicit terms (no source entity): **periphery** A −0.3 × (1 − min(1, d_in/150 m)), with d_in
>   the distance inside the town outline (−0.3 outside it); **floodplain** A −0.4 on land less than
>   2 m above the nearest river's surface within 150 m of it; **wind** a stub (`STUBS.md`; resolved
>   by M3b, coal smoke): M2 never supplies a wind source, and a call with one fails loudly naming
>   the stub.
> - **Street factor** s (London 1693/4): plaza frontage and role `main`/spine 1.0; other
>   `street`-or-wider 0.85; `quay` 0.85; `lane` 0.7; `path` 0.5. The **frontage value** of a slot
>   is V = C(p) × s(edge) at the slot's frontage point p.
> - **Wealth base.** `W(p) = clamp(LV_W0 + LV_WA·A(p) + LV_WC·h(V), 0, 1)` with LV_W0 0.1, LV_WA
>   0.3, LV_WC 0.8 [VERIFY], and the hump h:
>   - h(V) = V for V ≤ `LV_RING_V` (0.75);
>   - above it, h falls linearly to h(1) = LV_RING_V × (1 − drop);
>   - drop = lerp(0.10, 0.35) over `era.to` 1600 → 1800 (clamped; 1800 if `era.to` is absent).
>     Before 1600 the busiest frontage is still nearly the richest (Hull 1347); by 1800 the rich
>     live in a ring just off it (Lesger).
>
>   §6.5.5 adds the noise and the suburb/shanty clamps.
> - **Rebuild from the model.** `landValueFromModel(model, layer)` collects the layer's entities
>   tagged `attractor=<type>` (position: landmark `at`, node `at`, gate `at`, edge `path`, lot
>   `area`), the town outline (§8.1), terrain and rivers, and `era.to`. For every plot frontage
>   point, it returns the same C and A as the field used during generation (paired contract,
>   §13 Land value).
> - **Interface** (`packages/layers/src/shared/landvalue/`, exported from the layers package):
>
>   ```ts
>   type Falloff = { kind: "power"; d0: number; k: number }
>                | { kind: "half"; halfM: number }
>                | { kind: "band"; fullM: number; zeroM: number };
>   interface AttractorSpec { type: string; c?: { w: number; falloff: Falloff };
>                             a?: { w: number; falloff: Falloff }; minYear?: number;
>                             onlyIfGoods?: string[] }
>   function registerAttractor(spec: AttractorSpec): void;   // refuses a duplicate type
>   function attractorSpec(type: string): AttractorSpec | undefined;
>   interface AttractorSource { type: string; at?: Vec; line?: Polyline; area?: Polygon;
>                               weight?: number; goods?: string }
>   interface FieldContext { sources: AttractorSource[]; outline: Polygon[];
>                            terrain?: Terrain; rivers: WaterBody[]; year: number }
>   interface LandValueField {
>     at(p: Vec): { C: number; A: number };
>     frontage(p: Vec, edge: StreetEdge): { C: number; A: number; V: number; W: number };
>   }
>   function buildLandValueField(ctx: FieldContext): LandValueField;
>   function landValueFromModel(model: Settlement, layer: LayerId): LandValueField;
>   function streetFactor(edge: StreetEdge): number;
>   function hump(V: number, year: number): number;
>   ```
>
>   Pure, deterministic arithmetic: powers come from `math/det.ts`. Sources are evaluated in a
>   fixed order (type, then entity id). A source whose type is unregistered is refused, naming the
>   type.

**§6.5.1 — insertion after step 7** (after the Holes rule bullet), before step 8:

> 7b. **Land-value field** [Amendment 24]. Build the §6.5.8 field from the sources placed so far
>    (steps 2, 5, 5b, 7) and the footprint outline. It runs once per calibration pass, and the last
>    pass's field is kept for steps 9–10.

**§3 — new FR, insertion after FR-44:**

> - FR-45 [REQUIRED] — Land-value field [Amendment 24] (§6.5.8): town layers build a commercial
>   field C and an amenity field A from registered attractor sites, before plots. Street rank,
>   wealth, household and plot width follow from it (§6.5.1 step 8, §6.5.5). Every attractor
>   source entity carries tag `attractor=<type>`. `landValueFromModel` rebuilds the field from the
>   model. Villages have no field.

**§8.1 Conventions — tags**
Replace:
>   - landmarks: `rank=cathedral|parish` (major/minor worship in the profile), `goods=fish|cattle|hay|corn` [Amendment 4];

With:
>   - landmarks: `rank=cathedral|parish` (major/minor worship in the profile), `goods=fish|cattle|hay|corn` [Amendment 4];
>   - any entity: `attractor=<type>` (a §6.5.8 registry type; landmarks, gates, street nodes, quay
>     edges, park lots) [Amendment 24];
>   - lots: `trade=tannery|dyehouse|slaughterhouse` (noxious-trade workshop) [Amendment 24];

Replace:
>   [Amendment 4] `townhall`, `guildhall`, `bishops-palace`, `hospital`, `customhouse`, `almshouse`,
>   `mint`, plus whatever a culture profile names.

With:
>   [Amendment 4] `townhall`, `guildhall`, `bishops-palace`, `hospital`, `customhouse`, `almshouse`,
>   `mint`; [Amendment 24] `exchange`, `tannery`, `dyehouse`, `slaughterhouse`; plus whatever a
>   culture profile names.

**§11 — insertion after the first bullet:**

> - The attractor registry (§6.5.8) is the extension point for land value: M3a registers planned
>   squares, boulevards and parks (`planned-frontage`, its own types), and M3b registers stations,
>   industry and the wind source. A new attractor is a registry entry plus a tagged source entity;
>   no consumer changes [Amendment 24].

#### [C3] Street rank from the field

**§6.5.1 step 8 — Street rank**
Replace:
>    - **Street rank.** Each frontage gets a rank:
>      - 1: the main plaza, a main street (role `main` or spine) within 0.4 × R_core [VERIFY] of the
>        market, or quay frontage within 150 m of the main market;
>      - 2: any other `street`-class-or-wider edge, or quay frontage beyond 150 m;
>      - 3: a `lane`;
>      - 4: frontage with g ≥ 0.8, suburb ribbons, and edges outside the outline.
>
>      Shanty plots are rank 4 and `informal=1`.

With:
>    - **Street rank** [Amendment 24; replaces the distance and g bands]. Each slot gets a rank from
>      its frontage value V (§6.5.8) and its edge class:
>      - 1: plaza frontage, or a `street`-class-or-wider or quay edge with V ≥ `RANK1_V` (0.55
>        [VERIFY]);
>      - 2: any other `street`-class-or-wider or quay edge with V ≥ `RANK4_V`;
>      - 3: a `lane` with V ≥ `RANK4_V`;
>      - 4: V < `RANK4_V` (0.22 [VERIFY]), suburb ribbons, and edges outside the outline.
>
>      Shanty plots are rank 4 and `informal=1`. A series takes the rank of its first slot for its
>      module draw. Each plot's `rank` tag is its own slot's rank. Invariants (tune the constants,
>      not the bands): rank 1 is 8–20% of core frontage, all of it within 0.6 R_core of the
>      `market-main` or `quay-head` source; rank 4 is 10–25% of plots inside the outline, ≥ 80% of
>      them beyond 0.6 R_core.

**FR-36**
Replace:
> Quay frontage is street rank 1 within 150 m of the main market and rank 2
>   beyond.

With:
> Quay frontage takes its street rank from the land-value field like any
>   frontage (§6.5.1 step 8) [Amendment 24]; quay edges are `quay` attractors and the quay head
>   (§6.5.1 step 5b) is the commercial peak of a port.

#### [C4] Wealth from the field; households per slot

**§6.5.1 step 8 — Households**
Replace:
>    - **Households.** After the partition, §6.5.5 assigns each plot its household, wealth, storeys
>      and amalgamation.

With:
>    - **Households** [Amendment 24]. The series walk draws each slot's wealth and household before
>      it cuts the plot (§6.5.5). The plot's width then follows the household: a module plot
>      (above) for ordinary types, a planned wide plot for merchant houses and inns.

**§6.5.5 Wealth — first bullet**
Replace:
> - For a frontage point p: `w = clamp((1 − d/R_core)^1.5, 0, 1)` with d the Euclidean distance to the
>   main market, plus bonuses: +0.20 facing a market, +0.15 on an approach/main street, +0.10 on the
>   waterfront of a port, then noise ±0.05 from stream `[seed, layer, "wealth", segmentId]`, clamped to
>   [0, 1]. Suburb lots: `min(w × 0.6, 0.5)`. Shanty lots: `min(w, 0.1)`. Quantized to 0.01.

With:
> - [Amendment 24; replaces the distance formula] For a slot with frontage point p on edge e:
>   `w = W(p)` from the land-value field (§6.5.8, `frontage(p, e).W`), plus noise ±0.05 from stream
>   `[seed, layer, "wealth", blockId, sideIdx, slotIdx]` (infill and ribbon slots: the edge id in
>   place of blockId), clamped to [0, 1]. Suburb lots: `min(w × 0.6, 0.5)`. Shanty lots:
>   `min(w, 0.1)`. Quantized to 0.01. The plot's `wealth` tag is its slot's w; an amalgamated plot
>   takes its first slot's w.

**§6.5.5 Households — draw**
Replace:
> - **Households** [Amendment 23; replaces re-plotting, Amendments 6 and 20]. Wealth tags are
>   evaluated at each plot's frontage midpoint. Each plot then gets a household type. The draw comes
>   from stream `[seed, layer, "household", lotId]` and is weighted by rank (table below), with these
>   adjustments:

With:
> - **Households** [Amendment 23; Amendment 24: per slot]. The series walk takes the slots of a
>   series in order. For each slot it evaluates w and the rank (§6.5.1 step 8) at the slot's
>   frontage point, one module along from the previous plot's end. It then draws the household from
>   stream `[seed, layer, "household", blockId, sideIdx, slotIdx]` (infill and ribbons: the edge id
>   in place of blockId), weighted by rank (table below), with these adjustments:

**§6.5.5 Amalgamation**
Replace:
> - **Amalgamation.** A type with a minimum frontage (merchant house 10–16 m, inn 12–22 m) takes the
>   next plots of its series until its frontage reaches the minimum, without passing the maximum.
>   The union keeps the first plot's id, and the absorbed plots' ids are not reused. If the minimum
>   cannot be reached, the type falls back to `shop-house`. A courtyard house is a merchant house on a
>   plot of ≥ 600 m² (§6.6).

With:
> - **Planned wide plots** [Amendment 24; replaces post-partition amalgamation]. A slot drawn as a
>   type with a frontage range (merchant house 10–16 m, inn 12–22 m) is cut as one strip of that
>   width, drawn in the range from the household stream as a whole number of module fractions. The
>   next slot starts after it.
>   - A merchant slot with w ≥ `WEALTH_COURTYARD` (0.85 [VERIFY]) aims for a plot of ≥ 600 m²:
>     width ≥ 600 m² ÷ the strip's depth, up to 22 m.
>   - If the series' remaining length cannot take the minimum, the slot falls back to
>     `shop-house` (counted in the progress entry; invariant: ≤ 20% of merchant and inn draws).
>   - A courtyard house is a merchant house on a plot of ≥ 600 m² (§6.6). Invariant: the city has
>     ≥ 1 courtyard house in every seed.
>   - Plot ids follow cutting order, as for every plot.

**§6.5.5 invariant**
Replace:
> - Invariant: the mean wealth of lots within 0.3 R_core exceeds that beyond 0.7 R_core by ≥ 0.3, and
>   the mean frontage of the top wealth decile is ≥ 1.5 × that of the bottom decile. Amalgamation
>   carries the second part.

With:
> - Invariants (§13 Wealth) [Amendment 24]:
>   - the mean wealth of lots within 0.3 R_core of the `market-main` source exceeds that beyond
>     0.7 R_core by ≥ 0.3;
>   - the mean frontage of the top wealth decile is ≥ 1.5 × that of the bottom decile (planned wide
>     plots carry it);
>   - rank 1–2 plots are richer than rank 3 plots of the same blocks;
>   - plots near a noxious trade are poorer;
>   - after 1750, the richest decile does not sit at the busiest frontage.

**FR-41**
Replace:
> - FR-41 [REQUIRED] — Wealth [Amendment 4] (§6.5.5): every town lot carries tag `wealth=<0.00–1.00>`;
>   every town district gets `District.wealth` = mean of its lots. Wealth drives the household type and amalgamation (§6.5.5) and `lot.storeys`. [Amendment 23] Villages: no wealth tags (unchanged).

With:
> - FR-41 [REQUIRED] — Wealth [Amendment 4] (§6.5.5): every town lot carries tag `wealth=<0.00–1.00>`;
>   every town district gets `District.wealth` = mean of its lots. Wealth comes from the land-value
>   field at the plot's slot, before the plot is cut (FR-45) [Amendment 24], and drives the
>   household type, the planned wide plots (§6.5.5) and `lot.storeys`. Villages: no wealth tags
>   (unchanged).

**FR-35** (one sentence)
Replace:
> Secondary markets: `extraMarkets = floor(P /
>   MARKET_EXTRA_POPULATION)`, each an `open` lot of 600–1 500 m² with a `market` landmark tagged
>   `goods=<g>`, sited per §6.5.4.

With:
> Secondary markets: `extraMarkets = floor(P /
>   MARKET_EXTRA_POPULATION)`, each an `open` lot of 600–1 500 m² with a `market` landmark tagged
>   `goods=<g>`, sited and reserved before the split per §6.5.4 [Amendment 24].

**FR-42**
Replace:
> - FR-42 [REQUIRED] — Civic buildings [Amendment 4] (§6.5.6): the culture profile's civic set is
>   placed by population, site and preconditions, each as a `civic` (or `religious`) lot with a landmark
>   and footprint.

With:
> - FR-42 [REQUIRED] — Civic buildings [Amendment 4] (§6.5.6): the culture profile's civic set is
>   placed by population, year, site and preconditions, each as a `civic` (or `religious`) lot with a landmark
>   and footprint. Site points are fixed before the split and claimed after the partition, and
>   they act as land-value attractors (§6.5.8) [Amendment 24].

#### [C5] Noxious trades

**§6.8 interface**
Replace:
>   civic: { type: string; use: "civic" | "religious"; minPopulation: number;
>            site: "market" | "cathedral" | "gate" | "quay" | "edge" | "core";
>            requires?: ("port" | "major-worship" | "mint")[];
>            areaM2: [number, number]; name: string }[];
> }

With:
>   civic: { type: string; use: "civic" | "religious"; minPopulation: number;
>            minYear?: number;                                   // [Amendment 24] vs era.to
>            site: "market" | "cathedral" | "gate" | "quay" | "main-street" | "edge" | "core";
>            requires?: ("port" | "major-worship" | "mint")[];
>            areaM2: [number, number]; name: string }[];
>   noxious: { kind: string; minPopulation: number;              // [Amendment 24] §6.5.1 step 5b
>              site: "downstream" | "gate";                     // downstream falls back to gate without a river
>              name: string }[];
> }

**§6.8 western-european — after the civic table, insertion:**

> Noxious trades [Amendment 24; all VERIFY; each kind at most once per town]: `tannery` (P ≥ 1 500,
> downstream, "Tan Yard"), `dyehouse` (P ≥ 6 000, downstream, "Dye House"), `slaughterhouse`
> (P ≥ 4 000, gate, "Slaughterhouse"). Invariant: a town of P ≥ 4 000 has at least one noxious site,
> and every downstream site lies within 80 m inside the outline on the river's downstream side.

#### [C6] Civic: year, main-street site, exchange

**§6.8 civic table — insertion of one row after `customhouse`:**

> | `exchange` | civic | 25 000 | main-street | | The Exchange |  (minYear 1550) [Amendment 24]

(The interface and site-kind patches are under [C5] and [C1].)

#### [C7] Success criteria

**§13**
Replace:
> - Wealth (towns and city, 20 seeds): the §6.5.5 invariants hold; the city has ≥ 1 courtyard house.

With:
> - Wealth [Amendment 24] (towns and city, 20 seeds; each number reported per seed):
>   - core/edge gap ≥ 0.3 and frontage deciles ≥ 1.5 (§6.5.5);
>   - in blocks with both, mean wealth of rank 1–2 plots ≥ that of rank 3 plots + 0.05;
>   - mean wealth of plots within 150 m of a noxious site ≤ the layer median − 0.1, asserting it
>     exercised a noxious site;
>   - when `era.to` ≥ 1750, the median V of the top wealth decile is below the 90th percentile of V
>     over all plots;
>   - merchant houses 3–8% and inns 1.5–5% of town households;
>   - the city has ≥ 1 courtyard house.
> - Land value [Amendment 24] (`town`, `river-town`, `port-town`, `city`; 3 seeds in the test, 20
>   in the sweep):
>   - `landValueFromModel` equals the generation field at every plot frontage point (|ΔC|, |ΔA|
>     ≤ 1e-9);
>   - rank bands per §6.5.1 step 8 (rank 1 8–20% of core frontage; rank 4 10–25%, ≥ 80% beyond
>     0.6 R_core);
>   - attractor types exercised: `market-main` and `gate` everywhere, `bridgehead` (river-town),
>     `quay`, `quay-head` and `customhouse` (port-town), `exchange` and `market-secondary` (city),
>     ≥ 1 noxious type (river-town, city);
>   - field build and evaluation take ≤ 5% of town s0 generation time.

## 3. Impact Table

#### [C1] impact (attractor sites before the split)

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 5 → 6 order | UPDATE | new step 5b (patch) |
| §6.5.1 step 6 "What gets split" | UPDATE | secondary-market reserves removed from cells (patch) |
| §6.5.1 step 7 Reserves (plaza, churchyards, parks) | UNAFFECTED | stay in step 7: they are already polygons placed before plots; the major-worship churchyard (the close) is a step-7 reserve and becomes a `cathedral` source in 7b |
| §6.5.1 step 9 Calibration "Run steps 3–8" | UNAFFECTED | 5b and 7b lie inside 3–8 and re-run per pass, deterministically; cost covered by the §13 ≤ 5% check |
| §6.5.1 step 9 Served pass | UPDATE | never removes `attractor`-tagged edges/nodes (patch) |
| §6.5.1 step 10 order | UPDATE | claims; wealth/markets no longer here (patch) |
| §6.5.4 secondary markets | UPDATE | reserved polygon (patch) |
| §6.5.6 civic sites | UPDATE | site points, `minYear`, `main-street` (patch) |
| FR-35 | UPDATE | "sited and reserved before the split" (patch) |
| FR-42 | UPDATE | (patch) |
| FR-21 / §8.2 non-residential 4% quota | UNAFFECTED | secondary markets stay `open` lots and civic stays civic; noxious plots are residential workshops |
| INV-T1 holes | UNAFFECTED | a reserve becomes an `open` lot with a landmark: covered |
| INV-T3 districts | UNAFFECTED | reserve lots get districts like the plaza (FR-38 `market`) |
| §13 Markets (city 4 incl. fish; town 1) | UNAFFECTED | counts unchanged; the ≥ 250 m rule is applied at siting (CI city s17 249 m may clear) |
| §13 Civic (city set, customhouse, mint) | UNAFFECTED | same rules fire; `exchange` adds one city type, asserted under Land value |
| §6.5.7 spines | UNAFFECTED | run after step 6 on the street graph; reserves are not streets |
| §10 Step 29e (customhouse quay site) | UPDATE | claims its reserved quay point (Re-issue) |
| §10 Step 29b5 (no block without a street) | UNAFFECTED | split rule; reserves are excluded from cells before it applies |

#### [C2] impact (field, registry, tags)

| Consumer | Disposition | New text or reason |
|---|---|---|
| new §6.5.8, step 7b, FR-45 | UPDATE | (patches) |
| §8.1 tags, landmark types | UPDATE | `attractor=`, `trade=`, new types (patch) |
| §8 "M2 adds no schema fields" | UNAFFECTED | tags and open landmark strings only; the field is not stored |
| M1 data model (C.8.4) | UNAFFECTED | `tags` exist on every entity; no field added |
| §11 | UPDATE | registry as extension point (patch) |
| STUBS.md | UPDATE | wind row (card 30a) |
| PROVENANCE.md | UPDATE | landvalue module idea sources (card 30a) |
| determinism rules (AGENTS.md) | UNAFFECTED | sources sorted by (type, id); det.ts powers; noise from keyed streams |
| §13 Performance (city 25 s) | UNAFFECTED (watched) | few dozen sources × ~10⁴ slots; ≤ 5% asserted; 29e2 measures it |
| culture.test pins | UPDATE | hashes move (every town card re-pins) |
| M3a Section 0 | UPDATE | new C10 (§7) |

#### [C3] impact (rank)

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 8 Street rank | UPDATE | (patch) |
| §6.5.1 step 8 Series module lean by rank | UNAFFECTED | consumes rank 1–4 with unchanged meaning; series takes its first slot's rank |
| §6.5.1 step 8 Waterfront "rank 1–2 per FR-36" | UNAFFECTED | wharf plots still fronting a quay: rank comes from V; quay is street-class, so 1–2 unless V < RANK4_V (then 4, see contradiction 3) |
| FR-36 | UPDATE | (patch) |
| §6.5.1 step 9 Infill "series plots of the edge's rank" | UNAFFECTED | same rank function, evaluated per slot |
| §6.5.5 household table by rank | UNAFFECTED | keyed on rank 1–4 |
| §6.6 gap/pend by rank; tail on rank 1–3; built frontage | UNAFFECTED | rank meaning unchanged |
| §13 Households (rank 1–3 built frontage, corners) | UNAFFECTED | rank meaning unchanged |
| §10 Step 29b1 (implemented, rank by distance/g) | UPDATE | DELTA, folded into new card 29c1 |
| §10 Step 29e "Quay rank 1/2 by distance" | UPDATE | (Re-issue) |

#### [C4] impact (wealth, per-slot households, planned wide plots)

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.5 wealth formula, households, amalgamation, invariants | UPDATE | (patches) |
| §6.5.1 step 8 Households | UPDATE | (patch) |
| §6.5.1 step 8 Plot widths "Only amalgamated plots … exceed 10 m" | UNAFFECTED | planned wide plots are the amalgamated plots; widths 10–22 m as before |
| §6.5.5 storeys | UNAFFECTED | still from w |
| §6.5.5 Uses (`shop=1`) | UNAFFECTED | per household type |
| FR-41 | UPDATE | (patch) |
| FR-40 / §6.6 merchant & courtyard (≥ 600 m²) | UNAFFECTED | keyed on household and lot area; planned courtyard slots feed it |
| §8.2 `WEALTH_MERCHANT` 0.7 | UNAFFECTED | same gate; its invariant (top 15–25% of core lots) is checked by the merchant share in §13 |
| §8.2 built-area estimate (mean series width ≈ 8 m) | UNAFFECTED | planned wide plots are as rare as amalgamated ones were |
| §13 Wealth | UPDATE | ([C7]) |
| §13 Households "asserts it exercised … amalgamated" | UNAFFECTED | planned wide plots are tagged as before (merchant/inn width > 10 m) |
| §10 Step 29c (not implemented) | UPDATE | CHANGED, split into 29c1 and 29c2 |
| §10 Steps 29d, 29f depend on 29c | UPDATE | dependency becomes 29c2 (header note, as for 29b) |
| replot.ts retirement (Amendment 23) | UNAFFECTED | still retired by 29c2 |

#### [C5] impact (noxious trades)

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.8 profile interface + western-european | UPDATE | (patch) |
| §6.5.1 step 5b, step 10 claims | UPDATE | ([C1] patches) |
| §8.1 tags/landmark types | UPDATE | ([C2] patch) |
| §6.6 workshop household | UNAFFECTED | noxious plots are `workshop`; `trade` is ignored by derive |
| FR-38 districts | UNAFFECTED | noxious plots are core/suburb lots like others |
| FR-43 unknown culture | UNAFFECTED | profile registry unchanged |
| §6.5.3 villages | UNAFFECTED | no field, no noxious sites |
| gallery legend (29h) | UPDATE | noxious landmarks shown (Re-issue 29h) |

#### [C6] impact (civic `minYear`, `main-street`, exchange)

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.8 interface, civic table | UPDATE | (patches) |
| §6.5.6 | UPDATE | ([C1] patch) |
| FR-39 era | UNAFFECTED | `era.to` read; default 1800 |
| §13 Civic | UNAFFECTED | listed types unchanged; exchange checked under Land value |
| M3a C7 | UPDATE | (§7) |

#### [C7] impact (§13)

| Consumer | Disposition | New text or reason |
|---|---|---|
| §13 Wealth, new Land value | UPDATE | (patch) |
| wealth.test | UPDATE | 29c2 |
| new landvalue tests | UPDATE | 30a (unit), 29i (integration) |
| test/sweep.ts kind checks | UPDATE | 29i |
| §10 Step 29j parked reds | UPDATE | (Re-issue) |

## 4. Contradiction Check

```
Paired: field during generation (§6.5.8, step 7b) ↔ landValueFromModel (M3a C10 consumer)
  Side A: sources are sites placed in steps 2/5/5b/7 (points before plots exist).
  Side B: sources are entities in the model.
  Verdict: CONFLICT as first drafted. Quay head and approach-entry gates have no entity kind of
           their own, and civic sites are points before their landmark exists.
  Resolution: every source is an emitted entity tagged attractor=<type> (street node for quay head
              and approach entry; the landmark's `at` IS the site point). §13 asserts equality
              ≤ 1e-9 at every frontage point. Patches [C1] 5b, [C2] §6.5.8, §8.1.

Paired: step 10 claims (civic, noxious) ↔ per-slot households and planned wide plots (step 8)
  Side A: a claim takes the plots at its point.
  Side B: a merchant/inn plot was planned at that slot.
  Verdict: CONFLICT (a claim could split or retype a planned wide plot).
  Resolution: a claim never takes a merchant/inn plot or another claim's plot; it takes the
              nearest other plots within its radius, or is skipped and logged. Patch [C1] step 10.

Paired: FR-36 / step 8 Waterfront "wharf plots are rank 1–2" ↔ new rank rule (rank 4 when V < RANK4_V)
  Verdict: CONFLICT for a quay far from every commercial source.
  Resolution: FR-36 now says quay rank comes from the field. The Waterfront bullet's "rank 1–2 per
              FR-36" reads through to it. A quay with V < RANK4_V is in practice a working wharf
              at the edge, and rank 4 is right for it. The wharf household mix (§6.6) is keyed on
              fronting a quay, not on rank, so it still applies.

Paired: served pass ↔ attractor sources on edges/nodes
  Verdict: no conflict after the patch: the served pass never removes attractor-tagged entities.

Value coherence: RANK1_V (0.55) > RANK4_V (0.22). LV_RING_V (0.75) > RANK1_V, so the hump only
  bends inside rank 1. WEALTH_COURTYARD (0.85) > WEALTH_MERCHANT (0.7). W reachable range: W0 0.1 +
  WC·h ≤ 0.1 + 0.8·0.75 = 0.7 at A = 0, so merchants need amenity (A > 0) or the noise. This is
  intended (the rich ring: commerce plus quiet). If the merchant share falls below 3%, tune LV_WA
  first, not WEALTH_MERCHANT.

Invariant coherence: §6.5.5's old "Amalgamation carries the second part" is replaced (planned
  wide plots carry it); no surviving text asserts post-partition amalgamation.
```

## 5. Invariant Ledger

| Value | Invariant it must satisfy | Supplied number | Verify? |
|---|---|---|---|
| registry weights / radii (§6.5.8 table) | §13 Wealth and Land value hold; ward spread top:bottom mean wealth ≈ 4–7 : 1 is a report, not a gate | per table (research note) | [VERIFY] report per seed |
| power falloff k, d0 | rent × 0.74 per distance doubling from the peak (Hull); no singularity at the peak | 0.43, 40 m | [VERIFY] |
| street factor s | street : lane : court ≈ 1 : 0.7 : 0.6 (London 1693/4) | 1.0 / 0.85 / 0.7 / 0.5 | [VERIFY] |
| LV_W0, LV_WA, LV_WC | core/edge gap ≥ 0.3; merchants 3–8%; deciles ≥ 1.5 | 0.1, 0.3, 0.8 | [VERIFY] |
| LV_RING_V, hump drop | before 1600 the busiest frontage is within 10% of the richest; by 1800 the top decile sits below the 90th V percentile | 0.75; 0.10 → 0.35 over 1600 → 1800 | [VERIFY] |
| RANK1_V | rank 1 = 8–20% of core frontage, within 0.6 R_core of the peak source | 0.55 | [VERIFY] |
| RANK4_V | rank 4 = 10–25% of plots inside the outline, ≥ 80% beyond 0.6 R_core | 0.22 | [VERIFY] |
| WEALTH_COURTYARD | city has ≥ 1 courtyard house per seed without courtyards everywhere (≤ 2% of plots) | 0.85 | [VERIFY] |
| merchant/inn fallback | ≤ 20% of merchant and inn draws fall back to shop-house | — | report |
| claim radii (civic 15 m, noxious 40 m, 2–6 plots) | a claim takes the plots at its point, never a scatter | as stated | [VERIFY] |
| noxious minPopulation | P ≥ 4 000 has ≥ 1 noxious site | 1 500 / 6 000 / 4 000 | [VERIFY] |
| exchange 25 000, minYear 1550 | city preset (P 40 000, era.to 1800) has one; town has none | as stated | [VERIFY] |
| field cost | ≤ 5% of town s0 generation | — | measured (29e2, §13) |

## 6. Re-issue List

Implementation state (M2-progress.md, 2026-12-09): 29a and 29b1–29b4 done; 29b5 running; 29c–29j
not started (on hold for this amendment).

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 30a: Land-value module | NEW | — | [C2] |
| Step 30b: Attractor sites and claims | NEW | — | [C1], [C5], [C6] |
| Step 29c1: Field rank and per-slot wealth (delta on 29b1) | CHANGED (from 29c) + DELTA | 29b1 yes (6490ec2) | [C3], [C4] |
| Step 29c2: Per-slot households, planned wide plots; re-plot retired | CHANGED (from 29c) | no | [C4] |
| Step 29e: Waterfront | CHANGED | no | [C1], [C3] |
| Step 29e2: Performance review | CHANGED | no | [C2] |
| Step 29h: Gallery legend, zooms, field pane | CHANGED | no | [C2], [C5] |
| Step 29i: Households, land value, cover tests | CHANGED | no | [C7] |
| Step 29j: Sweeps and gallery cp6 | CHANGED | no | [C7] |
| §10 note: 29d, 29f depend on 29c2 | CHANGED (header only) | no | [C4] |

Order: 29b5 → 30a (parallel-ok with 29b5: new files only) → 30b → 29c1 → 29c2 → 29d → 29e →
29e2; 29f after 29c2; 29g as before; 29h after 29d; 29i; 29j.

**Step 30a — Land-value field module.**  model: sonnet · parallel-ok: yes · depends: Step 29b4 · Amendment 24 (C2)
Goal: a pure, tested `landvalue` module: registry, field, hump, street factor, rebuild from the model; nothing calls it yet.
Read: §6.5.8 (all), §8.1 (tags), FR-45
Files: packages/layers/src/shared/landvalue/{registry,field,model,index}.ts (new; constants in landvalue/constants.ts, not tuning.ts), packages/layers/test/landvalue.test.ts (new), STUBS.md (wind row), PROVENANCE.md
Do:
- Registry with the §6.5.8 table; duplicate type refused; unregistered source type refused naming it.
- buildLandValueField: C by probabilistic OR, A additive clamped; falloffs power/half/band; point/polyline/polygon distance; periphery, floodplain; wind stub fails loudly naming itself; sources sorted by (type, id).
- streetFactor, hump (era 1600 → 1800), frontage(p, edge) → {C, A, V, W}.
- landValueFromModel: collect `attractor=`-tagged entities of the layer + outline + terrain + rivers + era.to.
- landvalue.test (synthetic sources, no generation): saturation (two C = 1 sources give 1, two 0.5 give 0.75); A clamp; power falloff × 0.74 per doubling ± 0.01; hump h(1)/h(LV_RING_V) = 0.90 at 1600 and 0.65 at 1800; minYear gating; goods-gated term; a model built by hand with tagged entities rebuilds the same field (≤ 1e-12).
Done-check: typecheck rc 0; detlint rc 0; `node --experimental-strip-types --test packages/layers/test/landvalue.test.ts` passes; no other file under packages/*/src changed.
Out of scope: calling the field from generation (30b, 29c1); tuning.ts.

**Step 30b — Attractor sites before the split; claims after the partition.**  model: sonnet · parallel-ok: no · depends: Steps 29b5, 30a · Amendment 24 (C1, C5, C6)
Goal: towns place secondary-market reserves, civic and noxious site points and the quay head before the split, tag every attractor source, build the field in step 7b, and claim civic and noxious plots in step 10.
Read: §6.5.1 steps 5b, 6 (What gets split), 7b, 9 (Served pass, last sentence), 10; §6.5.4; §6.5.6; §6.5.8 (Registry, Rebuild from the model); §6.8 (interface, civic table, noxious); FR-35, FR-42, FR-45; §8.1
Files: packages/layers/src/shared/landfirst/{sites (new),index,split}.ts, src/shared/{markets,civic,town,quays,walls}.ts (tags and claims only), src/culture/{types,western-european}.ts, src/tuning.ts, test/markets.test.ts, test/civic.test.ts, test/culture.test.ts (pins only)
Do:
- Step 5b sites per §6.5.1; secondary markets as reserves the split excludes; replace the lot-merge path in markets.ts.
- Tag sources `attractor=<type>` (market landmarks, gates or approach-entry nodes, bridgeHead nodes, quay edges, quay head node, civic and noxious landmarks, castle, cathedral, park lots).
- Step 7b: build the field per pass, keep the last; served pass keeps attractor-tagged entities.
- Step 10 claims (civic 1–3 plots within 15 m; noxious 2–6 within 40 m → workshop + `trade=`); claim exclusions per step 10.
- Profile: `minYear`, `main-street`, `exchange` row, `noxious` list.
- civic.test: exchange on city s0–s2, none on town; markets.test: spacing ≥ 250 m, counts unchanged; a noxious site on river-town and city seeds.
Done-check: typecheck rc 0; detlint rc 0; markets.test, civic.test at 3 seeds pass; town s1, river-town s1, port-town s1, city s0 validate clean; per case the sources by type in the progress entry; culture re-pin and list.
Out of scope: rank, wealth and households (29c1/29c2); building shapes.

**Step 29c1 — Field rank and per-slot wealth (delta on 29b1).**  model: sonnet · parallel-ok: no · depends: Step 30b · Amendment 24 (C3, C4)
Goal: the series walk evaluates the field at each slot; rank and wealth come from it; nothing else in the partition changes.
Read: §6.5.1 step 8 (Street rank, Series, Households), §6.5.5 (first bullet), §6.5.8 (Street factor, Wealth base), FR-36, FR-41
Files: packages/layers/src/shared/landfirst/{plots,wire}.ts, src/shared/{town,infill}.ts (rank/wealth calls only), src/tuning.ts (RANK1_V, RANK4_V), test/landfirst-plots.test.ts, test/culture.test.ts (pins only)
Do:
- Replace rankOf (distance/g) with the V rule; series module from its first slot's rank; plot `rank` and `wealth` tags from its slot; wealth noise stream per §6.5.5; infill/ribbon/shanty slots too.
- Remove the old wealth formula's call for town plots (wealth.ts keeps only what villages or M3a need; report what remains).
- landfirst-plots.test: rank bands per §6.5.1 step 8 (report shares per seed; assert exercised ranks 1–4).
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test town and river-town (s0–s2) pass; town s1 and city s0 validate clean; rank shares and wealth core/edge gap per case in the progress entry; hand back the city/port landfirst-plots command; culture re-pin and list.
Out of scope: household draw and wide plots (29c2); constants other than RANK1_V/RANK4_V.

**Step 29c2 — Per-slot households and planned wide plots; re-plot retired.**  model: sonnet · parallel-ok: no · depends: Step 29c1 · Amendment 23 (C2, C3, C8), Amendment 24 (C4)
Goal: every town residential plot carries `household`, `rank`, `wealth`, storeys and `shop=1` where due; merchant houses and inns are cut as planned wide plots; replot.ts is gone; §13 Wealth holds.
Read: §6.5.5 (all), §6.5.1 step 8 (Plot widths, Households), §6.5.4, §6.5.6, FR-21, FR-35, FR-41, §8.1, §8.2, §13 (Wealth, Households)
Files: packages/layers/src/shared/{replot (delete),town,civic,markets,lots,assemble}.ts, src/shared/landfirst/{plots,wire}.ts, src/size/model.ts, src/tuning.ts, test/wealth.test.ts, test/size.test.ts, test/culture.test.ts (pins only)
Do:
- Household draw per slot (§6.5.5 table, adjustments, stream); planned wide plots (merchant 10–16 m, inn 12–22 m, courtyard aim at w ≥ WEALTH_COURTYARD); fallback count; `shop=1`; no `commercial` lots in towns; non-residential quota civic/religious/open 4%.
- Remove replot.ts and its call sites; claims (30b) keep working on household plots.
- FR-21 counting with LOT_DIMS core width = mean series width; size model built-area estimate per §8.2.
- wealth.test per §13 Wealth (every bullet, numbers per seed; exercised noxious site, courtyard, merchant, inn).
Done-check: typecheck rc 0; detlint rc 0; wealth.test, size.test, landfirst.test at 3 seeds pass; town s1 and city s0 validate clean; household counts per type and fallback count in the progress entry; culture re-pin and list.
Out of scope: building shapes (29d); quays (29e); tuning the §6.5.8 weights beyond LV_W0/LV_WA/LV_WC (report if the registry needs changing).

**Step 29e — Waterfront: wharf and through plots.**  model: sonnet · parallel-ok: no · depends: Step 29d · Amendment 23 (C7), Amendment 24 (C1, C3)
Goal: port quays are lined with merchant houses and warehouses; blocks between a street and a quay are through plots with warehouses at the quay end.
Read: FR-36, §6.5.1 step 8 (Waterfront, Street rank), §6.5.1 step 5b (Quay head, Civic sites), §6.5.5 (Households), §6.5.6 (`quay` site), §6.6 (Households: Waterfront, Types), §13 (Households)
Files: packages/layers/src/shared/landfirst/plots.ts, src/shared/{quays,civic}.ts, packages/core/src/derive/ (warehouse part only), src/tuning.ts, test/town.test.ts (port checks), test/civic.test.ts, test/culture.test.ts (pins only)
Do:
- Quay rank from the field (29c1's rule; check quay plots are rank 1–2 near the quay head); wharf mix; through-plot series with `back=` tag; warehouse range at the quay end; the customhouse claims 1–3 wharf plots at its reserved quay point.
- town.test port-town: ≥ 1 through plot with a warehouse and ≥ 1 wharf merchant house over 3 seeds; quay edges still fronted.
Done-check: typecheck rc 0; detlint rc 0; town.test (port parts) and civic.test at 3 seeds pass; port-town s0, s15 and city s0 validate clean; culture re-pin and list.
Out of scope: harbour basin geometry; quay siting.

**Step 29e2 — Performance review (measure only).**  model: sonnet · parallel-ok: no · depends: Step 29e · Alexey 2026-12-10, Amendment 24 (C2)
Goal: a measured runtime picture after the plot, field and household rework, for Alexey to decide on a perf card. City s0 was 32.1 s before 29b and 37.2 s after it (§13 target 25 s); landFirst dominates with 3–4 calibration passes.
Read: §13 (Performance, Land value: field cost); the 29b2 progress entry
Files: none in src; probe under packages/layers/scripts/_29e2*.ts (untracked); `docs/design/M2-progress.md`
Do:
- Full generate, median of 3, run alone (report `uptime`): city s0, s1; town s0; port-town s0; walled-town s0 (`scripts/timings.ts` where it fits).
- Phase split for city s0: landFirst per calibration pass and its sub-phases (sites 5b, split, field 7b and per-slot evaluation, partition, served pass), claims, buildings, the rest; share of total each.
- Name the top three costs with a concrete, behaviour-preserving way to cut each, and the expected saving. Change no code.
Done-check: a table in the progress entry (case × seconds, phase × seconds/share) and the three proposals; field share on town s0 vs the 5% bound; one run per call under `timeout 115` (hand back any that can't fit).
Out of scope: any code change; tuning.

**Step 29h — Gallery legend by household; zooms; land-value pane.**  model: sonnet · parallel-ok: yes · depends: Step 29d · Amendment 23 (C10), Amendment 24 (C2, C5)
Goal: gallery images show building types by household with wings in a darker shade, a legend, core/water/port zooms, and one land-value pane per city/town image for the cp6 review.
Read: FR-82 (incl. Amendments 22, 23), §6.6 (Building `use`), §8.1 (lot tags, `attractor`, `trade`), §6.5.8 (Interface)
Files: packages/layers/scripts/{debug-svg,gallery}.ts, .github/workflows/gallery.yml (only if zoom args are needed)
Do:
- Household hues (pairwise ΔE ≥ 15, also vs lot fills and block background, asserted at start as in 28s); wing/outbuilding/warehouse = the same hue darker; legend entries per household present in the image; noxious-trade landmarks marked.
- Zooms ~150 m: town core, city core, city waterfront, port-town quay; same scale in each pane.
- Land-value pane: lots filled by `wealth` (sequential ramp, legend), attractor sources marked by type (via `landValueFromModel`).
Done-check: typecheck rc 0; detlint rc 0; render town s1 and port-town s0 with zooms and the land-value pane once each and check visually (one PNG each).
Out of scope: generator code; M4 renderer.

**Step 29i — Households, land value and cover tests; culture pins.**  model: sonnet · parallel-ok: no · depends: Steps 29e, 29f, 29g, 29h · Amendment 23 (§13), Amendment 24 (C7)
Goal: the §13 Households, Land value and cover criteria are tested on every town preset, and the sweep is green at 3 seeds.
Read: §13 (Built cover, Households, Wealth, Land value), §6.6 (Households), §6.5.1 step 8, §6.5.8 (Rebuild from the model)
Files: packages/layers/test/households.test.ts (new), test/landvalue-town.test.ts (new), test/sweep.ts (wire the new kind checks), test/built-cover.test.ts, test/culture.test.ts (pins only)
Do:
- households.test per §13 (town, walled-town, port-town, city; 5 seeds), each number reported per seed, asserting exercised corner, amalgamated, through and shallow-retyped plots.
- landvalue-town.test per §13 Land value (fromModel equality, rank bands, exercised attractor types, field-cost share).
- Run every town/city sweep at 3 seeds (BURGWRIGHT_SWEEP_SEEDS=3) and the M3a 3-seed sweeps (shared code changed); fix only test wiring here, and report real regressions with seeds.
Done-check: typecheck rc 0; detlint rc 0; households.test, landvalue-town.test, built-cover.test pass; 3-seed sweeps listed with results; culture pins current.
Out of scope: generator changes (report them).

**Step 29j — 20-seed sweeps and gallery cp6.**  orchestrator (no agent): push, CI 20-seed sweep (`sweep.yml`, seeds 20), compare red lists with CI 48177208972 (expected to clear: wealth deciles/courtyard, markets city s17 spacing; parked: gates, confluence ≥ 2 crossings, port-town s19 dead end and quay-fronting lots, city s19 degree-5 junction, M3a sweeps); gallery (`gallery.yml`, set m2, seeds s0,s1,s2) with land-value panes for Alexey's review (checkpoint cp6).

**§10 note (insert before Step 29c1):** Step 29c is replaced by 29c1 and 29c2 (Amendment 24).
Cards that depend on Step 29c depend on 29c2.

## 7. Downstream Contracts

**M3a-planned-extension.md — C7 (from M2 §6.8)**
Replace the `civic:` member of the interface with:
> ```ts
>   civic: { type: string; use: "civic" | "religious"; minPopulation: number;
>            minYear?: number;                                   // [M2 Amendment 24] vs era.to
>            site: "market" | "cathedral" | "gate" | "quay" | "main-street" | "edge" | "core";
>            requires?: ("port" | "major-worship" | "mint")[];
>            areaM2: [number, number]; name: string }[];
>   noxious: { kind: string; minPopulation: number;              // [M2 Amendment 24]
>              site: "downstream" | "gate"; name: string }[];
> ```
Add the row `| exchange | civic | 25 000 | main-street | | The Exchange |  (minYear 1550)` after
`customhouse`, and after the table:
> Noxious trades [M2 Amendment 24]: `tannery` (P ≥ 1 500, downstream, "Tan Yard"), `dyehouse`
> (P ≥ 6 000, downstream, "Dye House"), `slaughterhouse` (P ≥ 4 000, gate, "Slaughterhouse").

**M3a-planned-extension.md — C8 (from M2 §8.1)**
After the landmarks tag line insert:
> - any entity: `attractor=<type>` (an M2 §6.5.8 registry type) [M2 Amendment 24];
> - lots: `trade=tannery|dyehouse|slaughterhouse` [M2 Amendment 24];

and in Landmark `type` values, after `mint`: `; [M2 Amendment 24] exchange, tannery, dyehouse, slaughterhouse`.

**M3a-planned-extension.md — new C10 — Land-value field (M2 §6.5.8, FR-45) [M2 Amendment 24]**
> Restate verbatim: §6.5.8 "Two fields", "Falloffs", the Registry table and its implicit terms,
> "Street factor", "Wealth base", "Rebuild from the model", "Interface"; FR-45.
(The fold copies the folded text verbatim.)

Affects M3a cards: none. M3a's own amendment will register planned attractors and replace its
§6.9 wealth formula (Alexey 2026-12-09: contract only in A24).

## 8. Open Questions

1. **Cathedral close placement** (non-blocking). The interview answer put the close among the
   polygons reserved before the split. In the doc, the major worship's churchyard is already a
   polygon reserve in step 7, which still runs before plots (the field is built in 7b, after it).
   This amendment leaves it in step 7. Recommendation: keep it there; moving it ahead of the split
   changes nothing the field needs. Say if you want it moved.
2. **Ward spread as a gate** (non-blocking). The London 4–7 : 1 ratio is reported per seed, not
   asserted, because the wealth tag is a 0–1 index, not money. Recommendation: report only, and
   judge at the cp6 gallery.
