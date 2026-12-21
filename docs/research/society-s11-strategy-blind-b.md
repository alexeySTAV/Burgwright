# Strategy review (blind, b): society simulation stage 1, after gate v5

Reader inputs: `docs/research/society-s11-evidence.md`, `docs/research/FORCES.md`, and the pack's links
(`spikes/M2/society/SPIKE.md`, `FINDINGS.md`, `out/S10i/mkt_A.tsv`, `spikes/M2/realdata/sites/*.json`,
`out/S11d2/ludlow1850_after.png`). The pack holds no recommendation and no "why it failed" story. I set nothing aside.
I could not run code (no shell). Every number below is read from a file, not computed.

## 1. Goal and target

Goal: stage 1 must produce a town's market, nuclei, density fall-off and growth from mechanisms and constants, with no
placement rule, and pass gate v5 (every gated column on at least 8 of 11 dev sites).
Reference target: 11 dev sites (real market at the frame origin), 4 held-out pool sites.

## 2. What the evidence shows

1. Whole-site pass is 0/11 in every run: S10i2, all nine S10j rows, all seven S11 variants (pack, tables).
2. The `pin` variant puts the market at the real point from founding. It still scores SITE_PASS 0/11, G6a 4, G6b 4,
   G6c 0/11 (pack, S11 table). Per-site pin G6c ratios are 0.49 to 1.33, against a gate of 1.5. Location is not the only blocker.
3. G6c passes only when the density cap is back: `money` off gives G6c 6/9, `money` on gives 0/8 (S10j). The cap is a stand-in the
   calibration protocol says to retire (SPIKE.md, "Calibration protocol").
4. No switch moves the market offset. The median stays 407 to 536 m in every S10j and S11 row (pack tables). Removing `nuclei_lv`,
   `nuclei_hh` or `old_core` changes nothing (FINDINGS S10j).
5. The first, simplest model was more stable than the current one. S4 baseline: G1c 9/11, markets seed-stable on 7 sites
   (FINDINGS S4). After S6 to S10: G1c 2 to 5/11 (pack tables). Each added mechanism raised seed spread or left it.
6. Across all 121 constant sets, each site's market takes only 1 to 4 positions (S3, pack). The market is an argmax over a few
   discrete route junctions, not a smooth outcome of the constants.
7. Seed markets sit far from the origin and often beyond the entry ring. `out/S10i/mkt_A.tsv` (v4 settings):
   Prachatice seeds 1 to 3, 5 to 10 are at about (836 to 956, -236 to -396), 880 to 1000 m from the origin; `ring_radius_m` is 837.
   Ludlow seeds 1 to 3, 5, 6 are at about (-520 to -730, 690 to 745), about 1000 m out; `ring_radius_m` is 656; Ludlow seeds 7, 8, 10 are
   at 140 to 150 m. Cesky Krumlov seeds sit 650 to 1010 m out. The real built extent in 1930 is about 500 m radius
   (Ludlow `built_extent_1930`, 600,000 m2).
8. Entries are real roads crossing a ring. `sites/README.md` line 12 says the ring is "around the origin". The pack says the ring is
   centred on `box_center`. These two statements conflict. Ludlow entry points lie 358 to 484 m from the origin (Ludlow.json,
   lines 1195 to 1235). That fits an origin-centred ring.
9. The entries'-centroid null beats the sim on all 11 sites, with offsets of 60 to 324 m (FINDINGS S4). Terrain-only scoring reached
   5/11 within 300 m against that null's 10/11 (FINDINGS S5).
10. Ludlow: no route cell lies within 921 m of the fixed castle seat at charter. The market goes 1215 m from the castle. The founder's
    road to his own market is a dead end, so the first trade review moves the market away (FINDINGS S10g2, S10g3).
11. Salisbury's 1677 m castle-to-market distance came from a model artefact: the lord is chosen after the bishop-founder's market and
    is not tied to it (FINDINGS S10g2). Under `pin` the manor and church are still placed from the founder's own choice (pack).
12. G6a asks for the market within 24 m of a degree-3 junction of the sim's own route graph. The real market fails it on 7 of 11 sites
    (pin G6a 4). The route graph is a coarse grid with octile stair-steps (FINDINGS S11d2).
13. The render for Ludlow 1850 shows a small urban patch at the south-west edge of the box, a ring-like route loop to its north and strips of
    class colour on its east side. The market (red dot) sits at the edge of the built patch (`out/S11d2/ludlow1850_after.png`).
14. The model has 75 constants: 9 sourced, 32 calibrated, 34 proxy. The calibration targets are general figures; the gate is 11 sites by 10
    columns (pack, S10g to S10h).

## 3. Why the approaches failed, and the shared assumptions

I read two groups.

Before the society sim (streets-first, land-first, plan units, WFC, fragments, bake-off). Shared assumption: a plan is a geometric
layout problem, and the right rule set will draw the right town. Each failed a blind lineup or the owner's eye. I do not
review these further.

The society sim (S0 to S11). Four assumptions run through every card.

- **A1. The town is found by ranking a field computed before the town exists.** Routes are a least-cost tree over entries
  (S0b: routes before fields). The market is the argmax of a trade or junction score on that tree, held by hysteresis. In real towns the
  market, crossing or nucleus came first and the roads bent to it (F-9, F-12, F-33, F-4 with feedback). The sim has the order reversed.
  Fact 6 and fact 12 follow: the argmax lands on one of a few tree junctions, and the real market is not on a tree junction.
- **A2. A location miss is a missing mechanism.** Fifteen cards added mechanisms (traffic, trade, flood, founding, nuclei, money,
  hinterland, charter, safety, assets). None moved the offset (fact 4). The offset floor is set by something no switch touches. Fact 7
  points at the world boundary: the box is wider than the entry ring, and the sim's markets sit at or beyond the ring, where the
  routes are invented extrapolations (S11d: entry spurs run on to the box edge). The cause is unproven. The pattern fits a boundary
  effect.
- **A3. Location, density and class can be judged together, in one gate, from one run.** The pin ceiling is 0/11 (fact 2). So fixing
  location alone cannot pass v5. The density fall-off fails with the market given. Every location card since S5 tested G1 and G6a
  and none looked at G6c until S10i2.
- **A4. Reproducing each real town is the test of a generator.** G1c asks every seed to find the same market within 150 m. G6a asks for 24 m
  on a graph with no streets. Both ask stage 1 for street-level precision it has by design not got ("Stage 1 has no detailed geometry").
  Real market positions also vary by a few hundred metres between plausible histories (Ludlow castle gate against the street market).

A fifth point is about method. The sim grew by adding switches, then ablating down. Ablation showed 3 of 8 switches inert
and the rest moving single columns, at 75 constants against about 110 target numbers. A model this under-determined cannot be
diagnosed by removing parts. It needs a build-up from a minimal model that passes something, one mechanism at a time.

## 4. Options

### Option A. Close the world and reverse the order (inside the family, different assumption)

Assumes: the 500 m offset floor is a boundary and ordering artefact, not a missing mechanism (A1, A2).
Change: the sim world is the entry ring plus a margin, not the box. Entries are the only external demand and the only route ends.
No invented spurs beyond them. The seat is a dated asset or, absent one, the best nucleus (crossing foot, church). The market is founded at the
nucleus gate. Entry roads then re-route to the market as the hub, as F-9 and F-12 describe. A through route that already passes within reach is
diverted. The hysteresis review stays, but a market a founder fixed cannot be moved by a through-traffic peak (that is `charter`,
already built).
Cost: 3 to 4 cards (world bound, route re-routing after founding, founder-road as hub). Code mostly exists (`road_field`, `charter`).
First cheap test, no sim change: from `mkt_A.tsv` and the site files, count seed markets with radius from origin greater than
`ring_radius_m`, and report the share by site. This reads the origin as a measure only, which the rules allow.
Kill: if fewer than 30% of seed markets lie beyond the ring, the boundary reading is wrong; drop A.
Second test (after the build): median offset under 300 m on 6 of 11 sites with 3 seeds, no pin. Kill if not met after the
re-routing card.

### Option B. Fix the pinned world first, then release the pin (change of order, with an equilibrium density step)

Assumes: the density fall-off and the manor/church placement fail for reasons independent of where the market is (fact 2, fact 3, fact 11).
Change: treat `pin` as the development mode. Work until the pinned run passes G4, G5, G6b, G6c and G2 on 8 of 11 sites. Then release the pin
and ask only whether option A (or C) can find the market. For the density, replace the stand-in cap with the mechanism the pack lacks:
floor area and building height respond to land rent (Alonso-Muth-Mills substitution), and the elite centre has an amenity bid
(Brueckner, Thisse and Zenou 1999: old centres with amenities hold the rich). Tie the manor and church to the founder's
market (fact 11). Cost: 3 cards, all on the existing tables.
First cheap test, no sim change: recompute G6c on the stored pin runs by rasterising persons onto a 50 m grid instead of
taking per-parcel medians. If the ratio moves above 1.5 on 6 or more sites, the failure is a parcel-size artefact in the gate, not in the model.
If it stays under 1.5, run one minimal model: pinned market, one class, rent-driven floor area and height, fixed population; check whether the ratio
exceeds 1.5.
Kill: the minimal model fails G6c on 6 or more sites after two cards, so the density mechanism is not the cause. Or: the full model with the
fix passes G6c on fewer than 5 sites.

### Option C. Learn the location prior from a corpus (outside the family; questions the owner's constraint)

Assumes: the owner's "no placement rule" constraint costs more than it protects. Evidence: 15 cards, no switch moves the offset, and the
terrain-only score reached 5/11 (facts 4, 9). Alexey already allowed one data-fed exception (dated fixed assets). A conditional-logit prior
fitted on towns outside the dev and pool sets is a calibration on non-gate targets, which the rules allow. It is not data on the target
sites.
Change: run the existing site-extraction pipeline on 80 to 150 other towns in England, Bohemia, Germany and Switzerland whose market
place is mapped (OSM `amenity=marketplace` or equivalent). Fit the market's position on features: distance to the nearest crossing, to
the entry-route convergence point, to a dated asset, height above water, slope. Stage 1 samples the market from that prior, with the seed as
randomness. The sim then fills in density, class, nuclei and growth around it. This also fits the editor: the user may accept a proposal or
move it.
Cost: the largest of the four. Extraction and a corpus of at least 80 towns, one fit card, one scoring card. It is a product decision
for Alexey, not a mechanism card.
First cheap test: the corpus needs the origin-leak fixed. If the ring is centred on the origin (fact 8), entries leak the answer by
construction. Re-extract the entries on a ring centred on a random offset point. Then fit on 11 dev sites leave-one-out as a
smoke test (n is tiny; the test is only whether the fit beats the offset-ring centroid null).
Kill: a held-out set of 20 corpus towns shows fewer than 50% within 300 m of the market, or the fit does not beat the entries'-centroid null.

### Option D. Re-specify the gate where it asks for more than stage 1 holds (questions the gate)

Assumes: G1c at 150 m and G6a at 24 m are stage 2 precision (fact 12, A4).
Change, for Alexey's decision:
- G6a: score the market against the nearest junction of the entry-to-entry route graph at a tolerance of one route-grid cell times a small
  integer, or move G6a to stage 2 where streets exist.
- G1c: replace seed stability by coverage. The real market lies within the 80% region of the sim's seed cloud for that site, and the cloud is
  not wider than the ring. This rewards a spread that contains the answer and punishes a spread that does not.
- Keep G2, G4, G5, G6b, G6c, which do not need street geometry.
Cost: one card, a rescore from stored artifacts. No sim run.
First cheap test: rescore the pin run with the new G6a and G1c. If pin passes the new G6a on 8 or more sites, the old G6a measured the route
graph and not the sim.
Kill: a pin run that still fails the new G6a on 8 or more sites means the route graph itself is wrong near the real market. Then D alone
changes nothing and A (route re-routing) is needed.
Warning: this moves a goalpost. Do it only with the pin result in hand and only as the owner's decision.

## 5. Rank

1. **B.** The pin ceiling (0/11 with the market given) is the strongest fact in the pack. Any location fix scores 0/11 until the
   density and manor/church failures are fixed. B tests the cheapest claim (a gate or parcel artefact) first.
2. **A.** It targets the one number nothing has moved, and its first test costs a table read. It stays inside the owner's constraints.
3. **D.** It is a one-card rescore. It tells the owner whether G6a and G1c measure the model. The cost is the goalpost risk.
4. **C.** It has the highest chance of reaching G1 but the highest cost. It needs the owner to relax a constraint. Run it only if A fails its second
   test.

## 6. Options I reject

- **More ablation or constant sweeps on the current model** (S10j style). Rests on the assumption that the model is diagnosable by removal.
  With 75 constants against about 110 target numbers, three inert switches, and a pinned ceiling of 0/11, removal does not isolate causes.
- **A terrain score as the location rule** (S5 style, any weighting). Rests on the assumption that terrain carries the location. S5 measured
  5/11 within 300 m against 10/11 for the entries'-centroid null. Terrain may serve as one feature inside option C, not as a rule.
- **Pinning the market as the product.** Rests on the assumption that the user supplies the town centre. The site contract says it does not.
  Pin stays a development mode (option B) and a possible user override (option C), not the model.
- **Tuning thresholds or constants to lift G6c.** The rules forbid it (AGENTS.md 6, 10). The money switch already shows what a stand-in
  cap does: it passes G6c and hides the missing mechanism.
- **A fourth hysteresis or review variant for the market.** Rests on the assumption that the market moves too often. Evidence 6 and 7 say the
  market's first position is wrong. Locking it more tightly locks in the error.

## 7. What I could not judge from the pack

- Whether the entry ring is centred on the origin or on `box_center`. README and pack disagree (fact 8). It decides whether the
  centroid null is a leak and whether the sim's entries already carry the answer.
- How the current sim's markets (S11 CI, S_ALLON=1) compare with the S10i `mkt_A.tsv` I read. The S11 per-seed positions are not in the
  pack. The boundary reading rests on v4-setting data.
- What G6c measures when the 200 m disc holds one or two large parcels (parcels are fields). The pack gives no parcel count per ring for
  the pin runs.
- Whether `storey_cost` and the floor-area terms already let height and area respond to rent. Option B's density step may already exist.
- The S11 tables' switch-state line is wrong at merge time (S11g is fixing it). I assumed the table numbers are right because the pack
  says all variants ran with S_ALLON=1.
- The owner's reasons behind "no placement rule". I argue against it in option C only on the evidence of the card record.
- Product need: how many sites the generator meets in which the user gives no entries ring at all.
