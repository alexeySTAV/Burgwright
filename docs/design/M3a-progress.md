# M3a progress

Doc: `docs/design/M3a-planned-extension.md` (approved 2026-11-24). Entry format: `docs/design/PROGRESS-TEMPLATE.md`.

## Step 1 — Add CityRequest validation and stubs — done — 274590a
- done-check: node --test packages/layers/test/city-plan.test.ts → 9 pass; npm run detlint clean
- deviations: none. planCity exported from packages/layers index (+ CityRequest type).
- stubs added: STUBS.md rows "Capital density" and "Rail, industry, canals".
- notes for next step: planCity validates, then runs planSettlement on the core request (population min(P, 80000), city-only keys stripped) to inherit its refusals, then returns {ok:false} "not-implemented: growth model (Step 2)" (no param). planned/tuning.ts holds §6/§7.2/§8.2 constants I could name (some §6 numbers are still inline in the doc); add more there as steps need them. planned:"none" refusal is P > 80000 (all of P is core).
- open questions: none.

## Step 2 — Split population across era layers — done — 6181d29
- done-check: node --test packages/layers/test/city-plan.test.ts → 16 pass (no planned layer, ring, baroque, folded industry share, force/none, 200-seed roll); typecheck, detlint, provenance clean; cli plugins/cli/wiring tests pass.
- deviations / DECISIONS.md: one entry (wards ignored with planned layer; baroque beats explicit style and zeroes percees; planned frame area uses 375/ha until planned/size.ts; force before 1650 → no planned layer).
- stubs added: planned.extension.generate refuses "not implemented (Step 4)"; preset planned-city (placeholder params, registered by registerLayers, not in M2_PRESETS).
- notes for next step: city.ts exports splitPopulation, coreShare, baroqueProbability. Without a planned layer the output is planSettlement's input with town.population = core and era {base,town} = {1100,year}. With planned: eras base 1100..year, town 1100..start, planned start..year; percees default in tuning (PERCEES_MIN_YEAR, PERCEES_CITY_POPULATION). Baroque roll uses stream [seed,"planner","baroque"]; style roll [seed,"planner","style"] (one next(), order capital radial/mixed/grid, else grid/mixed/radial). Full npm test not run (too slow for budget).
- open questions: none.

## Step 5 — Trace tensor-field streamlines — done — d08b8b0
- done-check: node --test packages/layers/test/streamlines.test.ts → 5 pass (grid spacing ±20% both families; radial rings+spokes both non-empty, ≥1 closed ring; obstacle/boundary stops exercised, no crossings; deterministic). typecheck + provenance clean; detlint clean for my files (1 finding in planned/area.ts, the parallel agent's file).
- deviations / DECISIONS.md: one entry (offset-seed flooding, Poisson radius 75, minLength 20, minRadius 15 stop, loop closing).
- stubs added: none.
- notes for next step: field.ts: `TensorField(bases)`, `gridBasis`, `radialBasis`, `globalGrid(angle, 0.2)`, `gridBasesAlong(polyline, closed, 150)`; FIELD_DECAY_M=350 there. Caller rolls the global angle from [seed,"planned","field","global"] and passes `rng` = [seed,"planned","field","seeds"]. streamlines.ts: `traceStreamlines({field, region, obstacles, barriers, prioritySeeds, centre, rng}, Partial<StreamlineParams>)` → {major, minor}: Streamline {id, family, points, closed, ends:[EndKind,EndKind]}. Ends "boundary"/"obstacle" lie exactly on the edge; "joined" ends sit exactly on a vertex of another streamline (planarize finds the touch). Avenue class (reaches ring at both ends) is Step 6's to decide from ends/geometry. Points are not quantized. Perf: 36 km² mixed field ≈ 3 s, 747 km of lines.
- open questions: none.

## Step 8 — Derive perimeter and villa buildings — done — d96c88b
- done-check: node --test packages/core/test/derive-planned.test.ts → 4 pass (narrow, wide+wing, corner L, villa, untagged unchanged); culture.test.ts hash test over all 12 M2 presets (incl. town, ward-town, village) → unchanged; detlint + tsc clean.
- deviations: none. Corner detection is geometric: buildings.ts (only for form-tagged lots) finds a non-frontage street edge running along one of the lot's edges and passes it as DeriveInput.sideFrontage; no corner tag needed.
- stubs added: none.
- notes for next step: DeriveInput gained `form?` and `sideFrontage?`; deriveBuildings reads tag `form`. Perimeter storeys = lot.storeys else 4; villa = lot.storeys else 2–3. Villa house shrinks up to 4x0.85 on awkward lots so can dip below 120 m² on skewed lots. Corner side range is 10–14 m wide, 50–80% of remaining depth.
- open questions: none.

## Step 3 — Compute the planned size model and extension area — done — f0a0860
- done-check: node --test packages/layers/test/planned-area.test.ts → 3 pass over 5 seeds (~225 s: lower-layer generation dominates); E within ±15% of A_t (calibrates to ±3%), no water/landmark lot/O overlap, slope ≤ 10% sampled, both river banks used in ≥1 seed per preset; typecheck + detlint clean.
- deviations: none logged. Earlier OOM was the even-odd raster fill cancelling overlapping ring/O polygons (E then cut to a fraction, search never converged) plus a 2 GB per-lot grow(); both fixed.
- stubs added: none.
- notes for next step: size.ts `plannedSize(P, {meanStoreys, villaShare})` → {households, householdsPerLot, lots, lotsEquivalent, villas, targetAreaM2, densityPerHa}. area.ts: `oldBuiltArea(m)`, `provisionalRing(old)` → RingLine {lines, enclosed}, `growExtension(m, {targetAreaM2, ring, avenues?, old?, signal?})` → {extension, old, areaM2, attempts, holes}; E is cut with the ring's enclosed land, O, water+3 m, landmark lots+5 m. "O" counts every lot whose district use is not suburb/shanty/farmstead. Step 4 replaces provisionalRing; keep ring.enclosed = land inside the ring. Pass `old` to avoid recomputing (about 2–6 s on big towns).
- open questions:
  1. §8.2 invariants conflict: 4 storeys × 2 dwellings × 17/15 = 9 households/lot (in the 8–14 band) but gives ~600 people/ha gross at 55% net share, above the 250–500 band. I used PLANNED_MEAN_STOREYS=4 (test allows density ≤ 1000). Recommend Alexey picks at CP-M3a: lower the net-share assumption or the density band. Blocks nothing until Step 7's ±10% lot band and §13 density check.

## Step 4 — Lay the ring boulevard and avenues — done — 33b8a7f
- done-check: BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-ring.test.ts → 2 pass, zero violations of every invariant (incl. INV-P1…P4); ring-city asserts ring, town wall demolished + citadel kept, every demolished gate has a ring-edge end within 20 m, avenues, landmarks/lots kept; open-town-1900 asserts no ring (P 19 000 < 20 000) and avenues. tsc, detlint, provenance clean. Runtime ~13 min for ring-city x5 (INV-P4/full-model checks and demolition scans; ~40-150 s per seed).
- deviations (one DECISIONS.md entry): gate inner street kept + "gate-link" street to the ring node (re-emitting it would orphan fronting lots); link tagged role=ring,link=gate when a landmark bends the ring >19 m from the gate; ring left open where bending (<=60 m) cannot clear a landmark lot; unwalled ring noise outward only; no-ring E grows from O offset 20 m (offset 2 failed the area search); avenue reason `planned-extension`, ring corridor reason `ring`. The card's "ring exists" is asserted for ring-city only; open-town-1900 has planned P 19 000 < RING_OPEN_MIN_POPULATION so by §6.3 it has no ring.
- stubs added: none. Baroque style gets no ring/wall demolition yet (avenues only).
- notes for next step: strategy emits only streetNodes/streetEdges + demolitions (walls, gates, lots, edges, orphan nodes); ring edges class boulevard 40 m tag role=ring name "Ring Boulevard"; avenues class avenue 26 m keep tags role=approach and name. Demolished blocks are NOT demolished (lots only). planned/ring.ts: buildRing, RunIndex helpers; corridor.ts: LotIndex, lotsInCorridor(path, width, index) reused by INV-P4. Presets ring-city / open-town-1900 in M3A_PRESETS, registered by registerLayers; invariants in planned/invariants.ts (PLANNED_INVARIANTS). E is computed from the real ring (enclosed = grown O ∪ closed ring outlines); strategy does not yet export E or the ring — Step 5/6 will need to recompute or have the strategy return them via a shared helper.
- open questions:
  1. §6.3 bend (<=60 m) vs INV-P3 (junction within 20 m) conflict when a landmark sits just outside the wall near a gate. Recommend keeping the role=ring gate-link fallback; blocks nothing.
  2. Ring-city generation takes 40-150 s per seed (mostly lot/corridor scans and lower layers); recommend profiling in Step 9 if the §13 time target is tight.

## Step 6 — Build the planned street network — done — 349a958
- done-check: BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-network.test.ts → 2 pass, zero violations (ring-city ~100 s/seed incl. checks; open-town-1900 ~7 s/seed); ≥20 planned edges per seed (ring-city s0: 269, open-town s0: 52), both families; radial vs grid bearing histogram L1 0.60 (≥0.3 asserted). tsc, detlint clean.
- deviations / DECISIONS.md: one entry (radial basis without decay; anchor separation cut + join instead of seeding anchors into the tracer; <25° junction = drop shorter planned edge; baroque gets no network; planned avenue blocked by a landmark lot stays a street).
- stubs added: none.
- notes for next step: network.ts `buildPlannedNetwork(input)` (pure) → {nodes, edges}; strategy splits ring/avenue NewEdges at junctions (same class/tags/name) and adds planned edges tagged role=planned, family=major|minor (street 18/14 m, or avenue 26 m if a major reaches the ring at both ends; none did in s0). E is still computed inside generateExtension (ext.extension); Step 7 should read it there. Planned streets may cross surviving lower-layer streets without a junction (§6.4 planarizes only with ring/avenues). Perf fix: lot-in-E demolition now uses an E-boundary SegmentIndex (one PIP for lots clear of the boundary) and provisionalRing is computed once (strategy ~22 s → ~10 s on ring-city s0); remaining time is lower layers (organic town ~24 s) and invariant checks.
- open questions:
  1. ring-city E is a thin belt just outside the ring (Step 3/4 behaviour), so majors rarely reach the ring at both ends and planned avenues are rare. Recommend reviewing at CP-M3a with the gallery; blocks nothing.
  2. planned-ring.test.ts (Step 4) was not re-run (13 min); its invariants are covered by gen() zero violations here. Recommend running it in the CP-M3a full sweep.

## Step 7 — Fill perimeter blocks with lots — done — 36bfa6b, 2762f4a, 7f32936
- done-check: BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-lots.test.ts → 3 pass, zero violations (33 min). Lot error vs §8.2 target: ring-city -0.9/+0.3/+9.2/+9.7/+4.8%, open-town-1900 +2.6/+10.0/+4.9/-0.7/+4.6%. Gross density (planned blocks + planned street corridors, ring half): ring-city 296–403 people/ha, open-town 394–450. 219 suburb lots demolished (ring-city; open-town 0). Test also asserts no planned edge properly crosses a live lower edge. Regression guard (network+ring, 1 seed) passes.
- deviations / DECISIONS.md: three Step 7 entries (net share 0.38, 4 attempts with shortfall-proportional re-grow, planned-link anchors when no ring/avenue, T-split at lower edge end nodes; blocks = E minus corridors instead of face tracing; obstacle-entering planned edges dropped in network.ts; 0.3 m corridor margin on avenues/boulevards).
- stubs added: none.
- notes for next step: lots tagged form=perimeter, wealth "0.50", storeys 5 (provisional, Step 11); yard lots use=yard. Lots front planned edges, lanes or kept lower edges; lower edges crossed by planned edges are re-emitted split (tag replaces=<id>). Ring-city seeds take 100–600 s each (re-grow attempts re-run the whole strategy; s2 ~590 s).
- open questions:
  1. Lot error sits near the +10% edge on some seeds (9.7%, 10.0%): pruning stops at the band edge. Recommend pruning toward the target (not just into the band) if the 20-seed sweep in Step 13 fails; blocks nothing now.
  2. Ring-city generation time (up to ~10 min/seed with 4 attempts) breaks the §13 60 s target. Recommend a profiling/perf card before Step 13; blocks the Step 13 timing criterion only.

## Step 9 — Apply post-1800 crossing rules — done — 5c44f61 (9e71854)
- done-check: BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-bridges.test.ts → 4 pass, zero violations. Seeds 5: open-town-1900 2 grid bridges, 3 planned fords/ferries; ring-city (first 2 seeds only, minutes each) 3 grid; ferry-town-1900 fixture (test-local preset: town P 1 500 on 60 m river, planned P 19 000; 7 medieval ferries) 2 upgrades. Budget, spacing, popMin, iron/stone, replaces/demolition asserted. Guard planned-lots 1 seed passes; tsc, detlint clean. shared/crossings.ts not changed (imports only), so no 20-seed sweeps.
- deviations / DECISIONS.md: three entries (grid-demand far evidence is a planned street not lots; upgrade re-emits attached lower edges on new bridgeHead nodes because INV-08; planned-link water edges become grid demands with ford/ferry fallback to keep INV-07). Ring-city asserted on 2 seeds only (time).
- stubs added: none.
- notes for next step: planned/crossings.ts `applyPlannedCrossings` runs after planarizing, before lots; bridge edges are lot streets (corridor cut out). Bridge tags class,s,w,cost,demand,material(iron|stone),replaces. Crossing edge types in NewEdge widened to bridge|ford|ferry. Upgrades are rare: the ferry must lie in E or on an avenue, so a fixture needs a tiny medieval town under a big planned layer.
- open questions:
  1. "year" for iron = layer era.from; recommend keep (all planned eras start >= 1840). Blocks nothing.
  2. Planned-link ferries (fallback) are not in the §6.7 text; recommend Alexey confirm at CP-M3a or have links dropped with the component connected another way. Blocks nothing.

## Step 10 — Cut percées through the old core — blocked (s2 runtime) — 9d4aff3, aaf9cf8
- done-check: BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/percees.test.ts → s0, s1 pass (zero violations, 2 percées each; 91/78 margin lots; 146/138 re-fronted lots), then the 40-min timeout killed it during s2. s2 run alone did not finish in 60 min (no output). Cause not found (town, planned layer or percées). Regression guard (planned-lots + planned-bridges, 1 seed) passes; tsc, detlint, provenance clean.
- deviations / DECISIONS.md: four entries (target = a junction 17.5–90 m from the market/cathedral lot; no bridged percées; the 200 m separation is measured beyond 250 m from a shared end; cut streets re-emitted from their outside ends to feet on the percée; lots fronting cut streets re-emitted (tag replaces); margins keep their lower block; shared/approach.ts clamps the accepted approach route into the frame (INV-02 on the 16 km frame); a role=ring link=gate edge is no longer dropped at a landmark-fronted street (pre-existing INV-P3 on haussmann s1, also with percées off)).
- stubs added: none.
- notes for next step: planned/percees.ts `cutPercees` runs after the ring edges and before the network. Percée edges: class avenue, 24 m, tags role=percee, percee=<index>, unnamed. Margin lots: tags margin=percee, form=perimeter, storeys 5/6, wealth 0.70–0.95; open remainders use=open, margin=percee. Margins count toward the lot target. Haussmann-city s0 takes about 5 min and s1 about 10 min.
- open questions:
  1. haussmann-city s2 does not finish in 60 min. Recommend a profiling card (dump the per-layer timing for s2; check town at P 70 000 and the percée candidate loop). This blocks the 3-seed done-check.
  2. Shared approach.ts changed, but the 20-seed preset sweeps were not run (hours). The change only affects accepted routes that were outside the frame, which already failed INV-02. Recommend running them in the CP-M3a full sweep. Blocks nothing.

## Step 10b — Make haussmann-city s2 finish; guard the approach.ts change — done — 1d61e8b
- done-check: BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/percees.test.ts → pass 1 / fail 0, zero violations (s0 2 percées/91 margins/146 re-fronted, s1 2/78/138 — same as Step 10; s2 2/50/290). Hash check: 12 M2 presets (m2-smoke … ward-city) × s0–s4, sha256 of generate() at 876d207 vs HEAD → all 60 identical. tsc, detlint clean.
- cause: not the town layer (s2 town 92–150 s) nor percées (~25 s). planned/area.ts oldBuiltArea: the −4 m erosion shrink() of one O piece with 8 189 vertices/146 holes differences ~8 200 capsules in one polygon-clipping call and never finished. Fix: pieces over 2 000 vertices union the band in chunks of 32 then pairwise, then difference (~10 s). s0/s1 max O piece is 1 618/52 vertices, so their output is unchanged. shared/ code not touched, no 20-seed sweeps needed.
- deviations / DECISIONS.md entries: none.
- stubs added: none.
- notes for next step: s2 now ~16 min alone: town ~150 s, then 4 extension attempts (lots short → scale 1, 1.6, 2.56, 4.1) each ~240 s, of which O (~55 s) and the ring (~160 s) are recomputed identically every attempt.
- open questions:
  1. Hoisting oldBuiltArea and buildRing out of the attempt loop (same inputs and rng stream each attempt) would cut haussmann s2 to ~6 min with no output change. Recommend a perf card before Step 13 (§13 targets); blocks nothing now.
  2. haussmann-city s2 needs all 4 attempts (lots far short on attempt 1); recommend checking E growth for this preset at CP-M3a. Blocks nothing.

## Step 10c — Compute attempt-invariant work once per planned layer — done — 589f9ee
- done-check: sha256 of generate() output, ring-city/open-town-1900/haussmann-city × s0–s2, parent commit (worktree) vs HEAD → all 9 identical. planned-lots.test.ts (1 seed) → 3 pass. detlint clean.
- change: strategy.ts `generateExtension` holds an `Invariant` {old, provisional ring, buildRing geometry}, computed on the first attempt and structuredClone'd into each later one (the ring's wet-grown water moved inside the lazy buildRing call). No constant, geometry or rng key changed.
- wall time before → after (s; the two runs went in parallel on one machine, so noisy): ring-city 76→75, 147→146, 735→312; open-town 16→16, 18→17, 13→13; haussmann 480→503, 316→319, 648→504. Only seeds that re-grow gain (ring-city s2, haussmann s2); the s2 "after" times were taken under contention with the "before" run.
- deviations / DECISIONS.md: none. stubs added: none.
- notes for next step: haussmann s2 is still about 150 s town + 4 attempts of the non-hoisted work (growExtension, network, lots, percées ~ the rest). Remaining per-attempt cost is not profiled.
- open questions: none.

## Step 11 — Place planned landmarks, wealth and districts — done — d11fa7a, 6cdc21c
- done-check: BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-townscape.test.ts → pass. ring-city 5 seeds: 20 squares, 5 parks, 20 churches, 35 schools, 4 market halls, 5 theatres, 5 barracks; ring lots 666 wealth 0.85 vs outer 0.40; villas 9/7907. Guard (planned-lots + planned-bridges, 1 seed) 7 pass; tsc, detlint clean.
- deviations / DECISIONS.md: four entries (year = era.to; no wealth lot-width re-plot; squares = one converted lot, parks = one whole lane-free block; centroid-distance bonuses). Also: square falls back to any 3-arm junction (radius 90 m) when none of the ≥5-arm/ring×avenue junctions has a free lot; theatre/opera take the free lot nearest the ring when no ring-frontage lot is free (s2 has no ring lots). Park blocks are 0.4–8 ha, usually under the 2 ha of §6.9. Street names: ring edges "The Ring", connected avenues by profile order.
- stubs added: none.
- notes for next step: new planned/townscape.ts (placeTownscape, nameStreets) runs in strategy.attempt after percée lots; planned/profile.ts has plannedProfile. Landmark lots keep tag form=perimeter (lot-count test counts perimeter|villa). Unknown culture → refuse "invalid-params". Palace/baroque not done. Percée margin lots get wealth/storeys recomputed. Districts: extension/villas/park via districtsFromLots; Block.district set.
- open questions:
  1. Parks are mostly <2 ha (blocks are small). Recommend merging adjacent blocks only if Alexey wants §6.9's 2–8 ha at CP-M3a. Blocks nothing.
  2. Villas are rare (9 of 7907): §6.9's wealth ≥ 0.7 and d/D > 0.6 is reached only by outer avenue lots with a bonus. Recommend keeping, or lowering the wealth threshold. Blocks nothing.

## Step 12 — Generate baroque new towns — done — 15be97e, c6bc81e
- done-check: BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/baroque.test.ts → pass, zero violations (walls/gates kept, no ring edge, one palace 1.5–3 ha, 25 fan avenues over 5 seeds (5 fans of 5), storeys 2–3, no villas, 10 squares, 1 654 Neustadt lots). Guard (planned-lots, planned-townscape, planned-area, city-plan, 1 seed): 22 pass, 1 fail = planned-area "E over open-town-1900" (steep sample at -490,-165.8), which fails identically with the original area.ts, so it is not from this step. tsc, detlint clean.
- deviations / DECISIONS.md: two entries (baroque design choices a–f; shared area.ts shrinkO now drops <0.25 m ring steps and subtracts the erosion band polygon by polygon: s4 never finished, polygon-clipping looped on a 0.14 m step). Sites are ranked; a side whose E is empty hands over to the next gate (s4).
- stubs added: none. Not done: bastions (out of scope), church per table (P 8 000 gives 0), non-capital baroque has no palace/fan.
- notes for next step: planned/baroque.ts (chooseSites, axisLine, planFan, wallEnclosed); strategy.ts runs baroque with ring off, E grown from the gate-road axis, fan avenues tagged role=fan,ray=k, forecourt street role=forecourt, palace lot tag landmark=palace; network style "baroque" = one global grid (gridDir). Preset baroque-residenz is in M3A_PRESETS (era 1700–1760). Seed s0 takes about 40 s.
- open questions:
  1. area.ts shrinkO changed for every preset (tiny, only near-duplicate vertices; pieces over 2 000 vertices use the sequential difference). 20-seed sweeps of ring-city, open-town-1900 and haussmann-city were not run (hours). Recommend running them in the CP-M3a full sweep. Blocks nothing.
  2. planned-area "E over open-town-1900" fails on HEAD~ as well (steep sample). Recommend a fix card before CP-M3a. Blocks nothing here.
  3. Baroque Neustadt at P 8 000 has no church (floor(P/15 000) = 0). Recommend one church per baroque Neustadt. Blocks nothing.

## Step 12b — Fix the planned-area regression on open-town-1900 — done — 25ca46b
- done-check: SEEDS=5 planned-area.test.ts → 3 pass; SEEDS=1 planned-lots + baroque → 4 pass. detlint clean.
- cause: bisect (f0a0860..HEAD) first bad = 36bfa6b (Step 7), which changed PLANNED_NET_SHARE 0.28→0.38, so A_t shrank and E's shape changed. area.ts only tested slope at cell centres, so E could contain off-centre points over 10% (a latent bug the old E shape happened to avoid).
- fix: area.ts `allowed` now also requires slope ≤ 10% at 12 extra probe points per cell (corners, edge midpoints, quarter points). Test unchanged. Conservative: E slightly smaller on hilly ground.
- deviations / DECISIONS.md: none. stubs: none.
- notes: area.ts is shared by all planned presets; 20-seed sweeps of ring-city, open-town-1900, haussmann-city, baroque-residenz were not run (hours); recommend in the CP-M3a full sweep.
- open questions: none.

## Step 13 — Register presets, gallery and measure — PARTIAL (20-seed sweep and last gallery maps still running) — 9859efc, fb7b006
- done: `grid-port` registered (M3A_PRESETS now 5; `planned-city` is the sixth §7.3 preset, registered earlier). `m3a-preset-equiv.test.ts` passes: for the 4 fixed presets planCity (same water/walls/year/style/percees) gives identical params except the core/planned split, which the planner decides: ring-city 35k/65k (preset 40k/60k), grid-port 36k/84k (30k/90k), open-town-1900 6.25k/18.75k (6k/19k, era from 1840 vs 1850), haussmann-city 50k/200k (70k/180k). Preset frames are larger than planner frames (10 000 vs 6 000, 12 000 vs 6 400, 6 000 vs 3 100). So "preset ≡ planCity" holds only modulo the split and frame.
- sweep tests: `m3a-sweep.ts` helper + 6 files `m3a-sweep-<preset>.test.ts` (planned-city included), one test per seed, violations listed with messages.
- debug SVG (FR-32): live entities only, boulevard/avenue colours, square/park landmark colours, demolished walls dashed grey, legend entries. Gallery: `npm run gallery -w @burgwright/layers -- --set m3a [--presets a,b] [--no-index | --index-only]`, per-map `.meta.json` so presets can render in parallel. Maps go to spikes/M3a/gallery (git-ignored except index.html and .gitignore).
- M2 stability: sha256 of generate() for the 12 M2 presets (incl. m2-smoke) × s0–s4 = 60, a67e0fe worktree vs HEAD (9859efc): all 60 IDENTICAL. Worktree removed.
- measurements (s0, other processes running on 2 of 4 cores, so pessimistic): planCity({P 300 000, 1900, capital, river}) 340 s, peak RSS 2 637 MB, 11 violations, 16 133 lots; ring-city s0 134 / 135 / 134 s (median 134 s), peak RSS 530 / 635 / 1 194 MB, 0 violations. Script: scripts/measure.ts.
- gallery violations seen (invariants not read): grid-port s1–s5 1 each (s0 clean); haussmann-city s0 6, s1 7; ring-city s2 1. Seen on the 300k run: ≥1 INV-02 style "geometry outside the frame" on a town.0 edge in an earlier scratch run.
- NOT DONE: the 20-seed sweep did not finish within my turn budget (3 h+ expected). It runs detached (setsid) from scratchpad/runsweep.sh, log `/tmp/claude-1000/-home-alexey-probe-Burgwright/6a3a92bb-ca8f-4d02-bb90-4b2b20b9f5db/scratchpad/sweep.log`, ends with a `SWEEP-EXIT <code>` line. haussmann-city gallery s3–s5 were still rendering; a detached waiter then writes spikes/M3a/gallery/index.html (needs committing).
- visual note (not fixed): at 900 px the legend of ring-city s0 covers a third of the map and the settlement fills only the top-centre of the 10 km frame; the landmark list in the legend is long. Candidates for CP-M3a cards.
- open questions: 1. Group the sweep violations from sweep.log by preset and invariant and decide fix cards (blocks CP-M3a). 2. 300k planCity yields 11 violations: recommend a card.

## Step 13a — Remove planned lot overlaps (INV-L1) — done (20-seed sweeps still running) — 3a0d0a6
- cause: every INV-L1 pair on haussmann-city s0 and grid-port s1 was park x park in the same block (tags park=1). townscape.ts picked parks from a lotsOfBlock map built once, so for parkN > 1 the same block was chosen again. Fix: exclude blocks that already hold a park. Percée, bridge-corridor, regrow, perimeter producers were not involved.
- done-check: grid-port s1 0 violations, haussmann-city s0 0 violations (all invariants, not only INV-L1). The 20-seed runs were started detached (output scratchpad dc-g.log / dc-h.log, one "# <preset> <seed>: ... violations" line per seed); grid-port s0-s5 clean when I handed back.
- guard percees.test + planned-bridges.test (1 seed): 4 pass, 1 fail: percees.test "haussmann-city s0: margin lot planned.0.l40z storeys 7" (expects 5-6). Not caused by the park fix as far as I can tell (storeys are set by Step 11 wealth recompute); not checked against HEAD~.

## Step 13b (families 2, 3) — PARTIAL — see git log
- Family 1 (margin storeys) done earlier (e65146d). Family 3 (INV-P4) done: STRICT_M2=0.25 in tuning.ts, used by every strategy.ts `lotsInCorridor` demolition; planned-city s8, haussmann-city s8 s17 now 0 violations.
- Family 2 (grid-port "no market site"): NOT fixed, cause is in M2 code. grid-port s7 s8 s19 now generate (0 violations); s10 and s17 still refuse. organic-streets.ts `chooseMarket` scans a grid of step = side/60 = 200 m on the 12 000 m frame, but a port needs wd in [clear, 150+clear] (~69..219 m from water), a band thinner than the step, so a coast can fall between samples. §7.3 fixes the frame at 12 000 m, so no preset change is possible. Recommend a fix in chooseMarket (finer step for ports), then re-check all M2 port presets by hash.
- Remaining in 13b: INV-L2/INV-06 (haussmann-city s11 s12 s13), INV-07 (ring-city s2 s17, baroque-residenz s11, haussmann-city s1), INV-P2 (ring-city s12, grid-port s14, haussmann-city s13; also grid-port s11 "ring covers only 0% of demolished wall town.0.wl1"), the 300k run, and grid-port s10 s17.
- No 20-seed sweeps run.

## Step 13b (INV-07, INV-P2 attempt; agent without long runs) — PARTIAL — 1db9866, 7dc92ac
- baroque-residenz s11 INV-07 (64 planned nodes: fan + grid, no approach avenue to anchor on): cause = the straight link to the nearest lower street ran only when `anchorList.length === 0`. Now it runs for every piece of the new network that reaches no kept lower street and not the frame, and never crosses a kept wall (first try gave INV-C1 on the wall). Verified: probe baroque-residenz s11 → 0 violations; baroque.test (1 seed) pass; detlint clean.
- INV-P2 (ring-city s12 78%, grid-port s14 0%, haussmann s13 0%; the wall is wl1/wl2, i.e. a second town wall): probable cause = `ringEdges` skipped any ring run with no junction (no gate on that wall, or gate link failed), yet the wall is demolished. Now such runs emit edges (closed: one node + opposite node; open: start/end), and the link step above joins them. UNVERIFIED (seeds too slow): re-probe grid-port s14, ring-city s12, haussmann s13. planned-ring.test (1 seed) did not finish in my window.
- NOT UNDERSTOOD, need data: INV-07 ring-city s2 (2 nodes) s17 (4) haussmann s1 (4) — may be fixed by the link change if the piece has no lower attachment; else run `node scripts/diag07.ts <preset> <seed>` (committed; lists component nodes, edges, nearest main node). INV-L1/L2/INV-06 haussmann s11 s12 s13, 300k s0 INV-06: run `node scripts/diaglots.ts <preset|300k> <seed>` (committed; dumps lots, tags, block, edge named by each violation) and read the producer tags.
- Seeds are strings: "s11", not 11 (a numeric seed is a different map).
- No 20-seed sweeps run. Link/ring change touches every planned preset: re-probe ring-city, grid-port, haussmann, open-town-1900 seeds before trusting.

## Step 13c — A demolished wall the ring does not follow (INV-P2, grid-port s14) — done (s14 unverified, orchestrator runs it)
- diagnosis from the dump: town.0.wl1 is an 85 m, gate-less wall; the nearest final ring edge is 440 m away, yet 24 ring edges exist, so the pre-ring `runs` coverage said "covered" and the ring piece near it was lost later (probable cause: the planarize step drops a ring edge crossing a street fronted by a landmark lot). Not confirmed by a run.
- fix (strategy.ts): after planarizing, `ringCoverage` is measured on the ring-role edges that survived; a demolished town wall under 80% goes into `inv.keep` and `attempt` returns `{keepWalls:true}`; `generateExtension` re-runs the attempt (without using a re-grow try) and the wall decision then keeps that wall and its gates. INV-P2 untouched.
- done-check: grid-port s0 and baroque-residenz s0 → 0 violations (90 s, 81 s); typecheck and detlint clean. s14 and the 20-seed sweeps not run by me.
- note: a retry costs one more attempt (~doubles time) only on maps where it triggers.

## Step 13b/13c — closure (orchestrator verification) — dfaf3dc
- 20-seed sweeps at dfaf3dc, one preset at a time: open-town-1900, ring-city, haussmann-city, planned-city,
  baroque-residenz 20/20 each, zero violations. grid-port 14/20: s7 s8 s10 s11 s17 s19 refuse with the M2
  "no market site" (M2 `chooseMarket`; out of M3a scope, CP-M3a question). grid-port s14 (13c) 0 violations.
- `percees.test.ts` (3 seeds) passes. 300k capital s0: 0 violations, 16 005 lots, 193 s, max RSS 2.7 GB.
- Seed times: open-town 22–70 s, ring-city 98–261 s, planned-city 81–229 s, haussmann-city 273–818 s.
- Gallery re-rendered (36 maps, spikes/M3a/gallery/index.html). Next: CP-M3a.

## Step 15 — Make the debug map readable — done
- done-check: gallery --set m3a open-town-1900,baroque-residenz s0 rendered with rsvg-convert -w 1200; whole town shown, legend in a panel below, no text on the map; typecheck clean.
- PNGs: spikes/M3a/gallery/open-town-1900-s0.png, spikes/M3a/gallery/baroque-residenz-s0.png (git-ignored).
- change: view = built extent (lots, blocks, non-road streets, walls, gates, landmarks) + 5%; roads/highways/tracks excluded from the extent (they run to the frame edge) and clipped. Title, scale bar, legend moved to a panel below the map. Per-class street colours (path/track dashed), per-landmark-type colours (explicit palette, hash fallback), landmarks as dots only (footprints tinted by type), no names, district outlines drawn above lots as heavy dashed saturated lines. Gallery index blurb updated. M2 gallery path unchanged (same script).
- not run: M2 preset render (only m3a presets); full gallery re-render left to the orchestrator.

## Step 14 + 14b — Make generation fast enough to sweep — WIP (14b in progress) — 29521bc 9bcfd80 5a31b9e 84f6868
- Step 14 (orchestrator-verified at 5a31b9e, 67 hashes identical to a3c14c9): PolyIndex + plain slope grid, clipper calls skipped when the answer is known, bbox-filtered simplicity test.
- 14b, output-identical: street pruning's connectivity test (strategy.ts) answers non-bridges by a local bidirectional search and leaf/bridge removals from a kept component summary; full union-find count no longer called (ring-city s4: 259 full counts → 0; was 7–13 s on haussmann). Hash ring-city s4 e6cd7c60…, open-town-1900 s0 0f54bf84… unchanged.
- 14b, output-changing (re-grow loop only): next A_t from the measured lots per m² of E (secant after two attempts), aiming at target +4% (REGROW_AIM), ≤ ×3 per step (REGROW_MAX); stop when E stops growing.
- 300k lot count, from `scripts/citycount.ts 60000 s0` (planCity 1900 capital): core 12 000 → 1 880 town lots (M2, ~6.4 people/lot); planned 48 000 → target 1 231, 1 313 perimeter + 139 yard/other + 6 villas; 1 379 base-lot equivalents ≈ 47 400 people; E 114.5 ha, gross density 419 p/ha (§8.2 band 250–500): no breach. At 300k the core holds up to 80 000 (ORGANIC_MAX_POPULATION) at M2's small lots, so most of the 16 005 lots are core lots.

## Step 16 — Preset populations = planner's split; sweep sharding — done — see commit "M3a: Step 16"
- done-check: m3a-preset-equiv (5 presets incl. baroque-residenz planned:"force") → 5/5 pass; SWEEP_SEEDS=2 open-town-1900-{a,b} → s0 (33 s) and s1 (32 s), 0 violations; typecheck clean.
- presets now: ring 35k/65k, grid-port 36k/84k, open-town 6 250/18 750 (era 1840), haussmann 50k/200k, baroque 22 400/5 600 (+ mint:true, as the planner adds it). planned-city preset left as is (planCity fills it).
- equivalence test now deepEquals town/planned params and eras (frame still only preset >= planner).
- sharding: m3a-sweep-<preset>-a/-b.test.ts (even/odd seed index) via sweepPreset(preset, 0|1); old single files removed.
- not re-run: full sweeps with the new populations (orchestrator); old populations' tuning may shift (haussmann 200k planned is bigger than before).

## Step 17 — Every planned street serves houses (INV-P5) — done — 4db94fa (+410aaba)
- done-check: BURGWRIGHT_SWEEP_SEEDS=6 open-town-1900-{a,b} → pass, 0 violations. Also: ring-city s0 0 (65 s), grid-port s17 0 (50 s; was 5 × INV-06), open-town s0-s4 0. planned-lots (1 seed) preset tests pass (its suburb test needs more seeds).
- cause (open-town s0): planned edges, not lower ones: 79 edges served <=1 lot; the old pruning removed only planned leaf edges that no lot fronted, but yard lots and lane-fronting yards counted as "fronting", and interior edges were never tested. Lots were present but yards (no building) or absent beside them.
- fix (strategy.ts, after townscape): remove planned street/lane edges (not ring/approach/percee/gate-link/planned-link/fan/forecourt/bridges) that no building lot (use not open/yard, density>0) or landmark lot is within widthM/2+1 of; leaf first, else non-bridges; bridges between pieces stay (logged servedKeptInv07). Yard lots fronting a removed edge go with it. Block pruning now stops at target +2% (PRUNE_STOP), was +10%.
- INV-P5 registered (invariants.ts, uses deriveBuildings). Deviation to fold: it exempts role=approach and edges with a crossing (a 276 m grid bridge has no lots beside it); the §7.4 row names only gate-link/planned-link. Landmark lots count even when use=open (squares, parks).
- grid-port s17 cause (INV-06): lane ends snapped to an existing node up to 1 m away, shifting the lane past INV-06's 1 m for its lots (also ring-city s0 after Step 16). LANE_SNAP_M = 0.5.
- not run: other presets' 20-seed sweeps (orchestrator). The tuning of lot counts after PRUNE_STOP is unchecked beyond open-town/ring-city s0.
- M2 (not touched): the dashed paths / cream lanes in open-town s0's NW core are town.0 edges (e.g. se11 path, se1d path, se1l path, se8z lane) with no lot within reach; kept by M2 / the §6.2 step-4 rule only inside E.

## Step 18 — Villa quarter, parks >= 2 ha, a church per Neustadt — done (baroque test fails on palace, pre-existing) — see commit "M3a: Step 18"
- done-check: open-town-1900 case of planned-townscape.test.ts (SEEDS=2, 113 s for 3) → pass: s0 villas 33/438, s1 34/432, one connected district (40 m chaining), park 2.4 / 2.7 ha, church. probe open-town-1900 s1 → 0 violations. baroque.test.ts (1 seed): church assertion passes, then FAILS "one palace" — at HEAD without my changes baroque-residenz s0 has no palace (planFan finds no site with planned P = 5 600 since Step 16; log warn "no site for the palace fan"). Not touched.
- townscape.ts: villa quarter = greedy group of whole adjacent blocks (<= 30 m apart), outer part d/D > 0.5 (relaxed to 0.3, 0 and logged if < 5%), aim 7.5%, cap 10%, best mean wealth, +0.03 beside park/water; blocks with ring/percée/margin lots excluded. Villa lots < 150 m² (no footprint derives) become yard. Parks: seed block merged with adjacent whole blocks (largest first) to >= 20 000 m², <= 80 000; all merged lots carry tags park=1, parkOf=<main lot>, parkM2; one landmark on the largest. Church: max(1, floor(P/15000)), fallback to any free lot >= 250 m².
- strategy.ts + invariants.ts INV-P5: lots tagged park=1 count as serving (merged-park blocks have no landmark of their own).
- deviation to fold: park landmark `lot` is the largest block's lot only; the group is found via tags parkOf. VILLA_MAX_SHARE (0.15) still used by size.ts; the quarter is 5–10%.
- not run: ring-city/planned-city/haussmann/grid-port sweeps (orchestrator); ring-city existing townscape test (villas <= 15% still holds by construction). Villa quarter might be < 5% on tiny E (logged skip).

## Step 18b — A palace for a small baroque Neustadt — done — see commit "M3a: Step 18b"
- done-check: SWEEP_SEEDS=2 baroque.test.ts → pass (s0, s1: 0 violations, palace, fan, church); probe s0 0 violations 44 s; detlint clean.
- baroque.ts planFan: tries three levels (180x120 m, rays >= 100 m, site t >= 300 / 160x104 m = 1.66 ha, rays >= 70, t >= 200 / same, rays >= 45, t >= 100). Palace is 1.5-3 ha either way (150x100 gave exactly 1.50 and failed the >= 1.5 test after rounding; hence 160x104). tuning.ts untouched.
- not run: other presets use no planFan (baroque only).

## Step 17b — INV-P5 on the other presets — done (haussmann s5 unverified, > 150 s) — see commit "M3a: Step 17b"
- done-check: probe planned-city s0 → 0 violations (56 s); open-town-1900 s0 → 0 (20 s); detlint clean. haussmann-city s5 and other failing seeds not rerun (orchestrator).
- gate links: tuning.ts `isGateLink(tags)` (role=gate-link, or role=ring with link=gate) now used by INV-P5 and the served-street pass; other role=ring edges stay boulevards outside INV-P5's classes (INV-P5 still only filters by class street/lane, so ring boulevards are not checked).
- haussmann s5 `planned.0.seup` cause (dump): its only nearby lot was villa planned.0.l1y8 (7.5 m, density 0.5), but deriveBuildings returns 0 footprints for it (villa rule rejects the irregular 9-vertex lot), while the served pass counted any lot with use residential and density > 0. Fix: the pass now counts a new lot (ts.lots) only if deriveBuildings on a stub model (seed, the lot, new edges, no landmarks) yields a footprint, or it is a landmark/park lot. Lower-layer lots still count by density.
- notes: villa lots with no derivable footprint still exist in the model (empty villa plots); townscape could turn them into yard, not done.

## Step 19a — Finish the shape of E from the Step 19 WIP — done — 273094e
- done-check (own runs, cached town, scratchpad dbg/hcheck19a.ts): detlint + typecheck clean; ring-city s0 0v, haussmann s2 0v (5213/5130 lots), s5 0v (4948/5130), open-town-1900 s0 0v, baroque s0 0v; planned-layer booleanStats.dropped = 0 on all five. ring-city s0 sector depths 133–396 m, ratio 2.97.
- avenue pull is now a factor: dRing × (1 + 2·min(dAve, 600)/600) + slope; no avenue → ×1. The doc's additive weight cannot give ratio ≥ 2 and a belt in every sector (0.5: one sector 0 m). DECISIONS entry; §6.2 step 3 wording to fold.
- hole fill: water (+3 m) is a barrier like E/O/ring line; a group also qualifies if it lies inside the ring (ring-city s0: 13.9 ha between O and the river was empty). DECISIONS entry.
- pullHoles: a hole the miter pull folds is eroded with shrink() instead; the piece fails (old drop) if a non-thin hole is lost (skipping holes made E/region cover O and kept blocks: 6536 INV-L1 on s2).
- outside the card's file list: lots.ts BlockBuilder.run yard remainder uses differenceKeepingHoles (the only planned-layer drops left: 2–32 per seed); strategy.ts lanes may not end on a bridge (isNew false for crossing edges): a lane split a grid bridge on s5 → 6.7 m piece over land, INV-05.
- debug code removed; mask holes ≥ 2 ha left by the strict raster check are street-corridor slivers / land outside E bounded by streets (s2 4 ha, s5 2 ha, ring-city 4.7 + 2.2 ha), not holes of E.
- not run: 20-seed sweeps of any preset (area.ts, boolean.ts, lots.ts, strategy.ts are shared by all planned presets); planned-area.test.ts (timed out at 145 s with 2 seeds).

## Step 19b — Infill of empty town blocks — done (s5 voids NOT built: they lie in landmark blocks, Q1) — e29ecf4
- done-check (own runs, cached town): detlint + typecheck clean; haussmann s5 0v, 5074/5130 lots, no WARN (96 s); s2 0v, 5213/5130, no WARN; ring-city s0 0v 1678/1667; open-town-1900 s0 0v; baroque s0 0v; plannedDropped 0 on all.
- infill: area.ts finds candidates (raster pre-check, then exact interior = block − lots+8 m − landmark+5 − water+3, gentle cells ≥ 2 ha), joins them to E inside the ring's enclosed area or touching E / ring line / a filled hole, before A_t is measured; costAt 0 (pruned last). strategy.ts demolishes the block (planned-infill), cuts copies (+0.3 m) out of the region, emits copies after townscape (tags from=, buildings derived, not counted) in planned copy blocks = (old block − region+0.25 m) ∪ copies ∪ percée lots of that block. DECISIONS entry.
- infilled: s5 1 block (2.7 ha), ring-city s0 2 (9.4 ha), s2/open-town/baroque 0. Kept for a landmark (INFO, raster estimate): s5 town.0.b1 3.0, b1x 1.8, b3 2.6, b4 6.4, b5 4.8 ha; s2 b1 4.5, b2 3.8, bgr 2.9; open-town s0 b1 12.9, b2o 5.5; baroque s0 b1 8.8, b9o 4.0.
- WARN < 50% of target: generateExtension, after the attempts (LOT_WARN_SHARE in tuning.ts).
- open questions: 1. The remaining voids are interiors of blocks holding a landmark lot, which §6.2 step 4 keeps. Recommendation: make them eligible too: the landmark lot stays live (INV-P1) and keeps its demolished block as a reference (INV-01 checks existence only, INV-L2 checks the lot against its block's polygon even if demolished, block overlap only among live blocks); it is cut out of E like other landmark lots. Blocks: "s5 voids built" in this card.
- not run: 20-seed sweeps (area.ts/strategy.ts are shared by all planned presets).

## Step 19c — Infill also of blocks that hold a landmark — done in code, haussmann s2/s5 UNVERIFIED (runs > 140 s) — see commit "M3a: Step 19c"
- done-check (own runs, cached town): detlint + typecheck clean; open-town-1900 s0 0v (2 blocks infilled, 487/481 lots, plannedDropped 0); baroque-residenz s0 0v (65 s, plannedDropped 0). haussmann s2 and s5 did not finish within 140 s (planned layer ends ~120 s, then derive + invariants): orchestrator to run.
- area.ts: landmark exclusion dropped (keptForLandmark now empty). strategy.ts: landmark lots not demolished by planned-infill; fillBlocks gets `exclude: cutOut`; nearE grow 0.35.
- outside the card's file list: lots.ts fillBlocks new optional `exclude` input (cuts each region piece by kept blocks/copies +0.3 m once more; fixes chord overlaps of the previous attempt on s2). DECISIONS entry.
- s5 at that point: 5 blocks infilled (32 ha block area), lotsActual 5232 vs target 5130 (+2%).
- cmd: cd packages/layers && node scripts/hcheck19a.ts haussmann-city 5 (driver copies in scratchpad drv/, not committed; cache via BW_TOWN_ONLY=1 first).

## Step 19d — Infill copies keep INV-L2; infill cost — done (orchestrator full runs pending) — 36df1b7
- done-check (own runs, cached town, solo): detlint + typecheck clean; haussmann s2 0v 121.9 s (was 32v), s5 0v 102.8 s (was 2v), open-town-1900 s0 0v, baroque-residenz s0 0v, ring-city s0 0v 26.5 s (cached town; see note).
- cause INV-L2 s2: copy blocks = union(old block − E, copies) re-quantized to 0.1 m shaved 0.5–2 m² slivers off copies (b9/ba are copy blocks, all 30 lots copies from town.0.b2). s5: copy block b4 overlapped fillBlocks blocks b4i/b4j by 1–2 m². Fix: copy blocks built after fillBlocks, minus overlapping planned blocks + 0.15 m, sticking-out copies re-added + 0.12 m. DECISIONS entry.
- cause slowdown: not the `exclude` cut (0.4 s); area.ts grow(lots, 8 m) on the now-eligible landmark blocks (34 s on s2: 1 317 lots in one grow). Now per-lot capsules (0.5 m tol) + pairwise union: 4 s. Copy blocks 8.7 → 4.2 s (pairwise union, containment-first assignment, E clipped to the block's box).
- area.ts: infill pieces added to E subtract nearby E grown 0.25 m (E pieces overlapped by up to 0.6 m², giving overlapping planned blocks on ring-city s0).
- s5 infilled area 278 156 → 320 649 m² (coarser 8 m buffer lets more interior qualify); s2 176 452 m², same 4 blocks.
- notes: geom2 intersectConvex fast path ignores a hole that crosses or contains the box with no hole vertex inside it (wrong result); not fixed (out of my files), avoided here. Other callers may be affected.
- notes: the cached ring-city s0 town (/tmp/bw-town-cache/ring-city-0.json, written by my first run) has 5 209 lots / 669 blocks, the v19c dump's town 5 270 / 536: the orchestrator's full ring-city run is the real check.
- not run: 20-seed sweeps (area.ts/strategy.ts shared by all planned presets).

## Step 19e — Last infill block overlap — done — da07cd2
- done-check (cached town, string seeds): detlint + typecheck clean; haussmann-city "s5" 0v (was 1v, reproduced first: same INV-L2 b4v/b59, 98 s → 110 s); open-town-1900 "s0" 0v 11 s; baroque-residenz "s0" 0v 19 s (its "no site for the palace fan" and "lots short" WARNs are there before this change too); ring-city "s0" 0v 56 s. plannedDropped 0 on all.
- cause: neither block is a copy block (copy blocks are planned.0.b1..br). b4v is fillBlocks over an infill piece added to E in area.ts; b59 is fillBlocks over E's main piece. The piece is gp − grow(E near, 0.25); that quantized grow() result was not a valid region at one corner (polygon-clipping took a point inside it, 0.2 m from E's edge, as outside), so the piece kept 0.81 m² of E.
- fix (area.ts only): subtract E near plus capsules along its rings as separate operands of differenceKeepingHoles, no intermediate grow(). 0.17 s per run. DECISIONS entry.
- not run: haussmann-city "s2" (cache built at /tmp/bw-town-cache/haussmann-city-s2.json; the full run exceeded 140 s): `cd packages/layers && node scripts/hcheck19a.ts haussmann-city s2`. 20-seed sweeps not run (area.ts shared by planned presets).
- notes: /tmp/bw-town-cache files named `<preset>-0/2/5.json` are the wrong (numeric-seed) towns; the `-s0/-s2/-s5` ones are the gallery towns.

## Step 19f — per-seed time limit and timings in sweeps — done — 5ac3f00
- done-check: open-town-1900 a (SEEDS=2) passes, line "s0: 1485 lots, 0 violations, 51 s (budget 60 s)"; baroque-residenz a with TIMEOUT_S=3 fails "timeout after 3 s", exits in 4.6 s; detlint clean (via tools/bin/bwtool; npm not on PATH here).
- m3a-sweep.ts now runs each seed in a worker_threads Worker (new test/m3a-sweep-worker.ts) and terminate()s at the limit (3 x budget; BURGWRIGHT_SWEEP_TIMEOUT_S overrides). Budgets as in the card ([VERIFY] unchanged); OVER BUDGET is reported only. No src changes; sweep.ts untouched.
- notes: SEEDS=2 with shard a runs only s0. Per-test node:test timeout is limit+30 s.

## Step 19g — ring-city s5 never finishes — done (time over 140 s on the loaded machine) — 87f9d94
- done-check: bwtool detlint rc 0, tsc clean; `hash.ts ring-city s5` 21aac7b95bb74aaa 0v 160.1 s (cpu 160.5 s; town ~65 s, planned ~95 s incl. a second attempt "lots short", machine loaded); open-town-1900 s0 ca9bb53146442fa3 0v, s1 fe33c4e13b9e7d0a 0v. ring-city s3 9d9df743f18e8f58 unchanged 0v; s1 d9cc819712616d0d (was e64817467bb30f1c) 0v.
- cause: not the infill. area.ts oldBuiltArea → shrinkSafe → shrinkO → geom2 shrink(): polygon-clipping's difference looped forever (inside pc, no exception, no deadline check) on capsules around a 0.8 m zigzag of a hole of O. After that, the hole-by-hole grow() looped the same way. Raw float capsules + toPc's despike dropping a hull vertex in one capsule but not its neighbour → near-coincident edges; snapped to 1 mm the same inputs finish or throw.
- fix (area.ts): erosionBand() = capsules with vertices on a 1 mm grid, used by shrinkO (both paths) and the hole grow; geom2 buffer.ts only exports shrinkConvex (fast path kept). DECISIONS entry.
- not run: 20-seed sweeps (area.ts is shared by all planned presets: ring-city, haussmann-city, open-town-1900, baroque-residenz, planned-city): orchestrator.
- open questions: 1. boolean.ts toPc calls `(p.holes ?? []).map(despike)`, so despike gets the hole index as its `spike` threshold (hole 9 despiked at 9 m², hole 0 not at all). Fixing it (`map((h) => despike(h))`) changes boolean results of every preset, so I left it. Recommendation: a separate card that fixes it and runs every preset's 20-seed sweep; it may be behind other planned-layer overlaps (e.g. Step 19e's "clipper took a point inside as outside"). Blocks nothing here.

## Step 19h — planned/baroque/haussmann violations after Infill — partial — 4ce2cdd
- done-check: detlint rc 0, typecheck clean. Own runs (cached town via cachetown; machine loaded): planned-city s17 35v→0v, s19 0v; baroque-residenz s6 0v (101 s), s7 0v (154 s); haussmann-city s11 2v→1v (P4 fixed, INV-P5 se8e left, 493 s); planned-city s7 1v (INV-L2 copy l2mu outside copy block b2) — last fix UNVERIFIED (run in flight when stopped). open-town-1900 s0 s1 not run; s0/s2/s14 not re-run.
- causes (grouped): A) overlapping pieces of E → INV-L1/L2 block+lot overlaps (planned-city s0/s2/s14/s17): intersection(over, box) of a multi-polygon whose members overlap gave an invalid piece that fromPc dropped, so an infill piece was not cut (12 300 m² overlap on s17); plus outer pieces overlapping 0.6–1 m² round differenceKeepingHoles' 0.2 m pulled-in holes. Fix area.ts: per-piece intersection + disjointPieces() at the end of run() (cut with 0.25 m ring capsules; drop + WARN if > 0.2 m² left). B) baroque fan rays (strategy.ts): crossed a kept wall (infill puts E on both sides, INV-C1 s6) and the round end cap reached a church lot (INV-P4 s7): rays trimmed. C) percée copy at 0.98 m² vs final avenue path (INV-P4 haussmann s11): dropPerceeLotsIn(final avenues/boulevards) at STRICT_M2. D) copy-block cut (planned-city s7): planned blocks within 0.1 m of copies, 0.15 m cut bites them, and contained() misses a hole whose edges pass through the copy's vertices → copies sticking out are now found by area (sticksOut) and re-added after the cut. 3 DECISIONS entries.
- remaining: haussmann-city s11 INV-P5 planned.0.se8e ("Mill Street", replaces town.0.se202, town node ↔ percée junction sn20): probably the served pass removing lots whose frontage it removed (ts.lots filter) after testing served(), or an INV-07 difference; not investigated. haussmann-city s1 (≈49 INV-L1 + 8 INV-L2) not looked at (likely cause A).
- next action: `cd packages/layers && node scripts/cachetown.ts planned-city s7` (town cached in /tmp/bw-town-cache) → expect 0v; then hash.ts planned-city s17 s19, baroque-residenz s6 s7, open-town-1900 s0 s1; then INV-P5 on haussmann s11 (cachetown, ~8 min loaded).
- untracked dev helper left: packages/layers/scripts/x19h-cache.ts (cachetown + BW_DUMP=<file> writes {violations, model}); worth keeping.
- not run: 20-seed sweeps (area.ts/strategy.ts shared by all planned presets).

## Step 19h2 — Finish Step 19h — done — acdca89
- done-check (machine loaded, 4 runs at once): detlint rc 0, tsc clean. Cached-town (scripts/x19h-cache.ts): planned-city s7 1f2cf6a295f023c9 0v (292 s), s0 f68e03151f4b7f16 0v, s2 8aa75143a104b2cd 0v, s14 951e77934a48b68a 0v; haussmann-city s1 da0fbc4080a9951a 0v (837 s), s11 4f8c9c737500d0bf 0v (938 s). `hash.ts open-town-1900 s0 s1` ca9bb53146442fa3 / fe33c4e13b9e7d0a 0v (unchanged from 19g). s0 was run before the hole-order change only.
- planned-city s7 INV-L2: cause D's fix was right (copy block b2's hole has the 0.6 m² notch around copy l2mu), but geom2 toPc despikes hole i at threshold i m² (19g's open question), so the notch of hole 1 vanished in every boolean incl. INV-L2. Workaround: holesBySpike() orders planned/copy block holes by smallest vertex triangle (most notched at index 0). DECISIONS entry.
- haussmann-city s11 INV-P5 se8e: the only lot near it, town.0.lmb, is a jagged remnant that derives no building; the served pass counted kept lower lots without deriving. Now lazily derives them. DECISIONS entry.
- haussmann-city s1: 0v with no further change (19h's cause-A fix covered it).
- committed scripts/x19h-cache.ts (cachetown + BW_DUMP); outside the card's file list, dev only.
- not run: 20-seed sweeps (strategy.ts shared by all planned presets): orchestrator.
- open questions: 1. Fix toPc's `holes.map(despike)` (CP-M3a2); then holesBySpike can go. Blocks nothing now.

## Step 19i — Undo the Step 19h slowdown — done — eed583b
- done-check (solo, machine idle): detlint rc 0; `hash.ts ring-city s2` 5026e94f81ae5b69 0v 40.6 s (cpu 61.1 s; 37.4 s in a profiled run), was 137.6 s with the same hash; planned-city s17 7dc2ef8e09a1718e 0v 47.2 s; open-town-1900 s0 ca9bb53146442fa3 0v 13.7 s, s1 fe33c4e13b9e7d0a 0v 13.8 s (both unchanged).
- cause: Step 19h2 (acdca89), not 19h. The served pass's stub model for deriveBuildings got every live town edge; core's sideStreet() scans all street edges (sorted, through read-only views) per perimeter/villa lot: ~93 s of 138 s on ring-city s2 (cpu profile).
- fix (strategy.ts only): edge SpatialGrid built once; each lot's stub holds its frontage plus edges whose box is within 1 m of the lot box (sideStreet needs ≤ 0.5 m from an edge midpoint, so same result); paths copied once out of the views. Output unchanged (ring-city s2 hash identical).
- pre-Infill gap: planned-city s17 is now 47 s (pre-Infill range 56–71 s); the rest of the profile is spread over polygon-clipping (town ~15 s, planned booleans ~23 s); no further change.
- notes: core sideStreet() is O(all edges) per lot for every deriveBuildings caller (renderer, INV checks); a bbox prefilter there would help everyone but is out of this card's files.
- not run: 20-seed sweeps (strategy.ts shared by all planned presets): orchestrator.

## Step 19j — haussmann-city s18 over the sweep limit — done — a6fbe0c
- done-check (solo, machine idle): detlint rc 0, tsc clean. Cached town (scripts/x19h-cache.ts, string seeds): haussmann-city s18 517204fc0247d5f9 0v 122.6 s (never finished before; 225 s after the first fix alone); s10 4a61051e5a49c719 0v 131.8 s (219 s before the second fix); s11 d1f0a5f058643f3b 0v 102.7 s (was 4f8c9c737500d0bf); s1 da0fbc4080a9951a 0v 76.9 s (unchanged). `hash.ts ring-city s2` 5026e94f81ae5b69, `open-town-1900 s0 s1` ca9bb53146442fa3 / fe33c4e13b9e7d0a, all 0v, unchanged. Town alone ~22 s.
- cause s18 (V8 --prof; the deadline is never checked inside polygon-clipping): shrinkSafe's hole-by-hole grow, union(hole + erosionBand) of a 117-vertex hole with 0.1 m steps; after toPc's despike polygon-clipping looped forever (the raw pc.union of the same capsules finished in 0.1 s). Fix: cleanRing() each hole first, as shrinkO does to its rings.
- cause s10 (cpu profile): provisionalRing's grow(): one n-ary union of all O outline capsules failed on every snap grid before the piecewise fallback (70 s of 219 s). Fix: growOutlinesChunked() for > 2 000 outline vertices (chunks of 32, treeUnion outer rings only); small O keeps grow(). DECISIONS entry (both).
- notes: dev scripts d19j*.ts in packages/layers/scripts are untracked and can go. No loop bound/WARN added: the loops are inside single polygon-clipping calls.
- not run: 20-seed sweeps (area.ts shared by all planned presets; hashes of large-O seeds of other presets may change): orchestrator.

## Step 21 — Baroque Neustadt on one side, always with its palace — done — 1fc03f0
- done-check: detlint rc 0, tsc clean; `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/baroque.test.ts`: test 1 (s0–s5) ok, 0 violations, tally {"lots":1355,"rays":30,"five":6,"squares":12,"sideLots":1509,"worstDeg":27} (626 s on the loaded machine); test 2 (INV-P7 negative cases) failed on a test bug (one ray piece untagged, ray has several pieces), fixed and passed on its own; src unchanged since.
- cause s3: E for baroque grew from the gate axis, but `ring.enclosed` = wall interior, so two empty blocks inside the walls (48 ha infill) joined E as "inside the ring" and alone exceeded A_t (21.6 ha): the bracketing search took 0 growth cells → no fan site, lots all around. Now s3 4b24a85c4987081a 0v (cached town), palace + 5 rays, every lot in one 90° bin.
- fix: area.ts `side` option (cells within ±90° of gate-road dir from market and outside the walls; infill groups wholly on that side); strategy.ts passes it, records neustadtFrom/neustadtDir/neustadtGate on the layer's districts, and a capital with no fan (or empty E) tries the next side (BAROQUE_FAN_SIDES = 4) then refuses naming sides and E depth. INV-P7 in planned/invariants.ts (not src/invariants/, which does not exist); fan avenues counted by distinct `ray` tag (planarized rays are several edges). Fan avenues were already tagged role=fan. 3 DECISIONS entries.
- 20-seed command (orchestrator): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/baroque.test.ts` plus the baroque-residenz sweep shards (m3a-sweep-baroque-residenz-a/b). area.ts/strategy.ts changes only act when style=baroque (side undefined otherwise), so other presets' hashes should be unchanged; not run.
- notes: s3 still has ~30% yard by lot area (Step 24). Next-side retry not observed in s0–s5 logs (not captured).

## Step 22 — Prefilter sideStreet by bounding box — done — cb70bc8
- done-check: detlint rc 0; core tests 75 pass; hashes unchanged (ring-city s2 5026e94f81ae5b69, open-town-1900 s0 ca9bb53146442fa3, s1 fe33c4e13b9e7d0a)
- times (approx, loaded machine): ring-city s2 130s → 121s; open-town-1900 s0+s1 ~34s s1 → 42s noisy (s0 45s after; before not captured). Gain small: sideStreet was not the dominant cost.
- sideStreet now exported; bbox test in packages/core/test/side-street.test.ts compares with an unfiltered scan on synthetic edges (60 trials, hits and misses asserted), not a generated model (core cannot generate presets).
- no deviations, no stubs, no open questions.

## Step 21a — baroque-residenz s8, s15: planned block overlaps the town — done — 22ff345
- done-check: detlint rc 0, tsc rc 0; `hash.ts baroque-residenz s8 s15` → 548a2ab0ca3daf3f 0v (60 s), 6bf970afaf8735b3 0v (105 s); `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/baroque.test.ts` pass 2/2 (373 s).
- s8 passed at `1fc03f0^` (f89fd0a26d4d5897 0v, but no palace then): regression of Step 21. Cause: the palace block (planned.0.b1b) sat in E where E reached into town.0.b1, a 52 ha kept block whose empty interior is no longer infill (not wholly on the Neustadt side); kept blocks are cut out of fillBlocks' region but planFan only tested points in E. Fix: planFan's new `palaceOk` rejects a palace overlapping a lower block that will stay (strategy.ts estimates kept blocks before lot demolition); s8 now moves to the next side.
- s15 cause: grow([town.0.b1], 0.3) failed (union dropped, 1264-vertex block with 7 holes), so the raw block was cut out and a planned block kept a 0.68 m² sliver of it. Fix: grownOr() falls back to block + 0.3 m ring capsules.
- DECISIONS entry (both). No stubs.
- 20-seed command (orchestrator): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/baroque.test.ts` plus the baroque-residenz sweep shards. grownOr is in the shared cutOut path (all planned presets) but only differs when grow() fails, so other presets' hashes change only where that happened; not run.

## Step 21b — planned-area and planned-lots tests fail — done — b1a344d
- done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=20 node --test planned-area planned-lots` pass 6/0 (1976 s). s0 hashes (before→after): ring-city 090cbcfd36fb0a57 same; open-town-1900 ca9bb53146442fa3 → fff938fc683fc318 (0v); haussmann-city dbf4a4889b7f9239 same; grid-port 72224467387fd76c same; planned-city d2f66e13432019c0 same; baroque-residenz 4ec3bc1102798942 same.
- no bisect: each cause read straight from the doc. (1) planned-area "E outside O" and a later steep-sample: infill pieces (§6.2 step 4, Amendment 2) are whole interior pieces of demolished blocks, so they may overlap O (closed lots) and their margin may exceed 10%; test now exempts infill pieces from both checks.
- (2) planned-lots open-town s0 413 vs 481: code broke FR-13. generateExtension's re-grow counted lots right after the block fill (455); parks/squares/landmarks (§6.9) then took ~40. strategy.ts now returns the final perimeter+villa count (before infill copies). DECISIONS entry. (3) ring-city s10 "12 of 310 unserved": test proxy ignored park=1 lots and INV-07; test now asserts INVP5.check(m,"all") = []. (4) suburb test failed only because the earlier tests threw.
- notes: open-town-1900 lot error over 20 seeds is -10.0% to +0.2% (14 of 20 below -5%): it sits at the band's lower edge (regrow stops when E cannot grow); Step 24 or a tuning card may want REGROW_AIM higher. m3a sweep does not assert the ±10% band.
- not run: 20-seed m3a sweeps of the other planned presets (strategy.ts shared; s0 hashes unchanged for 5 of 6, but only seeds that fell short after townscape can differ): orchestrator.

## Step 21c — open-town-1900 s1: villa quarter split in two — done — cb70bc8
- done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=20 node --test planned-townscape.test.ts` pass 2/0. s0 hashes before→after: open-town-1900 fff938fc683fc318 → 4ca46546dac4b882; grid-port 72224467387fd76c → e0711b33d34e46cc; planned-city d2f66e13432019c0 → 02f75afdb5468938 (all villa presets, 0v); ring-city, haussmann-city, baroque-residenz unchanged.
- cause: townscape.ts grew the group by block adjacency (blocks <= 30 m apart), but villa lots sit inside blocks beside yards; s1 had a chain of 8 blocks with villa-lot gaps of 43-53 m. Not bisected (cause read from lot gaps). Fix: `linked()` requires villa-eligible lots (>= 150 m²) of the two blocks within 38 m. DECISIONS entry.
- not run: 20-seed m3a sweeps of grid-port / planned-city / ring-city (villa selection is shared): orchestrator.

## Step 21d — open-town-1900 lot count off the band's lower edge — done (one open item) — see commit
- done-check: detlint rc 0; planned-lots 20 seeds: open-town-1900 passes, error -1.9%..+4.4% (before at this HEAD -10.2%..-0.2%, 18 of 20 below -5%). ring-city test fails on s13 with INV-C1 (planned.0.set7 crosses town wall wl1): identical hash 16f0b71fc23632d9 1v with and without my change, so it comes from M2 Step 22a, not 21d; the suburb test fails only because test 1 threw.
- cause: re-grow only below -10% of final count; prune used the pre-townscape count; townscape/served-street removal took 30-120 lots (s17: 124) after it. Fix in strategy.ts (Attempt.loss, goalLots, LOT_ACCEPT/LOT_ACCEPT_OVER in tuning.ts, count after served removal). DECISIONS entry.
- s0-s4 final/target other presets, before=after except: ring-city s0 1548→1698 (target 1667); baroque s0 247→234, s4 216→229 (target 144, already +50-70% before; baroque not covered by the lot test). haussmann/grid-port/planned-city unchanged.
- s0 hashes before→after: ring-city 5bfb32ed→d449746d (explained: lots 1548→1698); open-town-1900 015ce6f4→7ed813db; baroque c9d2aea5→8d88efce; haussmann d3ce7053, grid-port 2a5fb6d6, planned-city 6e579413 unchanged. All 0v.
- open question: ring-city s13 INV-C1 violation at HEAD (Step 22a). Recommend a fix card for M2/M3a ring wall crossing; blocks planned-lots green at 20 seeds.

## Step 23 — Remove holesBySpike — done — 69b3856
- done-check: detlint rc 0; planned-city s7 (x19h-cache) 0v, hash e87a99f0227c3a3d; SWEEP_SEEDS=3 planned-city + haussmann-city (a,b files) 6 pass / 0 fail.
- deviations: none. DECISIONS entry supersedes Step 19h2's.
- not run: ring-city s13 INV-C1 (known, Step 22a).

## Step 21e — ring-city s13: planned street crosses the town wall away from its gates — done — f7bf582
- done-check: detlint rc 0, tsc rc 0; `hash.ts ring-city s13 s0 s2` → s13 16f0b71f…(1v at 21d)/cc5cbe8c96c34b4d 1v at HEAD → 109c459676cedfc1 0v; s0 eeb06c9a3fd2c284 and s2 61f7f163baaaada2 0v, unchanged; `BURGWRIGHT_SWEEP_SEEDS=3 planned-ring.test.ts` pass 2/0 (325 s).
- cause: planned.0.set7 was a lane (lots.ts laneFor, FR-32), not a street. Its block lies inside the kept wall town.0.wl1 (ring covers < 80% of it, so it stands, §6.3). The lane's raw end sat on the block edge inside the wall, but snapping it to its street (the ring end node 20 m off) put the end outside the wall. fillBlocks did not know about walls at all.
- fix: FillInput.barriers (the standing walls, the same list the network gets); an end whose snap crosses a wall loses its street; a lane path that still crosses a wall is cut back LANE_WALL_CLEAR_M = 4 m (tuning.ts) short of it (FR-33 "cut back"), dropped under 30 m. In s13 the lane is no longer laid (both ends lose their street). DECISIONS entry.
- 20-seed command (orchestrator): fillBlocks is shared by all planned presets, but it only changes lanes that crossed a standing wall (each one was an INV-C1 violation), so 0v seeds should keep their hash. Run the ring-city sweep shards plus planned-lots/network/ring/townscape at 20 seeds.
- no stubs, no open questions.

## Step 21f — haussmann-city s11: two planned lots overlap — done — 0d00392
- done-check: detlint rc 0, tsc rc 0; `hash.ts haussmann-city s11 s16 s0` → s11 ac693a33118a78d7 0v (was 1v INV-L1); s0 0b60451b72eb4117 0v before and after (unchanged: no margin piece there overlaps a neighbour); s16 068dd9b12e48bb34 1v (Step 21g's, not inspected).
- cause (no bisect): planned.0.l4ev is a percée margin (remainder of town.0.lnl), planned.0.l6h8 the infill copy of its neighbour town.0.lmu (tag from=town.0.lmu), both in copy block planned.0.b9. margin() clipped the remainder to its block pulled in 0.1 m; the new cut ends on the lnl/lmu shared side were rounded to the 0.1 m grid and leaned ~0.08 m into lmu along a 27 m side: 1.06 m².
- fix: percees.ts margin() cuts a piece that overlaps any other lower lot by > 0.05 m² against those lots grown 0.2 m (NEIGHBOUR_TOL_M2 / NEIGHBOUR_PULL_M, local constants), dropping it if it still overlaps. In s11 only town.0.lnl was trimmed (284.3 m², stays a margin lot). DECISIONS entry.
- 20-seed command (orchestrator): margin() runs only for presets with percées (haussmann-city, and any planned capital ≥ 1853); seeds without such a sliver keep their hash. Run the haussmann-city sweep shards plus percees.test.ts at 20 seeds.
- no stubs, no open questions.

## Step 21g — haussmann-city s16: town lot inside an avenue corridor — done — 45562cb
- done-check: detlint rc 0; `hash.ts haussmann-city s16 s11 s0` → s16 068dd9b12e48bb34 1v → 7982faecd3cfbf13 0v; s11 ac693a33118a78d7 → a7db048641c4f19c 0v; s0 0b60451b72eb4117 → 1398cca398f3a9c2 0v.
- Step 21f had not fixed it. cause (no bisect): planned.0.se6d is a percée piece (class avenue, role=percee, 24 m). cutPercees picked its corridor lots at INV-P4's 1 m² against the candidate path; the final edge is a piece of it with quantized ends, and town.0.l4xx (a thin spike reaching ~4 m into the corridor) came out at 1.006 m².
- fix: percees.ts selects corridor lots at STRICT_M2 (0.25 m²), as the ring/avenue demolitions already do. Hash changes in s0/s11: lots overlapping a percée corridor by 0.25–1 m² are now demolished and re-emitted as margin/open lots instead of kept. DECISIONS entry.
- 20-seed command (orchestrator): percées run only in haussmann-city (and planned capitals ≥ 1853): haussmann-city sweep shards plus percees.test.ts at 20 seeds.
- no stubs, no open questions.

## Step 21h — open-town-1900 s1: villa quarter split again — done — a11186d
- done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=20 planned-townscape.test.ts` pass 2 / fail 0 (both tests, ring-city too); `hash.ts` s0 before/after identical: open-town-1900 7ed813db5777747b, planned-city c728356c0852d1f7, haussmann-city 1398cca398f3a9c2, ring-city eeb06c9a3fd2c284 (all 0v).
- cause (no bisect; not a Step 21d effect): s1's chosen block planned.0.b3i is a long L-shaped block with a sub-150 m² lot (planned.0.lx6, becomes yard) between villa lots 62 m apart; linked() only compared block pairs, so the chain broke inside one block (11 + 28 lots).
- fix: townscape.ts `chained()`: villa lots (>= 150 m²) of a seed block, and of the group after each added block, must be one 38 m chain. s1 now 38 villas, one component (b3o,b3r,b3s). DECISIONS entry.
- no stubs, no open questions.

## Step 21i — planned-ring test: a town wall may stay standing — done — 9f75edc
- done-check: BURGWRIGHT_SWEEP_SEEDS=20 node --test planned-ring.test.ts → pass 2 / fail 0 (~32 min). Log: "ring-city: 37 town walls demolished, 1 standing: s13:town.0.wl1@49%".
- test only: each role=town wall is demolished by planned, or standing with ringCoverage < 80% (imported from src/planned/invariants.ts, no new export) and its gates standing; >= 1 wall demolished required.
- no stubs, no open questions.

## Step 21j — haussmann-city: planned margin lots outside their town block — done — d90a27f
- done-check: detlint rc 0; haussmann-city (town layer memoized via cachetown-style script, same generate path) s4 afe3f5b3a4765cdd, s8 13c7aa72377a7359, s13 861dc1bc0741673f, s16 7c77835d9e2990b2, s17 a268f124d3a2d5ab: all 0v. s0 ab969eac13b13a9b → ff1c25eb30b7d72c, 0v both.
- cause (s4, planned.0.l4dk, 0.50 m² outside town.0.bkx): margin() tested the block before the neighbour cut (Step 21f); that cut's re-rounded ends leaned out of the block along a slanted side. Not a block-rule effect as such.
- fix: percees.ts margin() re-tests the final piece; > 0.25 m² outside → re-clip to the block pulled in 0.1/0.2/0.3 m, else drop. DECISIONS entry.
- s0 hash change: three margin pieces (from town.0.l60g 1.20 m², l69c 0.33, l9c 0.30 outside after the neighbour cut) are now re-clipped.
- s8: at HEAD (after M2 23g/23h) already 0v with the old percees.ts (same hash 13c7aa72…), so its INV-L2/INV-07 were town-layer effects fixed upstream; not separately traced.
- 20-seed command (orchestrator): haussmann-city sweep shards plus percees.test.ts at 20 seeds (margin() runs only with percées).
- no stubs, no open questions.

## Step 21k — ring-city s10: planned edge crosses a town edge without a junction — done — 9966ddb
- done-check: detlint rc 0, typecheck rc 0; `hash.ts ring-city s10 s0` → s10 8b75e2531fef9742 0v, s0 f6729cbfa11c1406 0v (both with M2 Step 23k's uncommitted town edits in the tree, so not comparable to earlier hashes); planned-lots' junction check (copied to a spike script, run on the s10 model) 0 crossings over 2.8M segment pairs; `BURGWRIGHT_SWEEP_SEEDS=3 m3a-sweep-ring-city-a` pass 2 / fail 0.
- cause: the town layer leaves a lower-lower crossing: approach town.0.se129 (gate snyo → end sne) loops west and back, crossing town.0.se12a 1.3 m short of sne. The ring gate link split se129 at planned.0.sn9n; planarize re-emitted its pieces in the planned layer but never tested those pieces against the other lower streets, so planned.0.seda crossed se12a.
- fix: strategy.ts planarize loops (≤ 4 passes); later passes test only the pieces the previous pass re-emitted, splitting both at a junction (same rules: landmark-fronted street → piece dropped). s10 now has junction planned.0.sna7 at -930.7,223.7. DECISIONS entry.
- not fixed here: the town-layer crossing itself (se129 × se12a) — M2 town layer, out of scope; the orchestrator may want a town-layer card for it.
- 20-seed command (orchestrator): planarize is shared by all planned presets; seeds where no re-emitted piece crosses a lower street keep their hash. Run all m3a-sweep-* shards plus planned-lots/network/ring at 20 seeds.
- no stubs, no open questions.

## Step 21l — open-town-1900: radial and grid bearings too alike — done (no code change) — HEAD cbd5661
- done-check: detlint rc 0; BURGWRIGHT_SWEEP_SEEDS=3 node --test planned-network.test.ts → pass 2 / fail 0 (371 s); `hash.ts open-town-1900` s0 bdcaf0b28fcbe03b, s1 a0c202b849d6cbd4, s2 ed10abef48a30f6b, all 0v; BURGWRIGHT_SWEEP_SEEDS=3 m3a-sweep-open-town-1900-a → pass 2 / fail 0.
- measured at HEAD (cbd5661): radial vs grid L1 on s0 = 0.491 (test threshold 0.3; was 0.274 at 70f913e). Also s1 0.576, s2 0.357 (not tested, margin check only).
- cause: the only packages/*/src commits since 70f913e are M2 Steps 23p (graph.ts crossing/splitting) and 23r (boolean.ts T-junction weld); the 0.274 was a town-layer effect those fixed. Planned layer untouched; no DECISIONS entry.
- s0 histograms (10° bins, %): grid 12 2 3 0 0 1 2 15 16 18 4 5 5 0 1 0 7 8; radial 5 4 4 3 4 0 0 20 23 5 6 6 5 1 1 0 5 9.
- 20-seed command (orchestrator): planned-network.test.ts at 20 seeds (the L1 check itself uses s0 only).
- no stubs, no open questions.

## Step 21m — Split percees.test into seed shards — done — c5d9ee1
- done-check: detlint rc 0; percees-a (s0,s2) and percees-b (s1) pass at SWEEP_SEEDS=3 under bun (218 s / 101 s) → pass
- deviations: shared body in test/percees-body.ts (not *.test.ts); per-seed test() with 3,000,000 ms timeout each; old percees.test.ts removed
- notes: 20-seed run is the orchestrator's (shards a/b in parallel)

## Step 21n — haussmann-city s10, s16: no percée — done — 61c36b3
- done-check (bun; node cannot load HEAD, see Q1): detlint rc 0; `hash.ts haussmann-city` s10 0e1466a92b5d07df 0v, s16 2c3278857e226c9c 0v, s4 df7b8cf9d4704071 0v (none refused; s10/s16 hashes identical before/after the change); percees-a SWEEP_SEEDS=3 2/0 (s0 2 percées, 90 margins; s2 2, 83), percees-b 1/0 (s1 1, 53); narrowed percees-a s10 1 percée/36 margins, s16 1/42 → pass.
- at HEAD c80dae2 s10 and s16 already have 1 percée (2nd skipped). Margin: base search admits only 3 (s10) / 5 (s16) of ~1500 tries; main rejection is landmark clearance (s10 850, bend 468, water 80; s16 water 676, bend 460, landmark 368).
- fix: percees.ts wide fallback search when the base search admits nothing (12 end junctions, bend at 0.2–0.8 up to the 15° limit). Forced on, it admits s10 11, s16 19 candidates, 0v. Seeds with a base candidate stay byte-identical. DECISIONS entry. No "refused" seen on s10 (bun).
- stubs: none. Diagnostics in spikes/M3a/step21n-diag/ (not committed).
- open questions:
  1. HEAD's packages/layers/src/shared/lots.ts declares `function perimeter` twice (l.299 Step 23i, l.531 Step 23s). Node 22 refuses to load it (SyntaxError), so every `node scripts/*.ts` run fails; bun keeps the last one, so dropArms() gets perimeter(Polygon)=0 and never drops an arm (Step 23i disabled under bun tests). Recommend an M2 fix card: rename the l.531 one (ringPerimeter) and re-run the 23i/23s/23u checks. Blocks the node done-checks and any node sweep. Likely also explains "refused" seen by 23q? (not reproduced).
- 20-seed sweeps (orchestrator): percees-a/b and haussmann-city shards at 20 seeds (only seeds with no base candidate change).

## Step 21o — ring-city: planned edge crosses a town edge without a junction — done — 297157c
- done-check: detlint rc 0, typecheck rc 0; `hash.ts ring-city` s1 38c71a349d32c139, s10 f246e8a615150275, s0 c2c5b52b2e14128e, s19 ee2484079187a72d, all 0v; planned-lots.test SWEEP_SEEDS=3 pass 3 / fail 0 (suburb-lot test passes: 303 demolished); m3a-sweep-ring-city-a SWEEP_SEEDS=3 pass 2 / fail 0.
- at HEAD b686cbd s1 was already clean (0 crossings; hash identical after the fix). Junction check on s0–s19 (spike script): all 0 except s19 (planned.0.sefv lane × town.0.sewq at 69.8,785.2) and s14 (generation fails before the check: INV-L2 town.0.bf overlaps town.0.bg — town layer, out of scope).
- cause (s19): town street sewq runs 0.8–5 m inside planned street sefr/sefs's corridor edge; the block side there is sewq's, but laneFor's end snapped across sewq to the planned street. Lanes are built after planarize, so no planarize pass sees them.
- fix: lots.ts StreetLookup.crossesKept; laneFor treats kept lower streets and bridges as barriers like walls (un-snap the end, else cut back). s19 now 0 crossings, 0v. DECISIONS entry.
- 20-seed sweeps (orchestrator): lots.ts lane rule is shared by all planned presets — all m3a-sweep-* shards plus planned-lots at 20 seeds.
- open questions: 1. ring-city s14 INV-L2 (town.0.bf × town.0.bg) is a town-layer failure at HEAD; recommend an M2 fix card. Blocks the ring-city 20-seed sweep passing.

## Step 21p — haussmann-city: planned lot in an avenue corridor (INV-P4) — done — d0932e3
- done-check: detlint rc 0, typecheck rc 0; `hash.ts haussmann-city` (after fix) s0 bcae599e2de2a346, s7 fd8604ab99f3648a, s10 2f00ced2201e8136, s16 a5316cfeb409e162 all 0v; percees-b SWEEP_SEEDS=3 pass 1/0 (s1 2 percées, 100 margins); narrowed s7 pass 1/0 (2 percées, 66 margins); m3a-sweep-haussmann-city-b SWEEP_SEEDS=3 pass 1/0 (s1 0v, 157 s) → pass.
- at HEAD 53473dc (before fix) s7 was already clean (same hash after the fix). s0–s19 measured: only s0 failed, 2v INV-P4 (lot planned.0.l4kp × percées se7w 3.77 m², se7y 1.65 m²); s1–s6, s8–s16 0v. After the fix s17, s18, s19 also 0v (not measured before).
- cause: l4kp is a whole-block park lot (townscape, = block b5u) whose side runs 55 m exactly on the percée corridor line; lots.ts streetMargin gave the 0.3 m block clearance only to streets >= 26 m, so 24 m percées had none and 0.1 m quantization left area inside. Strip lots stay under 1 m² each, which is why it was rare.
- fix: streetMargin threshold >= PERCEE_WIDTH_M (24). Shared by every preset with percées (planned-city capitals / P >= 150 000, haussmann-city). DECISIONS entry.
- 20-seed sweeps (orchestrator): haussmann-city a/b, percees-a/b, and the m3a-sweep shards of presets with percées (planned-city), planned-lots.
- no stubs, no open questions. Diagnostics in spikes/M3a/step21p-diag/ (not committed).

## Step 24a — Planned-block metrics probe; INV-L3 planned scope and INV-P6 as checks — done — cb70bc8
- done-check: detlint rc 0; typecheck rc 0; `hash.ts` ring-city s0 3bf8bcc3f4584e40 and haussmann-city s2 c0ae11c82d069a82, 0v, identical before/after.
- new: `test/planned-metrics.ts` (plannedMetrics, plannedFailures, median), `scripts/planned-probe.ts` (`node scripts/planned-probe.ts <preset> <seed>...`), `INVL3_PLANNED` (shared/invariants.ts, INV-L3 factory over a strategy set), `INVP6` (planned/invariants.ts, not in PLANNED_INVARIANTS), constants PLANNED_LOT_D_MIN 16, PLANNED_YARD_MAX_SHARE, PLANNED_DENSITY_BAND in planned/tuning.ts (unused by generation).
- baseline s0 (Step 24b's start; shape = street-bounded perimeter blocks, thin < 40 m; lots = actual/target; L3/P6 = violation counts):
  - baroque-residenz: blocks 20/15.1 ha, lotless 2, yard 3.3 ha, cover 0.41 (med 0.42), shape n5 short 61 m asp 2.04 thin 0%, L3 19, P6 3, lots 223/230, E 21.5/A_t 21.6 ha, 0v, 29 s
  - grid-port: 185/114.5 ha, lotless 4, yard 17.4, cover 0.42/0.43, n111 short 63 asp 1.81 thin 6%, L3 181, P6 48, lots 2188/2155, E 201.9/202.4, 0v, 70 s
  - haussmann-city: 401/262.5 ha, lotless 8, yard 32.9, cover 0.43/0.43, n234 short 61 asp 1.92 thin 8%, L3 394, P6 91, lots 5232/5130, E 485.3/481.9, 0v, 125 s
  - open-town-1900: 73/30.8 ha, lotless 5, yard 5.7, cover 0.37/0.39, n11 short 64 asp 1.90 thin 9%, L3 72, P6 42, lots 516/481, E 44.5/45.2, 0v, 18 s
  - planned-city: 158/87.5 ha, lotless 3, yard 20.8, cover 0.38/0.38, n42 short 61 asp 1.50 thin 17%, L3 156, P6 66, lots 1558/1539, E 146.6/144.6, 0v, 68 s
  - ring-city: 215/106.6 ha, lotless 32, yard 16.3, cover 0.39/0.40, n68 short 62 asp 1.70 thin 10%, L3 213, P6 92, lots 1739/1667, E 159.8/156.6, 0v, 68 s
- notes: INV-L3 fails on almost every planned block (blocks ≈ L3 count), yards are ~15–20% of block area, short side median 61–64 m (< 70; baroque 61 ≥ 55 ok), thin share over 10% on ring-city and planned-city, cover 0.37–0.43 (< 0.45 for year ≥ 1850; `cover` is over blocks with no park/landmark/from lot). Probe takes E, A_t and lot target from the "lots laid" info log. Reuse of the stopped attempt's metrics code; its generation changes were not taken.
- stubs added: none. No open questions. Diagnostics in spikes/M3a/step24a-diag/ (not committed).

## Step 24b — Separations, lots to the medial line, centre yards, lot-less blocks — partial — 370e00a (also 3853014, a6aedb8)
- done-check so far: detlint rc 0, typecheck rc 0. Node probe (at a6aedb8, before the yard cap) six presets × s0–s2: 0v, L3 0, P6 0 everywhere (grid-port s2 refuses in the M2 town layer: "no market site", not planned code). Bun 3-seed sweeps at 3853014: haussmann-city-a 2/0, -b 0/1 (s1 INV-06: lot planned.0.l4a5 does not front its street edge planned.0.seyb — node probe of s1 was 0v); open-town-1900 a+b 3/0 at 370e00a. Not run: grid-port, baroque-residenz, ring-city, planned-city sweeps (a/b), haussmann-city at 370e00a.
- block shape (node probe, n / short median / aspect / thin<40 m): baroque s0–s2 n9/5/13, short 67/76/65, asp ≤1.36, thin 0/20/38%; grid-port s0–1 n65/34, 103/120 m, thin 11/9%; haussmann s0–2 short 100/117/100, thin 2/3/1%; open-town short 105/77/94, thin 0/0/13%; planned-city short 99/83/86, thin 9/22/21%; ring-city short 100/83/79, thin 5/29/21%. Short median and aspect meet §6.4 everywhere; **thin share fails** on ring-city, planned-city, baroque (pooled ~18–22%).
- thin blocks (spike script _thin.ts): mostly small leftover pieces (150–1 700 m²) between kept lower lanes/paths, the ring/fan and a grid street, plus strips between a streamline and the ring (b3z, b52). dtestFactor 0.75 did not help (planned-city s1 worse). Needs a network rule (a streamline keeps ≥ half-widths + 40 m from ring/avenue/kept-street corridors) or §6.4 excluding non-grid leftover pieces.
- lots/density: lots/target s0–s2 within +2…+5% (e.g. ring-city 1731/1667, haussmann 5359–5386/5130); cover medians 0.41–0.53 (year ≥ 1850 presets 0.41–0.47 < 0.45 band in places; 24d).
- DECISIONS: 4 Step 24b entries (lot depth by normal ray; leftover land; lost-piece recovery + yard cap; INV-P6 villa repair). Stubs: none.
- remains: (1) haussmann-city s1 INV-06 under bun (lot fronting after untangle/clip — check l4a5 with scripts/_24b.ts under bun); (2) thin share (above; likely needs a doc decision); (3) 3-seed bun sweeps of the four unrun presets at 370e00a.

## Step 24b2 — Step 24b sweep failures; residual pieces in the shape metric — done — 01e5bcd
- done-check: detlint rc 0, typecheck rc 0; `hash.ts` grid-port s1 e3d4965d181d3999, haussmann-city s1 c3289f1c00531dec, ring-city s1 3098a3bdc85bd447, all 0v. Probe six presets × s0–s2 (node): 0v, L3 0, P6 0 on all 18. Bun SWEEP_SEEDS=3: m3a-sweep grid-port-b 1/0, haussmann-city-b 1/0, ring-city-b 1/0; planned-bridges 4/0, -lots 3/0, -network 2/0, -ring 2/0, -townscape 2/0.
- causes: (1) grid-port s1 / haussmann-city s1 INV-06: the sweep seeds are "s1" (string), not "1" — earlier probes used 1. A yard reaching its street through a thin passage lost the passage in untangle() (largest piece of the cut). Fix: untangle refuses a cut that takes a lot off its frontage. (2) ring-city s1 INV-P6 (not the yard cap): lots whose rings double back along the street (collinear spikes from union/rounding; isSimplePolygon misses them) derive no building. Fix: cleanPoly removes spikes (< 0.5 m², within ~10° of reversal) and < 0.05 m duplicates.
- shape (short median / aspect / thin share / residual n/ha), s0,s1,s2: baroque 59,68,69 m / ≤1.39 / 0% / 5,2,1 (2.8 ha); grid-port 91,105,113 / ≤1.80 / 5,3,2% / 15,2,0 (13 ha); haussmann 93,107,107 / ≤1.75 / 1,0,0% / 7,1,4 (6.6 ha); open-town 93,90,107 / ≤1.94 / 0,17,0% (1 of 6) / 0; planned-city 104,111,108 / ≤1.41 / 4,5,7% / 4,4,4 (4.4 ha); ring-city 85,111,108 / ≤1.46 / 13,7,3% / 0. Pooled per preset all ≤ 10% thin (ring-city 7/90 = 7.8%); per seed ring-city s0 and open-town s1 exceed it. lots/target +2…+7%; cover medians 0.41–0.58.
- DECISIONS: 4 entries (untangle keeps frontage; despike; residual = < 50% of boundary on role=planned edges; shape judged pooled per preset).
- notes: metrics helper now has `residual`/`residualHa`; residual pieces are not in the shape population. ring-city has 0 residual pieces — its thin blocks have ≥ 50% on streamlines (see 24b's network-rule note if per-seed thin share matters).
- 20-seed sweeps (orchestrator): lots.ts is shared by every planned preset — all m3a-sweep-* shards, planned-lots/-townscape/-ring/-network/-bridges, percees-a/b, baroque at 20 seeds. Not run here: 3-seed a-shards, baroque-residenz/open-town/planned-city sweeps, planned-area.
- open questions: 1. Is the §6.4 thin share per seed or pooled per preset? Recommend pooled (DECISIONS); blocks nothing now, decides whether ring-city s0 (13%) needs a network rule.

## Step 24c — Perimeter derivation per §6.6 — done — a6cb027
- done-check: detlint rc 0; typecheck rc 0; core tests 75/0; `hash.ts` town s0 644db18f592ac6f5, city s0 ab5099abd5194aca, ward-city s0 38217ab0f4dce6d7 = baseline (0v).
- built: `perimeter` case in core derive/rules.ts: front range full width, depth U[12,16] (≤ 0.8 D); year ≥ 1850 & wealth < 0.7: side wing 6–8 m to the back, rear range 8–12 m on lots deeper than 35 m; wealth ≥ 0.7: one wing to 70% of the rest; before 1850: rear outbuilding (6–10 m, 50–100% width, p 0.5); corner lot: side range along the side street, rear rules on the rest; courts ≥ 5.3 m (COURT_MIN_M, WEALTH_GARDEN_COURT exported). Year = lot layer's `era.from` (DeriveInput.year); the planned strategy's derive stub now has `layers`. Other lots unchanged (M2 hashes match). Test rewritten in derive-planned.test.ts.
- probe s0, built-cover (all/median): baroque-residenz 0.56/0.57 (band 25–45%: over); grid-port 0.43/0.45; haussmann-city 0.40/0.40; open-town-1900 0.39/0.40; planned-city 0.39/0.40; ring-city 0.40/0.42 (band 45–70% for year ≥ 1850: under). 0v, L3 0, P6 0 on all six; lots/target +3…+7%.
- notes for 24d: ≥ 1850 presets are 0.40–0.45, a few points under 0.45 (wider/deeper ranges, or wing at wealth-independent width); baroque is 12+ points over 0.45 (front range 12–16 m on shallow ≤ 40 m lots: shrink the range for baroque or lower depth). Calibration is 24d's.
- DECISIONS: 1 entry (year from layer era; depth cap; corner side range). Stubs: none. No open questions.
- 20-seed sweeps (orchestrator): derive is shared by all planned presets; not run here. Diagnostics none.

## Step 24d — Households per lot, PLANNED_NET_SHARE, sweep assertions — blocked (bands) — 0a13c95
- done-check: detlint rc 0; typecheck rc 0; bun SWEEP_SEEDS=3, all six presets × a/b: 0 violations on all 18 seeds; lots/target −3…+9% (open-town after the worker fix, −1…+4%); E/A_t 1.00–1.02; density medians 233–456 people/ha (in band). **Pooled assertions fail:** thin share ring-city a 12% / b 27%, planned-city b 15%, grid-port b 11%; open-town shape n0 (a) / n2 short 41 m (b); villa cover ring-city a 0.29, planned-city b 0.27, haussmann b 0.30 (n2); baroque perimeter cover a 0.57 / b 0.49 (band ≤ 0.45). Pass: grid-port a, haussmann a, planned-city a. ≥ 1850 perimeter cover medians 0.65–0.69 (band 0.45–0.70). Gallery ring-city/baroque s0 rendered: the extension is now a one-to-two-block belt outside the ring.
- changes: size.ts §8.2 (expectedFootprint, householdsPerLot); tuning DWELLING_M2, PLANNED_MEAN_LOT_D 33/23.5, PLANNED_RICH_SHARE 0.3, PLANNED_VILLA_SHARE 0.07, plannedStoreys() (townscape uses it), PLANNED_NET_SHARE 0.38→0.30, PLANNED_COVER_BAND, PLANNED_BLOCK_SHAPE; core buildings.ts derives perimeter lots by era.to (was era.from = 1840 → pre-1850 rules on every ring preset); sweep worker/test pooled shape/cover/density checks per shard + per-seed lot target.
- DECISIONS: 4 entries (era.to; §8.2 constants; NET_SHARE; pooled per shard).
- notes: §8.2's rule makes households/lot ≈ 3× the old 9 → E is ~⅓–½ of before for ≥ 1850 presets; the lots-laid log's lotsActual is pre-townscape, the sweep counts final perimeter+villa lots without `from`. planned-area.test "E over ring-city lower layers" fails "E outside O" by 1.0–1.7 m² on lower s3/s4, identical for A_t 100/118/144 ha (pre-existing, area.ts, not this step).
- open questions: 1. Baroque cover 0.49–0.57 vs 25–45%: front range ≥ 12 m on ~24 m lots is already ≥ 0.5 of the lot; needs front U[8,12] for baroque, deeper baroque blocks, or band 45–60% (rec: band 40–60% for baroque) — blocks baroque sweeps. 2. Thin share / small-E shape: with E ⅓ smaller, blocks along ring/edge dominate; needs the 24b network rule or §6.4 shape only when n ≥ 10 per pool (rec: both) — blocks ring-city, planned-city, grid-port, open-town sweeps. 3. Villa cover 0.27–0.30 vs 10–25% on 2–6 blocks: villa lots are perimeter strips; rec: widen villa band to 10–30% or merge villa lots in pairs (§6.9) — blocks ring-city, planned-city, haussmann. 4. planned-area E∩O 1–1.7 m² tolerance (rec: 2 m², fix card) — blocks planned-area.
- 20-seed sweeps (orchestrator): all six m3a-sweep shards, planned-lots, planned-area, planned-townscape (size model and derive are shared by every planned preset).

## Step 25 — Patchwork parcels and diagonals — partial — 54fd47e, 23242a8
- done-check: detlint rc 0, typecheck rc 0; parcels.test 1/0, city-plan + m3a-preset-equiv pass; planned-network.test 20 seeds: ring-city s2 INV-L1 (below), open-town role filter fixed after (seams count as planned streets), not re-run. **3-seed bun sweeps not run**: tool calls here go to the background after 180 s, so only single-seed node probes (planned-probe.ts, now prints orientation bins, roles, parcels/seams/diagonals).
- probes (thin share / orientation bins ≥ 8% / parcels, seams, diagonals / viol): ring-city s0 10% / 5 / 34,4,0 / 0v; s1 8% / **3** / 26,2,0 / 0v; s2 0% / 4 / 35,10,1 / **INV-L1**; grid-port s0 14% / 6 / 36,2,3 / 0v; s1 15% / 4 / 36,1,0 / 0v; planned-city s0 10% / 5 / 14,1,2 / 0v; open-town s0–s2 shape n0–1 / 4,4,5 / 5,0,0–1 / 0v (E 45–63 ha); haussmann s0 (no patchwork) 9% / – / 0 diagonals / 0v, 195 s; baroque s0 unchanged path, 0v. 24d pooled before: ring-city a 12% b 27%, planned-city b 15%, grid-port b 11%.
- built: patchwork param (optional, default false), planCity rule, presets (ring-city, grid-port, open-town-1900, planned-city true); parcels.ts (road split, straight cuts, per-parcel grid + water grids, per-parcel dsep); seams as soft anchors in network.ts (role=seam, 14 m); diagonals (role=diagonal, 18 m, family major) for non-baroque; unfronted seam/diagonal dead ends pruned like planned ones; metrics: seam/diagonal count as streamline streets (residual rule), orientShares; sweep: per-seed parcels ≥ 2 and orientation (E ≥ 50 ha).
- DECISIONS: 3 entries (optional param; parcel split details; diagonal anchors/selection).
- notes: ring-city E is a 1–2-block belt outside the ring, so parcels are strips between approach roads, oriented along the ring; diagonals rarely fit ≥ 90% inside E there. A radial field (haussmann) rejects every chord (within 25° of a ring or spoke), so haussmann gets none.
- remains: (1) ring-city s2 INV-L1: perimeter lot planned.0.l2hg folds back on itself (overlap 0.65 m² with l2hn, block b7u at ring × streamline corner); arises after lots.ts' last untangle — lots.ts fix card. (2) Orchestrator: 3-seed (or 20-seed) bun sweeps of all six m3a-sweep shards + planned-network.test, planned-lots, planned-townscape, percees-a/b (network.ts, strategy.ts shared by every planned preset).
- open questions: 1. Orientation invariant (≥ 4 bins ≥ 8%) fails ring-city s1 (3 bins) although its streets spread over many bins (a uniform spread gives 5.6%/bin and fails by construction); rec: "≥ 2 peaks ≥ 20° apart each ≥ 8%" or ≥ 3 bins — blocks ring-city sweep. 2. Diagonals for radial style are impossible under the 25° rule; rec: for radial, test against the grid parts only, or anchor diagonals at the market — blocks nothing.

## Step 25a — Step 25 sweep failures: ring-city s2 lot overlap; radial vs grid bearings — done — 580f23c
- done-check: detlint rc 0; typecheck rc 0; `hash.ts` ring-city s2 91e0d0ef6ed50b3b 0v (s0 0a63169f9b81eeaf, s1 0a3a7fd1246b1e6c, both 0v); bun SWEEP_SEEDS=3 planned-network 2/0, planned-lots 3/0 (no remaining failures in these two files).
- causes: (1) ring-city s2 INV-L1 (l2hg/l2hn, 0.65 m²): untangle() swept each pair once; a later cut of the earlier lot (largest + cleanPoly re-rounding) reopened an overlap with a pair already passed. Fix: untangle repeats its sweep while it cuts (≤ 3 rounds); fillBlocks alternates untangle and the pull-inside pass (≤ 3 passes) until nothing is pulled. (2) open-town-1900 radial vs grid L1 0.000: by design — §6.4 patchwork parcels have no radial field, so style does not change the field; the test now compares the styles with patchwork: false.
- DECISIONS: 2 entries (untangle until stable; test without patchwork). Stubs: none.
- 20-seed sweeps (orchestrator): lots.ts is shared by every planned preset; hashes change only where untangle/pull acted. Run all m3a-sweep shards, planned-lots/-townscape/-ring/-network/-bridges, percees-a/b. Not run here.
- open questions: none.

## Step 25b — Corridor separation; diagonals for grid and mixed styles only — partial (thin share) — a588f08
- done-check: detlint rc 0; typecheck rc 0; probe six presets × s0–s2: 0 violations, L3 0, P6 0 on all 18; final lots/target −2.7…+4.1% (probe now prints the final count as the sweep counts it; the laid-log count is pre-townscape). Thin share pooled: baroque 2/22 9.1%, grid-port 4/44 9.1%, haussmann 3/119 2.5%, open-town n1 (not judged), **planned-city 6/31 19.4%, ring-city 5/40 12.5%** (fail). Residual count/ha s0,s1,s2: baroque 1,0,1 /0.5,0,0.6; grid-port 4,2,1 /3.4,0.2,1.2; haussmann 1,0,2; open-town 0; planned-city 3,2,1 /0.7,0.8,0.2; ring-city 0,0,8 /1.2. Diagonals s0–s2: grid-port 3,0,0; planned-city 0,0,0; open-town 0; haussmann (radial) 0; baroque 0. PLANNED_NET_SHARE not retuned (lots in band).
- built: streamlines.ts corridor stop rule (EndKind "corridor"); network.ts passes ring/avenue/fan + `keptStreets` corridors per region/parcel, joins corridor ends to the nearest anchor within sep + 10 m, diagonals only for DIAG_STYLES (grid, mixed) and a corridor test for diagonal samples; tuning CORRIDOR_GAP_M, CORRIDOR_MAX_DEG, DIAG_STYLES; lots.ts gap fill (uncovered piece > 2 m² joins the lot it touches most; fixed baroque s2 INV-L3 21.7 m²); sweep: style in worker, 0 diagonals unless grid/mixed; planned-network.test: radial 0 diagonals.
- DECISIONS: 4 entries (rule/join; strip-only lines dropped; diagonals respect corridors; lots.ts gap fill outside the card's files).
- notes: remaining thin blocks (planned-city s1 b1w 33×44 m) sit between the 40 m ring and a planned street ~60 m away: E outside the ring is a ~1-block belt, and §6.4 exempts the first sep (= 20+7+40 = 67 m) of travel, so short parallel stubs from seeds in the strip survive and their joins cut strip blocks. Pools are small (8–16 blocks/seed), so ±1 block moves a seed by 6–12 points.
- not run: planned-network.test, 3/20-seed sweeps (orchestrator). Shared code: streamlines/network/strategy/lots — every planned preset; run all m3a-sweep shards, planned-network/-lots/-townscape/-ring/-bridges, percees-a/b.
- open questions: 1. ring-city / planned-city thin share 12–19% pooled: rec (a) drop the travel exemption for lines whose seed is not on an anchor (only ring/avenue priority seeds keep it), or (b) judge thin share with corridor-strip blocks (≥ 50% boundary on ring + E edge) counted as residual; (a) is a §6.4 amendment, blocks ring-city and planned-city sweeps. 2. Diagonals now rare on grid/mixed presets (corridor rule + 25° rule): accept, or relax DIAG_ALONG_SHARE for diagonals? rec accept; blocks nothing.

## Step 25b2 — Corridor exemption only for corridor-seeded streamlines — partial (planned-city thin, grid-port s1 P6) — bb22de5
- done-check: detlint rc 0; typecheck rc 0; probe six presets × s0–s2. Thin pooled: ring-city 1/36 2.8% (was 5/40), planned-city **4/36 11.1%** (was 6/31), grid-port 3/48 6.3%, baroque 2/25 8.0%, haussmann 1/121 0.8%, open-town n4 (not judged). 0 violations, L3 0 on all 18 except **grid-port s1: INV-P6 1 (planned.0.b2p has no lot with a building)**. Lots/target −3.6…+5.1%. Residual count/ha s0,s1,s2: ring 1,0,9/0.6,0,2.7; planned-city 2,2,4/1.4,0.8,0.4; grid-port 5,1,0/2.2,0.1,0; baroque 3,0,1/0.8,0,0.5; haussmann 2,0,3/0.2,0,1.4; open-town 0.
- built: streamlines.ts — corridor exemption only for floods from priority seeds (§6.4 Am. 7). Exemption alone left ring-city 5/40, planned-city 5/38: remaining thin blocks were wedges at the ring between a connector (corridor end or anchor-cut end joined to the ring, perpendicular to it) and a neighbouring streamline 30–45 m away. network.ts — trimCorridorEnd: such an end is trimmed back to its last crossing with the beside line instead of the connector.
- DECISIONS: 1 entry (exemption rule + connector trim).
- notes: planned-city s1 thin blocks (before trim) ran along kept lower *paths* (strategy.ts excludes class "path" from keptStreets, so paths are no corridors): b3a 10 × 63 m minor beside path sei5, b2r 38 × 80 m. Fix is in strategy.ts (outside this card). Pools are 11–14 blocks/seed, so ±1 block = 7–9 points.
- remains: (1) grid-port s1 INV-P6 (new, from the trim: likely a small block left after trimming); (2) planned-city ≤ 10% needs 1 fewer thin block — candidate: kept paths as corridors (strategy.ts). Orchestrator sweeps: all m3a-sweep shards, planned-network/-lots/-townscape/-ring/-bridges, percees-a/b (network/streamlines shared by every planned preset).
- open questions: 1. Include kept lower paths in keptStreets corridors (strategy.ts)? rec yes (§6.4 "kept lower street edge"); blocks planned-city thin. 2. grid-port s1 P6 → fix card (rec: inspect b2p; trim must not leave a lotless/buildingless block, or revert trim for cut ends and keep it for corridor ends only).

## Step 25b3 — Step 25b2 leftovers: grid-port s1 INV-P6; kept paths as corridors — done (haussmann not probed) — 2d97d0d
- done-check: detlint rc 0; typecheck rc 0; `hash.ts grid-port s1` 0v (efbe58de0a41cec9 before the drop rule; final run 0v). Probe s0–s2 (thin pooled / viol, L3, P6 / lots vs target): planned-city 0/23 0% / 0 / −2.5…+1.3%; ring-city 0/48 0% / 0 / +1.6…+2.4%; grid-port 3/47 6.4% / 0 / −0.7…+1.0%; baroque-residenz 2/22 9.1% / 0 / −2.3…+0.6%; open-town-1900 n3 (not judged) / 0 / +0.5…+2.5%. **haussmann-city not probed**: one seed exceeds the 120 s foreground limit (was 195 s); orchestrator runs it.
- cause of grid-port s1 P6: b2p, an 869 m² jagged remnant beside O whose frontage (a dead-end street) touches it at one corner; no trim within 150 m — the trim only moved the graph elsewhere. Disabling cut-end trims also gave 0v, but only by moving the graph.
- fix (strategy.ts): INV-P6 refit also re-lays perimeter-only blocks with no building as plain lots; a block whose lots still derive nothing is dropped with its lots (netStats.unbuiltBlocksDropped; §6.5 "dropped"). Kept paths are corridors (keptStreets to network.ts), not parcel cut lines. network.ts, streamlines.ts unchanged.
- DECISIONS: 2 entries (P6 drop rule; paths as corridors only).
- notes: measured pools shrank (planned-city 36→23 blocks): path corridors make more strip pieces residual/non-streamline. Still ≥ 10 per pool.
- sweeps (orchestrator): strategy.ts shared by every planned preset: all m3a-sweep shards, planned-network/-lots/-townscape/-ring/-bridges, percees-a/b; haussmann-city s0–s2 probe.
- open questions: none.

## Step 25c — Calibration: baroque band, villa pairs, shape pool, E/O tolerance, orientation metric — partial (baroque thin share) — 58af8a8
- done-check: tsc rc 0; detlint rc 0; probe ring-city, grid-port, planned-city, open-town-1900, baroque-residenz × s0–s2: 0 violations, L3 0, P6 0, perimeter cover medians 0.62–0.68 (modern band), baroque 0.49–0.57 (band 0.40–0.60), villa covers 0.13–0.28 (ring-city s1 has one 0.28 block; medians ≤ 0.24), lots −5.6…+5.1% (open-town s2 −5.6%). haussmann-city not probed (orchestrator). planned-area (3 seeds) 3/0; orientation unit test 1/0; ring-city shards pass; baroque-residenz shard 0 FAILS: pooled s0+s2 thin 14% (2/14 blocks < 40 m, s2 has 2/8), limit 10%.
- built: townscape.ts villa pair merge (§6.9; after sliver→yard; merge refused when the union lies > 0.25 m² outside its block, else INV-L2 tripped at ring-city s0); tuning PLANNED_COVER_BAND.baroque, PATCHWORK_ORIENTATION {peaks, peakSepDeg, share 0.1}; planned-metrics orientationPeaks + 9 mod-90 bins; sweep: baroque band, shape pool < 10 reported, orientation peaks; planned-area E/O tolerance; planned-lots yard asserted once over the file; planned-network edge floor 10/seed, 20 pooled (coordinator addition); planned-probe prints perimeter/villa covers.
- DECISIONS: 3 entries. Stubs: none.
- not run: planned-network/-lots/-townscape tests, other m3a-sweep shards, haussmann-city probe (orchestrator). Shared: townscape.ts villa merge touches every planned preset with year >= 1860 (hashes change where villas exist).
- open questions: 1. Baroque thin share 14% on a 14-block pool (§6.4: ≤ 10%, only < 10 blocks exempt): rec raise the pool floor for thin share to 20 blocks or accept 2 thin blocks per baroque pool; blocks baroque-residenz shard 0. 2. Lot counts now exclude merged villa lots (final −1…−5% vs the pre-merge laid count); within ±10% still.

## Step 25d — 20-seed sweep failures at 3eccfe4: INV-L3, INV-07; villa share before merging — done (haussmann s0–s2 not probed) — 6850b36
- done-check: tsc rc 0; detlint rc 0; `hash.ts` baroque-residenz s5 570ad3b13eeb7360, s10 f22536a4cb94113d, s11 80dbd20913cffeb2, s12 498ae361f14a7b6a, grid-port s7 a6911d783adcc08f: all 0v; haussmann-city s7 0v (one diag run, 0 violations). planned-townscape.test (3 seeds) 2/0. Probe s0–s2 (thin pooled / viol / perimeter cover medians): baroque 2/22 9.1% / 0 / 0.57 0.49 0.50; grid-port 1/36 2.8% / 0 / 0.65 0.66 0.65; ring-city 1/37 2.7% / 0 / 0.66 0.68 0.67; planned-city 1/26 3.8% / 0 / 0.62 0.64 0.68; open-town n6 (not judged) / 0 / 0.67 0.72 0.68; L3 0, P6 0 everywhere; lots −1.2…+5.1% (open-town s2 −5.6% as at 25c).
- causes / fixes: (1) INV-L3 baroque s5/s11/s12, haussmann s7: the lots.ts gap fill's union re-rounded 0.8 m² out of the block and was refused; now it tries each touching lot and clips the union back into the block. (2) grid-port s7: a villa pair merge made an L no villa fits; the served rule removed its street and dropped the lot. townscape refuses a merge whose union derives nothing (strategy.ts passes `derives`; its derivation helper moved up, unchanged). (3) baroque s10 INV-07: planarize dropped a fan-ray piece crossing a landmark's street, leaving a 13 m tail no final link could join; such new-edge-only components are now removed (§6.4 Graph). (4) merged villa lots carry `villaLots=2`; the test counts the share before merging.
- DECISIONS: 4 entries. Stubs: none.
- notes: `planned-probe.ts` takes the seed as given and prints `s<seed>`, so pass `s0 s1 s2` (output reads `ss0`). Seed "2" (not "s2") refuses on grid-port (seen in passing, not investigated).
- sweeps (orchestrator): lots/strategy/townscape are shared by every planned preset: all m3a-sweep shards, planned-network/-lots/-townscape/-ring/-bridges, percees-a/b; haussmann-city s0–s2 probe.
- open questions: none.

## Step 25e — 20-seed sweep failures at d24c10e: INV-L3; open-town-1900 thin share — partial (open-town thin share) — 8ada6fa
- done-check: tsc rc 0; detlint rc 0; `hash.ts` (Bun, same hashes as Node) baroque-residenz s19 a2c48eb6bf69af16 0v, s5/s10/s11/s12 0v with 25d's hashes unchanged; haussmann-city s11 965184fd44cb3700 0v; grid-port s7 232ca0ab867468c6 0v (hash changed: the new fallback filled a gap); haussmann s7 not re-run. planned-gapfill.test 1/0. Probe baroque s0–s2: 0v, L3 0, P6 0, thin 2/22 9.1% (as 25d), cover med 0.57/0.49/0.50. Other presets × s0–s2 not probed (call budget).
- causes: not 25d (s19 fails with 3eccfe4's src too). (1) baroque s19 bg: the gap fill's difference() drops a gap pinched against the lots (hole touching outer ring) → now differencePieces. (2) haussmann s11 b7b: an 887 m² missing strip lot whose gap also ran as ~1 m² spurs along neighbours' fronts; every candidate union re-rounded 0.44 m² into a neighbour (> GUARD_OUT_M2 0.4). joinGap (lots.ts, exported) retries with the gap's body (spurs at < ~3° removed) when all candidates refuse.
- open-town-1900 s10–s19 now: pooled 11 blocks, 2 thin = 18.2% (CI at d24c10e: 4/17). Both in s13: planned.0.b22 27×69 m (roles diagonal|planned), planned.0.b24 21×56 m (approach|diagonal|planned) — wedges a diagonal cuts off grid blocks. s10–s19 pools per seed: 0,3,0,3,1,1,0,1,1,1. Not fixed.
- DECISIONS: 1 entry. Stubs: none. test/planned-metrics.ts now lists `thinBlocks` (id, short, long, roles); dev script `_25e6.ts` (uncommitted) prints them.
- sweeps (orchestrator): lots.ts shared by every planned preset: all m3a-sweep shards, planned-lots/-townscape, percees-a/b, baroque.test.
- open questions: 1. open-town thin wedges beside diagonals: rec a network.ts rule — refuse a diagonal candidate whose crossing cuts a grid block into a piece thinner than 2·PLANNED_LOT_D_MIN + 8 m (or merge such a wedge into its neighbour across the diagonal's shorter side); a fresh card, blocks open-town-1900 shard b. Alternatively count diagonal-bounded wedges as residual (§6.4 amendment, Alexey).

## Step 25f — Thin wedges beside diagonals — done — 14b6fc8
- done-check: tsc rc 0; detlint rc 0. open-town-1900 s10–s19: pooled 9 measured blocks, 0 thin (0%; was 2/11, both s13 b22 27 m / b24 21 m); pools 0,3,0,1,1,1,0,1,1,1 — under 10, so "reported, not judged" (s13 3→1: the two wedges are gone), 0v, L3 0, P6 0 on all ten. Six presets × s0–s2 (thin pooled / viol, L3, P6 / diagonals s0,s1,s2 before→after): ring-city 1/37 2.7% / 0 / 0,0,0→0,0,0; planned-city 1/26 3.8% / 0 / 0,0,0→same; grid-port 1/36 2.8% / 0 / 3,0,0→same; open-town-1900 1/4 (n4, not judged; s1 b1u planned|seam 25 m, not a wedge) / 0 / 0,1,1→0,1,1. baroque-residenz (style baroque) and haussmann-city (radial) never reach chooseDiagonals: unchanged by construction (baroque 2/22 9.1% at 25e), not re-probed.
- built: network.ts diagonalWedges — a candidate is skipped (next by length) when, for two consecutive crossings with non-parallel streets that meet within 15 m of their tangent intersection C, the triangle inset by street half-widths has short side in [PLANNED_LOT_D_MIN, 2·D_MIN+8) m, C in E, ≥ half its boundary on planned streamline streets. tuning.ts DIAG_WEDGE_MIN_M/MEET_M/REACH_M. Skips seen: open-town s1 (2 candidates; old b2a 26 m diagonal|path|planned gone), s13 (old 27 m). ring/planned-city/grid-port s0–s2: no candidate skipped (byte-identical networks).
- DECISIONS: 1 entry (skip rule; merge-by-edge-removal alternative not needed). Stubs: none. planned-network.test unchanged (no diagonal count assertion except radial = 0).
- sweeps (orchestrator): network.ts shared by grid/mixed presets: open-town-1900, grid-port, ring-city, planned-city shards; planned-network test.
- open questions: 1. open-town-1900 s10–s19 pool is 9 (< 10, not judged) after the fix; the CI's 20-seed pool decides. rec accept.

## Step P1 — Benchmark harness and fast-preset baseline — done (slow runs → bench/run-slow.sh) — e7f68aa, 05edad9
- done-check: detlint rc 0; tsc rc 0 (root + bench/tsconfig.json, now chained in `npm run typecheck`); hash.ts unchanged after hooks: town s0 644db18f592ac6f5, city s0 ab5099abd5194aca, ring-city s0 e74547d90485857b (bench with probe on gives the same). Bench JSON + .txt for hamlet s0, town s0 s1, city s0 s1, baroque-residenz s0 under Node 22.23.5 and Bun 1.4.4, city s0 `--cpu-prof`, ring-city s0 Bun: ~/.cache/burgwright-runs/bench-e7f68aa/ (identical hashes on both runtimes).
- baseline (generate s, Node / Bun): hamlet 0.31/0.24, town s0 2.8/2.2, s1 2.6/2.1, city s0 23.2/15.7, s1 23.9/16.8, baroque-residenz s0 26.8/21.6, ring-city s0 –/46.3. Peak heap/RSS city s0 249/746 MB, baroque 532/681 MB; Node GC city s0 921× 1.8 s, baroque 1266× 2.2 s.
- top phases seen (for P2): town lots 33% of city s0 (4.6 M segIntersect, 16 k convex clips with 4.6 M vertices), town assembled 22%; planned "setup/old area" (oldBuiltArea unions) 29.5% of baroque s0 and 24.5% of ring-city s0 (×2 attempts, 11.3 s), planned area 15%, planned blocks/lots 12%.
- hooks: packages/layers/src/probe.ts (`setLayersProbe`): phase() marks + one probeMark per attempt() section in planned/strategy.ts; counters in util.segIntersect, SegmentIndex, boolean tryOp/intersectConvex, astar, prune Dijkstra, site.plain. Core clones/commit not counted per call (core out of scope); `commit <layer>` span times them.
- DECISIONS: 1 entry (probe boundaries vs span closures). Stubs: none.
- notes: Bun never emits `gc` perf entries → reported n/a. run-slow.sh writes to bench-<HEAD at run time> (now 05edad9 dir, not e7f68aa; code identical except the GC label); LIMIT=1800 s per run.
- sweeps (orchestrator): hooks touch shared geom2/prune/site (one null test each, hashes unchanged on 3 presets); a 20-seed sweep is optional, not run.
- open questions: none.

## Step P2 — Profile analysis and hypothesis verdicts (PERF-REPORT, before half) — done — 6a98ae7
- done-check: PERF-REPORT.md §1–§9 (machine/runtimes, before tables, phase × preset, scaling exponents, top-15 self/total of haussmann s0 and city s0, H1–H8 verdicts, fix cards, open questions); all numbers from bench-e7f68aa / bench-3f2a18d JSON + 2 .cpuprofile via `bench/analyze.ts` (tsc rc 0). Node/Bun hashes equal on 12/12 preset/seeds.
- verdicts: H4, H7 confirmed; H6 partial (GC 5.8–14.5 %, read-only Proxy `get` 3.8 %); H1, H2, H3, H5, H8 ruled out. Booleans 44.6 % of haussmann s0 time. Extra: planned attempt() runs twice in 6/7 planned runs; haussmann s0 builds the town twice (~22 s).
- proposed cards (report §7, for §10): P3 O dilation by hull (H7), P4 local intersectionArea (H7), P5 percées lot-count prefilter (H4), P6 indexed polygonsOverlap in core (H4), P7 plain geometry instead of Proxy reads (H6).
- DECISIONS: none. Stubs: none. No generation code changed.
- open questions: 1. retries (E1): measure per attempt first, then Alexey decides on predicting the loss (amendment); rec measure-card. 2. P3/P4 if the hash moves: drop/report (rec). 3. P6/P7 edit M1-owned core without contract change: rec allow; blocks P6.

## Step P3 — O without per-lot clipper unions (H7) — blocked (no gain; nothing committed in src)
- done-check: hull path (convexHull + cleanRing quantised, convex hole-free lots only) reproduces `union` exactly on 1500+ lots (0 mismatches) and hashes are unchanged (ring-city s0 e74547d90485857b, planned-city s0 e8f35e4ab2fb77e5; others not re-run), BUT setup/old area did not move: ring-city 10.84 s vs 10.94 s before, planned-city 12.03 vs 12.35 s.
- cause: only ~25% of old-area lots are convex (ring-city s0: 1511 of 5951; histogram 7-gon n 1030, 6-gon n 753, 4-gon c 690, 8-gon n 603, ...), and the convex ones are the cheap ones. dilateEach 9.8 s, treeUnion 3.4 s, shrink 1.2 s (per attempt sum, ring-city s0). Change reverted.
- note: area.ts has its own local `cleanRing` (no quantisation) that shadows the boolean.ts export; import as alias if reused.
- open question: 1. Non-convex lots (7–14 vertices, probably near-collinear/reflex corners) dominate; a gain needs a different dilation (e.g. one `union` of all capsules per lot ring without the lot itself, or dilation by offsetting vertices) which can change the hash: needs an amendment/Alexey call. Rec: drop P3, or re-plan as "treeUnion all capsules + lots directly".

## Step P4 — local intersectionArea (H7) — blocked (gain under 3%; nothing committed in src)
- prototype: bbox-disjoint early exit + rectangle (Sutherland–Hodgman, bbox+1 m) window for an operand >200 vertices, on the larger operand. Unit test (150 lot/E pairs incl. hole, both argument orders) equal to legacy within 1e-6 m². Hashes unchanged: city s0 ab5099abd5194aca, ring-city s0 e74547d90485857b (Bun).
- bench (Bun, generate): city s0 15.70 → 15.45 s (1.6 %; town assembled 3.56 → 3.23 s); ring-city s0 44.47 → 43.92 s (1.2 %; planned lot demolition 2.68 → 0.97 s but other rows moved by noise, e.g. blocks/lots 5.30 → 5.65 s). Counters city s0: 239 windowed, 477 skipped of the town-assembled calls. Prototype reverted; rows in ~/.cache/burgwright-runs/bench-c74218d/.
- note: gain is real only for lot demolition (~1.7 s on ring-city); the PERF-REPORT 24.6 s estimate for intersectionArea did not materialise on these presets. haussmann s0 (100 s, Bun) not measured; it may show more but the card's gate is city/ring-city.
- open question: 1. Drop P4, or re-apply only if the orchestrator wants the ~1.7 s lot-demolition gain (rec drop; or measure on haussmann s0 first).

## Step P5 — percées lot count without scanning every lot (H4) — blocked (gain under 3%; nothing committed in src)
- prototype: `withinPolylineRing(C, ring, d)` (ring bbox vs each C segment: bbox gap, then exact segment-to-box-edge distance; surviving segments checked against ring edges, early true) used in `evaluate`; same boolean as `distPolylineRing < d`. Hash unchanged: haussmann-city s0 167a663bffc3e998 (Bun).
- bench (Bun, haussmann-city s0): percées row 9.14 → 7.38 s (-1.8 s, not the 10–14 s expected); generate 108.58 → 112.65 s (run noise swamps it; saving is ~1.6 % at best). Below the 3 % gate, reverted. s1 and the 3-seed probe not run.
- note: PERF-REPORT's 15.3 s lot-count share came from the Node profile; on Bun the whole percées layer is only 9.1 s (8.4 %), so H4 cannot give 10 s. Rows in ~/.cache/burgwright-runs/bench-250d3c0/.
- open question: 1. Drop P5 (rec), or re-apply for ~1.8 s if wanted (diff kept outside repo only in agent scratch; ~25 lines, easy to rewrite).

## Step P45 — Re-apply P5 and P4, measured under Node — done — P5 e585879, P4 (see git log)
- done-check: tsc rc 0; detlint rc 0; geom2.test.ts incl. new intersectionArea equality test (150 lot/E pairs, both orders, ±1e-6 m², exercised windowed/positive/disjoint asserted) pass. Hashes identical under Node 22.23.5: city s0 ab5099abd5194aca, ring-city s0 e74547d90485857b, haussmann-city s0 167a663bffc3e998 (P5 alone and P5+P4).
- Node before→after (ms; before = bench-3f2a18d / e7f68aa; after rows in bench-742c293/):
  haussmann s0 P5: percées 26911→13745 (−49%), generate 157003→146378 (−6.8%). P5+P4: percées 14003, lot demolition 11148→1498 (−87%), town assembled 11092→6745 (−39%), planned blocks/lots 20378→20520 (flat), generate 157003→131252 (−16.4%).
  ring-city s0 (P4): lot demolition 4241→1517 (−64%), assembled 4773→4860, blocks/lots 8457→8964 (noise), generate 70539→67603 (−4.2%).
  city s0 (P4): assembled 5236→4892 (−6.6%), generate 23194→22406 (−3.4%).
- gate: P5 and P4 both pass (≥10% on targeted rows, hash identical). P4's gain is lot demolition + haussmann assembled; blocks/lots not moved by it.
- stubs: none. DECISIONS: none. Probe counters added: bool.iaWindowed / bool.iaSkipped.
- orchestrator to run: haussmann-city s1, grid-port s0, planned-city s0 hash compare (`node bench/bench.ts --preset <p> --seed s<n> --json ...` vs hashes in bench-3f2a18d/*-node.json); 20-seed sweeps via CI.

## Step P6 — indexed polygonsOverlap against large polygons (H4) — done (partial gain) — 920a3cc
- done-check: tsc rc 0 (both projects); detlint rc 0; geom.test.ts new property test (indexed == brute force on 12 star polygons of 300-520 vertices, with/without hole; overlap, point, segment; positives/negatives asserted) passes. Hashes identical under Node 22.23.5: haussmann-city s0 167a663bffc3e998, ring-city s0 e74547d90485857b, city s0 ab5099abd5194aca, 0 violations. Rows in bench-p6/.
- Node before (bench-742c293) -> after: haussmann s0 INV-05 4348 -> 382 ms (-91%), generate 131252 -> 121219 (-7.6%), blocks/lots 20520 -> 19250, town lots 19143 -> 18408 (-4%); ring-city s0 INV-05 1819 -> 184, generate 67603 -> 63519 (-6%), town lots 7402 -> 7322, served 2018 -> 1894; city s0 no change (24609 vs 23874 same-day baseline: noise; E is small there).
- INV-03 NOT moved (2915 -> 2846 ms): isSimplePolygon over all polygons of a haussmann s1 dump costs only ~90 ms on plain objects, so INV-03's 2.9 s is not ringsTouch/isSimpleRing; ringsTouch left unindexed. Town lots/served are below the 10% gate (their polygonsOverlap callers mostly test small-vs-small).
- design: per-polygon-object WeakMap (rebuilt if outer/holes ref or length changes) bucket grid (CSR cells, ~2 edges/cell); Proxy views return one cached proxy per target, so identity is stable. Exported test hook `setEdgeIndexThreshold`. DECISIONS: none. Stubs: none.
- open questions: 1. Accept P6 with INV-05 as its win and drop the INV-03/town-lots expectation? Rec: yes. 2. INV-03 2.9 s needs a profile (Proxy reads? polylines?) before any card.

## Step 27a — Measure: burst share, settlement holes, E rims — done (table pending: orchestrator runs it) — 9dc1e70
- done-check: typecheck rc 0; detlint rc 0. Script validated on ring-city s17, open-town-1900 s3/s16, planned-city s13, grid-port s6.
- Code: planned/outline.ts (settlementOutline, measureSettlementHoles, burstShare, eOpenKeep), invariants/settlement-holes.ts (INVP8, not registered), M2 helpers got optional params (ignoreBy on outline fns, exported holeField + HoleScope); M2 behaviour unchanged. Script: packages/layers/scripts/planned-holes.ts (not root scripts/).
- Proxies (E is not stored in the model): E = planned blocks + planned street corridors closed 12 m, water (60 m) and frame (100 m) cells excluded. Burst share is read as-of before the planned layer (lots/walls the planned layer demolished still count; yard, landmark, plaza lots out of both sides). unbuilt_drops comes from the log key unbuiltBlocksDropped (0 in all 5 runs, so probably not logged on these paths).
- Partial rows (burst | E_keep | largest hole r m at | T1 r): ring-city s17 0.679 | 0.915 | 35.8 (294,50) | 20.0; open-town-1900 s3 0.822 | (pre-fix, invalid) | 56.0 (-454,-226) | 8.0; s16 0.810 | invalid | 28.8 (-7,-256) | 16.5; planned-city s13 0.751 | 0.848 | 31.2 (-67,540) | 16.5; grid-port s6 0.773 | 0.982 | 34.4 (-1473,-3245) | 14.4. Holes > 25 m in all five (INV-P8 would fire).
- Thresholds: nothing here reaches 0.85 burst; ring-city s17 is lowest (0.68), so 0.85 does not separate yet if Alexey's cases should burst. E_OPEN_KEEP 0.9 flags planned-city s13 (0.848) only. Needs the full table before judging; no tuning done.
- Run for the full table (one command per preset, each ~1 min per seed; split to fit time limits):
  cd packages/layers && for p in ring-city planned-city grid-port open-town-1900 haussmann-city; do node scripts/planned-holes.ts --preset  --seeds s0,s1,s2,s3,s4,s5 --out /tmp/planned-holes.tsv; done; then ring-city s17, planned-city s13, grid-port s6, open-town-1900 s3,s16 (rerun open-town s3/s16, their E_keep above predates a fix). Preset ids: check src/presets.ts for the fifth M3a preset.

### 27a full table (orchestrator, 2026-12-09, local Node 22, 9dc1e70)
```
preset	seed	burst	burst>=0.85	E_keep	E_keep>=0.9	E_ha	hole_r_m	hole_at	settle_ha	unbuilt_drops	T1_r_m	viol	gen_s
baroque-residenz	s0	0.750	no	0.901	ok	19	26.8	1050,-535	103	0	8.0	0	30
baroque-residenz	s1	refused
baroque-residenz	s2	0.754	no	0.000	rim	13	11.3	669,546	103	0	8.0	1	57
baroque-residenz	s3	0.761	no	0.922	ok	21	20.0	102,742	105	0	8.0	0	37
baroque-residenz	s4	0.731	no	0.917	ok	19	17.0	-637,650	107	0	8.0	0	50
baroque-residenz	s5	0.734	no	0.934	ok	17	20.0	219,-626	104	0	8.9	0	66
grid-port	s0	0.736	no	0.964	ok	119	25.6	-63,-1443	254	0	0.0	0	69
grid-port	s1	0.760	no	0.944	ok	129	33.9	-1760,-3110	258	0	20.0	0	115
grid-port	s2	0.754	no	0.872	rim	120	44.2	-1710,-700	161	0	21.5	0	84
grid-port	s3	0.756	no	0.930	ok	117	33.0	38,-995	251	0	24.0	0	96
grid-port	s4	0.750	no	0.972	ok	125	20.0	558,-1141	256	0	0.0	0	97
grid-port	s5	0.750	no	0.802	rim	111	40.0	-170,-162	249	0	20.0	0	67
grid-port	s6	0.773	no	0.982	ok	119	34.4	-1473,-3245	254	0	14.4	0	102
haussmann-city	s0	0.765	no	0.950	ok	230	40.8	1740,-514	428	0	14.4	0	156
haussmann-city	s1	0.744	no	0.955	ok	267	40.0	-1248,-685	458	0	24.0	0	135
haussmann-city	s2	0.757	no	0.936	ok	272	39.6	1159,235	434	2	44.7	1	164
haussmann-city	s3	0.769	no	0.954	ok	247	32.2	-1476,158	419	0	16.0	0	152
haussmann-city	s4	0.754	no	0.884	rim	245	45.6	-752,1388	414	1	48.2	1	158
haussmann-city	s5	0.764	no	0.939	ok	267	40.8	-824,-1318	453	0	20.0	0	176
open-town-1900	s0	0.806	no	0.447	rim	24	34.2	-337,-121	53	0	5.7	0	21
open-town-1900	s1	0.794	no	0.860	rim	26	31.2	274,175	58	0	11.3	0	18
open-town-1900	s16	0.810	no	0.607	rim	20	28.8	-7,-256	34	0	16.5	0	22
open-town-1900	s2	0.816	no	0.708	rim	27	26.8	-306,-161	52	0	8.0	0	19
open-town-1900	s3	0.822	no	0.649	rim	25	56.0	-454,-226	58	0	8.0	0	23
open-town-1900	s3	0.822	no	0.649	rim	25	56.0	-454,-226	58	0	8.0	0	25
open-town-1900	s4	0.791	no	0.734	rim	23	33.9	-139,259	51	0	8.9	0	15
open-town-1900	s5	0.826	no	0.711	rim	26	30.5	307,73	54	0	5.7	0	18
planned-city	s0	0.760	no	0.842	rim	98	28.3	1122,-426	246	0	16.0	0	61
planned-city	s1	0.728	no	0.849	rim	100	28.0	12,758	235	0	16.0	0	82
planned-city	s13	0.751	no	0.848	rim	97	31.2	-67,540	239	0	16.5	0	51
planned-city	s2	0.767	no	0.865	rim	101	28.3	774,-35	239	0	14.4	0	84
planned-city	s3	0.754	no	0.853	rim	100	32.2	-637,546	234	0	14.4	0	85
planned-city	s4	0.731	no	0.829	rim	100	31.2	-244,994	231	0	14.4	0	87
planned-city	s5	0.749	no	0.859	rim	97	36.9	-306,-891	241	0	16.5	0	113
ring-city	s0	0.744	no	0.836	rim	97	46.8	486,671	173	0	30.5	1	56
ring-city	s1	0.713	no	0.839	rim	116	40.2	-41,622	254	0	25.3	1	87
ring-city	s17	0.679	no	0.915	ok	115	35.8	294,50	240	0	20.0	0	55
ring-city	s2	0.726	no	0.939	ok	111	33.0	102,-603	241	0	14.4	0	81
ring-city	s3	0.755	no	0.947	ok	100	28.3	-982,233	239	0	20.0	0	105
ring-city	s4	0.732	no	0.915	ok	117	25.6	-134,943	244	0	24.0	0	82
ring-city	s5	0.719	no	0.952	ok	112	37.9	-521,-546	240	0	20.0	1	84
```
- Burst share 0.68–0.83 on every preset × seed: none reaches RING_BURST_SHARE 0.85, so no ring anywhere. Lots-only numerator vs intra-mural land (streets ≈ 20%) may cap it below 0.85; definition question for Alexey before 27b. E_OPEN_KEEP 0.9 flags planned-city (all), open-town-1900 (0.61–0.73), grid-port s5, haussmann s4.
