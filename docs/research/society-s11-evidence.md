# Evidence pack: society simulation, stage 1 (M2), after gate v5

Facts only, for blind reviewers. It holds no diagnosis and no ranking.
Code and data: `spikes/M2/society/` (Julia). Model, rules and cards: `spikes/M2/society/SPIKE.md`. Results: `spikes/M2/society/FINDINGS.md`.

## Goal

- Burgwright generates believable European towns (c. 1100–1930) from a site.
- A site gives water, entry roads with bearings, river crossings, a DEM (30 m DSM) and a 1930 population.
- A site does not give the town centre. The sim box is centred 300 m off the real market, in a direction hashed from the site name.
- Stage 1 is a slow society simulation: classes of households with desires and budgets, landowners, lords and a church, 25-year generations, 1100–1930.
- Stage 1 states where the town is, how big it gets, which way it grows and who lives where. It has no streets, plots or buildings. Those are stage 2.
- Later stages: an invariant search over many seeds, then a fast TypeScript generator that reproduces the invariants.

## Owner constraints (quoted or restated from SPIKE.md)

- No placement rule added on top of the simulation. Market, manor and town site must come from mechanisms and constants.
- The sim never reads the real market point as a location. It is a reported measure only.
- Calibration constants come from research or from calibration on non-gate targets. They are never owner questions.
- The owner cannot judge abstract class maps by eye. Stage 1 is judged by an automatic gate.
- "No per-mechanism on/off keep rule." (Alexey, 2026-12-17)
- Direction for later stages (Alexey, 2026-12-16): streets and buildings are not separate layers ("they work in synergy, always had"); growth models are welcome.
- Fixed assets (Alexey, 2026-12-20): a structure that predates or founded the town (castle, burh, minster, abbey, bridge) may be a site input, with its dated position.

## Reference target

- 11 development sites: Cesky Krumlov, Kutna Hora, Ludlow, Prachatice, Salisbury, Shrewsbury, Stamford, Stein am Rhein, Tabor, Totnes, York.
- 4 pool sites are held out for stage 2. Reviewers do not open `spikes/M2/realdata/pool/`.
- Site contract: `spikes/M2/realdata/sites/README.md`. The frame origin is the real market point.
- Fixed assets per site: `docs/research/sim-fixed-assets.md`.

## Gate v5 (CP-A-sim1), pass = every gated column on ≥ 8 of 11 dev sites

| Gate | Measure | Pass on a site |
|---|---|---|
| G1a | median 1850 market offset from origin < entries'-centroid null offset | reported, not gated |
| G1b | median 1850 market offset from origin | reported, not gated |
| G1c | median pairwise distance between seeds' 1850 markets | ≤ 150 m |
| G2 | 1930 urban area (plus overflow) / research 1930 area for the population | 0.5–2.0 |
| G3 | angle between sim growth vector and reference growth vector | reported, not gated |
| G4 | top-band share near the market / town-wide share, 1850 | ≥ 2 and above a shuffled null's p95 |
| G5 | share of noxious parcels within 50 m of water, 1850 | ≥ 0.6 and above a random null's p95 |
| G6a | share of seeds whose 1850 market is within 24 m of a hardened route junction (degree ≥ 3) or an entry-to-entry route, inside the urban parcels | ≥ 0.8 |
| G6b | median distance from manor and from church to the nearest urban parcel at the first urban core | each ≤ 150 m |
| G6c | gross persons/ha within 200 m of the market ÷ that 400–800 m out, 1850 | ≥ 1.5 |

Full definitions: SPIKE.md, "CP-A-sim1 v5". Gate code: `spikes/M2/society/src/gate.jl`.

## Approaches tried (neutral list)

Before the society sim, on other branches and spikes: streets-first growth, land-first plots, plan-unit armatures, WFC fabric, oracle and real-street fragments, plan-type skeletons, plot/access co-growth on real armatures, and a four-contender bake-off. All were rule-based geometric layouts. They failed a blind lineup against real town plans, or the owner's eye.

The society sim, in order (FINDINGS.md section per card):

| Card | What it does | Result |
|---|---|---|
| S0–S2 | cadastre of owned fields; least-cost route tree over entries and crossings; generation loop; market chosen once at foundation by a junction score | market 38–556 m from origin, median 213 m |
| S3 | 121 constant sets × 11 sites, no placement biases | G1 1/11 in every set; each site's market takes 1–4 positions over all sets |
| S4 | gate v2 with null predictors | entries'-centroid null beats the sim's market offset on every site |
| S5 | terrain-only location score, three fixed weightings | best 5/11 within 300 m; entries'-centroid null 10/11 |
| S6a–S6b2 | routes grow from simulated traffic; nuclei by actor desire; market follows through traffic; land value follows the town | see S7 |
| S7 | gate run of the foot-traffic model | 0/11 sites; G6a 7, G6b 5, G6c 7/9 |
| S8a–S8b | market follows trade, not foot traffic | 0/11; G1c 4, G6a 8, G6b 5, G6c 7/9 |
| S9b–S9d | off-centre boxes; flood risk as a cost; a founder chooses seat and market together | best variant 1/11 (York); G6b 6 → 8 with founding |
| S10a–S10f | per-site box; nuclei in land value; nuclei households; hinterland demand at entries; money flows and rent per band with a binding budget (density cap retired); inherited cores and several churches | see S10i2 |
| S10g–S10h | 75 constants (9 sourced, 32 calibrated, 34 proxy) fit on non-gate targets | loss 46.1 → 10.1 |
| S10g3 | the founder lays a road to his market | see S10i2 |
| S10k | safety near the castle and walls | kept off |
| S10m | a chartered market stays put | see S11 `charter` |
| S10i2 | gate v4, calibrated model with all switches on | 0/11; G1c 2, G6a 5, G6b 5, G6c 0/8 |
| S10j | ablation, one switch off at a time | table below |
| S11c | dated fixed assets as a seat; seat ranked by full utility | table below |
| S11d–S11d2 | entry spurs follow a least-cost path along the entry's bearing | render change only |
| S11e–S11f | 7 variants × 3 seeds × 11 sites on CI; `pin` places the market at the real market point from founding on | table below |

## Measured: S10j ablation (CI run 50536165977, `spikes/M2/society/out/S10j/compare.tsv`)

| off | G1a | G1c | G4 | G5 | G6a | G6b | G6c | median seed spread m | median offset m |
|---|---|---|---|---|---|---|---|---|---|
| none (all on) | 1 | 4 | 10 | 4/8 | 3 | 5 | 0/8 | 301 | 536 |
| nuclei_lv | 1 | 4 | 10 | 4/8 | 3 | 4 | 0/8 | 301 | 536 |
| nuclei_hh | 1 | 4 | 10 | 4/8 | 3 | 5 | 0/8 | 301 | 536 |
| old_core | 1 | 4 | 10 | 4/8 | 3 | 5 | 0/8 | 301 | 536 |
| hinterland | 1 | 3 | 10 | 3/8 | 5 | 5 | 0/9 | 446 | 484 |
| money (back to density cap) | 1 | 4 | 10 | 3/4 | 5 | 5 | 6/9 | 301 | 536 |
| founding | 1 | 4 | 10 | 5/7 | 8 | 3 | 1/10 | 323 | 431 |
| flood | 3 | 3 | 11 | 5/7 | 3 | 6 | 0/10 | 510 | 473 |
| all off | 1 | 3 | 10 | 2/3 | 3 | 5 | 6/9 | 446 | 484 |

G2 is 11/11 and whole-site pass is 0/11 in every row.

## Measured: S11 (CI run 50874095644, sha 30e447d, `spikes/M2/society/out/S11/compare.tsv`)

All variants have all switches on (S_ALLON=1). Dev 11 sites × seeds 1–3.

| variant | G1a | G1b | G1c | G2 | G3 | G4 | G5 | G6a | G6b | G6c | SITE_PASS | median seed spread m | median offset m |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| none | 1 | 1 | 3 | 11 | 2/4 | 9 | 5/8 | 6 | 4 | 0/10 | 0 | 462 | 511 |
| rank_full | 1 | 1 | 2 | 11 | 2/4 | 9 | 5/8 | 6 | 5 | 0/10 | 0 | 652 | 521 |
| assets | 2 | 1 | 5 | 11 | 2/4 | 9 | 6/9 | 6 | 4 | 0/10 | 0 | 331 | 407 |
| rank_full + assets | 2 | 1 | 4 | 11 | 2/4 | 9 | 6/9 | 6 | 5 | 0/10 | 0 | 462 | 407 |
| pin | 11 | 11 | 11 | 11 | 3/4 | 11 | 6/7 | 4 | 4 | 0/11 | 0 | 0 | 0 |
| charter off | 1 | 1 | 2 | 11 | 2/4 | 10 | 5/7 | 8 | 3 | 0/10 | 0 | 462 | 407 |
| founder_road off | 1 | 1 | 3 | 11 | 2/4 | 9 | 4/7 | 10 | 2 | 0/10 | 0 | 582 | 427 |

Variant facts (S11e):
- `founder_road` off: the founder's market is chosen only among existing route cells.
- `pin`: only the market is pinned. The manor and church are still placed from the founder's own market choice.

Per-site `pin` row (`out/S11/gate_pin.tsv`), 1850:

| site | G6a share | manor m | church m | G6c ratio |
|---|---|---|---|---|
| Cesky Krumlov | 1.0 | 75 | 70 | 0.64 |
| Kutna Hora | 1.0 | 0 | 19 | 1.33 |
| Ludlow | 0.33 | 918 | 848 | 0.49 |
| Prachatice | 1.0 | 514 | 567 | 0.86 |
| Salisbury | 0.67 | 92 | 54 | 0.96 |
| Shrewsbury | 0.67 | 729 | 171 | 0.80 |
| Stamford | 1.0 | 633 | 70 | 0.68 |
| Stein am Rhein | 0.0 | 417 | 143 | 0.85 |
| Tabor | 0.0 | 0 | 149 | 1.03 |
| Totnes | 0.67 | 561 | 347 | 0.81 |
| York | 0.0 | 531 | 18 | 1.20 |

## Measured: other facts

- S10g2: at Ludlow the castle is a fixed seat. At the charter date no route cell lies within 921 m of it. The market is placed 1215 m from the castle.
- S10g2: `founding.n_seats` and `founding.w_rev` do not change the outcome at ×0.5 or ×1.5. `money.q_b` and `money.build_frac` act as one product.
- S10i2: S10i had judged params.toml defaults, not the calibrated switch set, because the run script did not set the switches.
- S11 tables: their first line (switch state) is computed at merge time from the merging process (`src/gate.jl` `switch_state`). All seven tables show the same line. A fix card (S11g) is running.

## Renders (not judged by the owner)

- `spikes/M2/society/out/S10i/render/{Ludlow,Prachatice,SteinamRhein}/1850.svg`
- `spikes/M2/society/out/S8b/render/{Ludlow,Prachatice,SteinamRhein}/<year>.svg`
- `spikes/M2/society/out/S11d/ludlow1850_{before,after}.png`

## Research

- `docs/research/FORCES.md` (domain forces inventory, 61 forces)
- `docs/research/sim-architectures.md`, `sim-cadastre.md`, `sim-site-histories.md`, `sim-fixed-assets.md`, `sim-market-charter.md`, `sim-morphometrics.md`, `land-value.md`, `sim-society-calibration*.md`, `organic-town-methods.md`, `generation-approach.md`
- Local full texts: `docs/research/thirdparty/` (if present).

## Question for the reviewer

What should stage 1 change, if anything, so that a town's market, nuclei, density fall-off and growth come out of the simulation and pass gate v5? You may also question the owner's constraints or the gate, with evidence. Give 2–4 options, at least one outside the family of approaches tried. For each: the evidence for it, the first cheap test, and a kill criterion.
