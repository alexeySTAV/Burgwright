# Strategy brief: society simulation, stage 1 (M2), for blind reviewers

Raw evidence only. The orchestrator's own diagnosis is deliberately left out.

## Goal
Burgwright generates believable European towns (c. 1100–1930) from a site: water, entry roads,
river crossings and a 1930 population. The site gives no terrain and no town centre. The owner chose
this route: a slow **society simulation** (classes of households with desires and budgets, landowners
who build, generations with path dependence) whose logged output later feeds an invariant search and
a fast generator. Run time doesn't matter. Stage 1 has to say **where** the town is, how big it gets,
which way it grows and who lives where, era by era, before streets, plots and buildings exist (those
come in stage 2).

Owner constraints: no placement rule added on top of the simulation (market, manor and town site must
emerge from mechanisms and constants); calibration comes from research, not from the owner; the owner
can't judge abstract class maps by eye, so stage 1 is judged by an automatic gate.

## Gate (CP-A-sim1), pass = each gate on ≥ 8 of 11 development sites
| Gate | Measure | Pass on a site |
|---|---|---|
| G1 location | sim market (at foundation and at 1850) to the real market point | ≤ 150 m |
| G2 size | sim urban area 1930 / real 1930 built extent | 0.5–2.0 |
| G3 direction | share of century steps (centroid shift > 50 m) turning < 90° | ≥ 0.6 |
| G4 social gradient | top-band share within 150 m of market, 1850, / town-wide | ≥ 2 |
| G5 noxious | noxious parcels within 50 m of water, 1850 | ≥ 0.6 |

## What was built (spikes/M2/society, Julia)
- S0/S0b: pre-urban cadastre (furlong blocks inside owner blocks; Waldhufen strips on Czech sites).
  Route tracks are built **first**: a least-cost tree over entries and crossings on an 8 m grid, with
  water blocked except at crossings. Fields are then laid against the routes. Each site has 3–6
  route junctions of degree ≥ 3.
- S1: a generation loop (25 y steps, 1100–1930). Exogenous population drivers per site come from
  history research. Five wealth bands. A land value from route distance to the market. Class demand
  and allocation. Parcels convert field → garden → urban. Noxious and institutional uses. The market
  is chosen once at foundation by a score over route junctions (betweenness, degree, near manor,
  near bridge, noise).
- S2: one tuning round. Urban use takes a route-frontage band 30–100 m deep instead of a whole
  parcel, and the rich weight main-street frontage more. A centrality pull toward the entry
  centroid was added to the market score; S3 later removed it under the owner's rule.
- S3: the baseline without placement biases, plus a sweep of 121 constant sets (29 constants,
  uniform within research ranges) × 11 sites.

## Factual results (S3, commit 1dbe6d0)
- Baseline, sites passing of 11: G1 1, G2 7, G3 4, G4 9, G5 9.
- Sweep, the number of sets reaching ≥ 8/11 on each gate: G1 0, G2 34, G3 1, G4 88, G5 97. No
  set passes all five. The best set (56) scores G1 1, G2 11, G3 8, G4 11, G5 11.
- G1 is 1/11 in every set. Each site's market takes only 1–4 distinct positions across all
  121 sets. Only 4 of 11 sites have any route junction within 150 m of the real market point.
- G3: the century centroid shifts over 50 m are 1–5 per site, and their bearings are scattered.
- G2 correlates −0.88 with the peak density constant. Small towns miss on density.
- Not swept: shocks and driver tables.
- Earlier observations: S1 market offsets from the real market were 38–556 m (median 213 m).
  Ludlow's market sits at the south bridge, while the real town is on the hill north of the river.
  In S1/S2 the growth direction flips between centuries on most sites.

## Approaches tried before (neutral list, earlier milestones and branches)
Streets-first growth; land-first plots; plan-unit armatures; WFC fabric; oracle and real-street
fragments; plan-type skeletons; plot/access co-growth on real armatures; a 4-contender restart
bake-off (archived). All were rule-based geometric layouts. They failed a blind lineup against real
town plans, or failed the owner's eye.

## Files
- spikes/M2/society/SPIKE.md (model, rules, cards); FINDINGS.md (S0–S3 sections)
- spikes/M2/society/out/S3/{sweep.tsv, sets.tsv, set_56.tsv, base/gate.tsv}
- spikes/M2/society/out/S2/board.html, and the per-era PNGs under out/S2/<site>/
- docs/research/sim-architectures.md, sim-cadastre.md, sim-society-calibration*.md,
  sim-site-histories.md, sim-morphometrics.md
- Site contract: spikes/M2/realdata/sites/README.md. Do not open spikes/M2/realdata/pool/.

## Question for the reviewer
What should stage 1 of this simulation change, if anything, so that town location, extent and
growth direction can come out of the simulation, without placement rules on top? Give 2–3 options
with a recommendation, the evidence for each, and a cheap test that would falsify it.
