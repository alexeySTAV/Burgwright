# Strategy review (blind a): society sim stage 1 after gate v5

Reviewer read: `docs/research/society-s11-evidence.md`, `docs/research/FORCES.md`, the site contract (`spikes/M2/realdata/sites/README.md`), `docs/research/sim-fixed-assets.md`, and SPIKE.md headings. The pack holds no recommendation. I set nothing aside.

## 1. Goal and reference target

- Goal: a town's market, nuclei, density fall-off and growth come out of a slow society simulation, with no placement rule, and pass gate v5.
- Target: 11 dev sites (the pack's list), ≥ 8 of 11 on every gated column.

## 2. What the evidence shows

1. Constants do not move the market. 121 constant sets give G1 1/11 in every set, and each site's market takes only 1–4 positions across all sets (pack, S3).
2. The entries'-centroid null beats the sim's market offset on every site (S4). A terrain-only score gets 5/11 within 300 m, and the null gets 10/11 (S5).
3. Most switches do nothing. Three of eight ablation rows (`nuclei_lv`, `nuclei_hh`, `old_core`) equal the all-on row in every column (S10j).
4. One switch changes the picture. With `money` off (density cap back), G6c is 6/9. With `money` on, G6c is 0/8. "All off" also gives 6/9 (S10j).
5. Even the exact market does not pass. With `pin`, location columns are 11/11, but G6a is 4, G6b is 4, G6c is 0/11 and SITE_PASS is 0/11 (S11).
6. Under `pin`, G6c ratios are 0.49–1.33. Ludlow is 0.49 and Salisbury 0.96. The gate needs ≥ 1.5 (per-site `pin` table).
7. Under `pin`, manor and church are not pinned. They sit 500–918 m from the market at Ludlow, Prachatice, Shrewsbury, Stamford, Totnes and York (manor column). Five of these six have G6c ≤ 0.86 (York is 1.20). The sites with manor ≤ 92 m (Cesky Krumlov, Kutna Hora, Salisbury, Tabor) have ratios 0.64–1.33. The link is weak, but the `pin` run is a mixed experiment.
8. G6a fails under `pin` at Stein am Rhein, Tabor and York (share 0.0). The market sits at the exact point and the sim's own route tree has no junction within 24 m of it. The grid is 8 m (SPIKE.md S-DEM), so 24 m is 3 cells.
9. At Ludlow the castle is a fixed seat, and no route cell lies within 921 m of it at the charter date (S10g2). The route tree exists before the seat and ignores it.
10. The site contract centres the entry ring on the real market. `ring_radius_m` is a circle around the origin, and entries are where roads cross it (site README). The centroid null therefore reads the answer through the input geometry.
11. Entry bearings are in the site input. The sim uses them only for spur rendering (S11d, "render change only").
12. Calibration moved loss 46.1 → 10.1 on non-gate targets, and the gate stayed flat (S10g–S10h, S10i2). 34 of 75 constants are proxies.

## 3. Why the approaches failed, in my reading

- **The shared assumption: the market is an argmax over the sim's own route tree.** Every variant from S2 to S11 picks the market among cells of a tree built from entries, crossings and terrain. The tree fixes the candidate set (fact 1). Utilities, founders, charters and traffic only re-rank a handful of junctions. The tree does not know where the real roads converge.
- **A second shared assumption: one location problem covers everything.** The runs treated "market in the wrong place" as the one fault. Fact 5 says otherwise. With the market exact, density and junction columns still fail. At least two faults exist: location and density shape.
- **A third assumption: the money model yields a centre-peaked density.** Fact 4 says the density gradient came from the retired cap, not from rent. The budget-binding rent model flattens it, or peaks it at the manor.
- **A fourth assumption: the null is a fair floor.** Fact 10 says the ring leaks. The sim is judged against a baseline that gets the answer from the input frame. That does not excuse the sim (the null is still a legitimate mechanism-free estimator), but it means "beat the null" is a poor bar. The better test is to use the information the null throws away: bearings.
- **Fifth: G6a belongs to stage 2.** A 24 m junction test needs streets. Stage 1 has a coarse route tree and no street fabric. This sits against Alexey's own direction that streets and buildings are one fabric.

## 4. Options

### Option A: full-oracle pin, then fix whichever column still fails (inside the family; diagnostic)

- Assumes: the location fault and the density fault are separable (fact 5, fact 7).
- Cost: one CI batch. Pin market, manor and church at the dated asset coordinates (`sim-fixed-assets.md`). Where no asset exists (Prachatice), pin the church to the real church or leave it free. Log per-band density by 100 m ring and rent by distance.
- First test: does G6c reach ≥ 1.5 on ≥ 7 of 11 sites with the whole founding cluster pinned?
- Kill criterion: if G6c is still < 1.5 on ≥ 5 sites with everything pinned, location is not the fault. Stop all location work and go to the density mechanism (Option D). If G6c passes, the manor/church placement is the fault, and location work narrows to the seat cluster.
- Note: pinning positions is a diagnostic, not a model rule. It sits outside the "no placement rule" constraint because it never ships.

### Option B: route-likelihood inference of the historic centre (outside the family: inverse, not forward growth)

- Assumes: entry roads exist because they lead to the centre (F-52, F-4, F-9). Their bearings and the crossings are traces of the pre-1930 route system. Position is then a likelihood over candidate cells. For each cell, run least-cost routes to each entry and to each real crossing. Score the angular error at the ring against the entry bearing, plus a penalty for forcing a crossing the entry does not use. Take the posterior mode or a sample.
- Why it differs: today's sim builds routes from a centre it must guess. This builds the centre from routes it is given. It adds no distance-to-seat, no centroid and no market read. It uses inputs the site already gives (bearings are given, fact 11) and the existing least-cost code.
- Cost: low. About one spike card. It reuses `routes.jl` costs. No sim run is needed to score it.
- First test (leak-free): regenerate the entries for the 11 sites with the ring centred 300 m off the market, in the same hashed direction as the sim box (OSM extracts are in `scratch/osm-ref/`; `make_sites.py` writes the sites). Score three estimators on both versions: the centroid null, the bearing-convergence point (least-squares intersection of the entry lines), and the full route-likelihood.
- Kill criterion: kill if the route-likelihood mode is within 300 m of the real market on fewer than 8 of 11 sites in the shifted-ring version, or does not beat the centroid null on at least 6 of 11 there.
- Owner question: this makes the market a derived site feature, as the dated fixed assets are. Alexey decides whether that satisfies "no placement rule". The pack's constraint reads "market ... must come from mechanisms and constants". A least-cost route likelihood is a mechanism, but he rules on it.

### Option C: learn the location prior from many towns (outside the family: data-driven)

- Assumes: the 11 dev sites are too few for 75 constants. The seeds already show that constants do not matter (fact 1). A regression on a few hundred towns can say which features predict the market: junction degree, route betweenness, crossing foot, distance to the water edge, castle foot. It would then generate a prior for the sim.
- Cost: medium. Overpass fetch for 150–300 European towns with a tagged market place or square, extract their entries and crossings the way `make_sites.py` does, then fit a small logistic model by cross-validation. This is calibration on non-gate targets, which the owner allows. The pool and dev sites stay held out.
- First test: leave-one-out on the fetched towns. Can any 3–4 features locate the market within 150 m on ≥ 50% of towns?
- Kill criterion: kill if the cross-validated hit rate within 150 m is under 40%. Kill also if the best feature set is no better than the bearing-convergence point from Option B.
- Risk: it adds a trained component to a project whose stated target is mechanisms. Report it as the fallback, not the plan.

### Option D: replace the rent and density mechanism with an explicit bid-rent equilibrium (inside the family; targets G6c)

- Assumes: fact 4. The density gradient needs a land-rent surface that peaks at the market, and builders who respond to rent by height and plot size (Alonso-Muth style, F-16: 7.5:1 street rent, 2.7–3.3:1 core to edge).
- Cost: medium. The existing per-band rent and binding budget stay, but plot size and coverage become a production function of rent. There is no density cap.
- First test: under the full oracle pin of Option A, print rent and density per 100 m ring at 1850. Does density follow rent?
- Kill criterion: kill if the ratio is still < 1.5 on ≥ 6 of 11 sites with rent peaked at the market (ratio of rent at 200 m to rent at 400–800 m ≥ 2.7, the F-16 core-to-edge range).
- This is the same family as S10e. It is worth doing only if Option A shows density is the fault.

### Option E: change the gate, not the sim (question to the owner)

- Evidence: G6a fails under an exact market (fact 8). G6a asks for a street-scale junction in a stage with no streets. G1c measures seed spread, but real history is contingent. A calibrated sim could legitimately return several plausible markets.
- Proposal: move G6a to stage 2. Replace G1c with a coverage test: the real market lies within 300 m of ≥ 1 of the seeds' markets on ≥ 8 of 11 sites, and the spread is reported only. Keep G6b and G6c. Add a leak-free null from Option B's shifted-ring input.
- First test: re-score S11 `pin`, `none` and `rank_full` from stored artifacts under the new columns. A `runner` card is enough.
- Kill criterion: kill if the rescored `none` still fails coverage on ≥ 6 sites. Then the sim cannot even produce the right place among its seeds, and the gate is not the problem.

## 5. Rank

1. **A.** Cheapest, and it splits two faults the last twelve cards treated as one. Every other option depends on its answer.
2. **B.** The best chance of a location the sim can own. It uses inputs already given, and its kill test needs no sim run.
3. **D.** Only after A. It carries the density fault if A says location is not the fault.
4. **E.** Cheap to score, but it changes the pass bar. Alexey decides, and only after B's leak-free null exists.
5. **C.** Strongest on evidence of "enough data", weakest on the owner's own rule. It is the fallback.

## 6. Options I would reject

- **More calibration or more constant sweeps.** Fact 1 and fact 12 show the gate is blind to constants. This rests on the assumption that location is decided by tree topology, not by weights.
- **More switches and variants on the current market argmax.** Fact 3 shows most switches are inert. The shared candidate set is the limit. This rests on the assumption that the tree is built before the market.
- **Selecting seeds by closeness to the real market, or rejection sampling on the real point.** It reads the gate's target. It breaks the owner's "never reads the real market" rule.
- **Dropping the whole stage-1 design and going back to a geometric layout.** The pack's earlier family failed blind lineups. The stated failure was the town plan, not the location. This rests on the assumption that those failures do not tell us about stage 1.
- **Raising the `pin` result as a pass.** It proves the gate can be satisfied for location only (fact 5). It does not prove the model.

## 7. What I could not judge

- Why `pin` leaves density flat. I read no render. The renders in the pack were not owner-judged, and I did not open them.
- What "SITE_PASS" requires beyond the columns. The pack gives only the 0/10 and 0/11 counts.
- Whether the 200 m and 400–800 m rings in G6c sit inside the per-site sim box at small sites. If the 1850 town is smaller than 400 m, the denominator is empty. That would explain the 0/8, 0/9, 0/10 denominators in the S10j and S11 tables.
- How well entry bearings point at the centre. A road may curve along a valley for a kilometre. Option B's first test measures this.
- Whether the shifted-ring regeneration is possible from the stored OSM files for all 11 sites. The pack says only that `scratch/osm-ref/*.osm` existed on 2026-12-20.
- Whether three seeds are enough to read G1c. Spread differences of 300–650 m may be noise.
