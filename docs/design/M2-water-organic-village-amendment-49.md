---
doc: M2-water-organic-village
amendment: 49
date: 2026-12-17
kind: checkpoint change (CP-A-sim1) + diagnosis card
status: approved (Alexey 2026-12-17; Q2 terrain: DEM fetch allowed if S3 asks, gitignored, spike-only), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society)]
inputs: spikes/M2/society/out/S2 (0e00b59), FINDINGS.md S1/S2; Alexey 2026-12-17 ("option 2"; "don't slap the market rule by hard-coding it on top - the problem lies either within constants or simulation architecture")
---

# M2 amendment 49: stage 1 gets an automatic gate; diagnose constants vs architecture

**Strategy check (Phase 1b).** Since amendment 48 the component has had one fix card (S0b) and one
widened tuning round (S2). That's under the threshold, so this amendment changes the checkpoint and
adds one diagnosis card, S3. If S3 finds the cause is the architecture, the next step is a strategy
review, not another patch.

## Change set
1. **CP-A-sim1 changed (protocol).** Stage 1's maps can't be judged by eye (Alexey: "I can't judge
   this"). CP-A-sim1 becomes an **automatic gate** of five measures on the 11 development sites,
   reported once on the 4 pool sites as a held-out check. Alexey's eye moves to stage 2
   (CP-A-sim2), where streets, plots and buildings exist.
2. **No hard-coded market (rule).** The market must come out of the simulation: its constants and
   mechanisms. A placement score added on top is not allowed. `choose_market2` (S2's centrality term
   toward the entries' centroid) is removed, and the S0 "manor at the entries' centroid" bias goes
   with it.
3. **S3 diagnosis card (new).** It checks whether any set of constants within research ranges passes
   the gate. If one does, the cause is the constants. If none does, the cause is the architecture, and
   S3 ranks the missing mechanisms by evidence from the operation log.

## Gate (SPIKE.md, replaces the CP-A-sim1 by-eye criterion)

| Gate | Measure | Pass on a site | Invariant behind it |
|---|---|---|---|
| G1 location | distance from the sim's market (at foundation, and at 1850) to the frame origin | ≤ 150 m | the origin is the real market; a small town's medieval core is ≈ 150–250 m across [I, VERIFY] |
| G2 size | sim urban area at 1930 / `built_extent_1930.area_m2` | 0.5–2.0 | extent is a weak proxy (README), so the band is wide; box-capped sites are reported, not failed |
| G3 direction | over consecutive centuries with centroid shift > 50 m, the share of steps whose bearing turns < 90° | ≥ 0.6 | real towns keep a growth direction (along routes and away from water or slope) |
| G4 social gradient | top band share within 150 m of the market at 1850 / its town-wide share | ≥ 2 | street-level rent gradient 7.5:1 (Hull 1347 [P]) |
| G5 noxious | share of noxious parcels within 50 m of water, sites with water, 1850 | ≥ 0.6 | noxious trades pushed to water (cal-1 §2) |

**Pass:** every gate on ≥ 8 of 11 development sites. Then the 4 pool sites (site JSON only, never
`pool/real/`) run once with frozen params, and their gate results are reported to Alexey beside the
development results. A large drop on the pool is a finding (overfitting), not a fail by itself.
→ stage 2 wave expansion. **Fail** → S3's verdict decides (see S3).

G1 and G2 compare with the answer (origin, built extent). That's why the pool report exists, and why
S3 may only move constants within their research ranges.

## Patches
- SPIKE.md: CP-A-sim1 block replaced by the gate above; Rules: "No numeric gates" gets an exception
  for CP-A-sim1 (amendment 49), and a new rule: "No placement rule on top of the simulation: market,
  manor and town site emerge from mechanisms and constants (Alexey 2026-12-17)"; new card S3; S2's
  `choose_market2` named as removed.
- M2 doc §4b Organic core layout, Checkpoint cell: `CP-A-sim1 (automatic gate G1–G5 on 11 sites,
  pool reported; amendment 49), then CP-A-sim2 (Alexey's eye + blind lineup on the held-out pool,
  stage 2)`.
- M2 doc §10 society wave paragraph: add "S3 (diagnosis: constants or architecture, amendment 49)"
  after S2.
- Header: amendment 49 entry. Index README M2 row: amendment 49.

## Impact table
| Consumer | Resolution |
|---|---|
| SPIKE.md Rules "No numeric gates" | UPDATE (exception for CP-A-sim1) |
| SPIKE.md CP-A-sim1 block | UPDATE (gate) |
| S2 outputs and board | UNAFFECTED (kept as the record; the board is no longer a checkpoint) |
| §4b checkpoint cell | UPDATE |
| §10 society wave paragraph | UPDATE |
| Stage 2 outline (CP-A-sim2 by eye + lineup) | UNAFFECTED (the eye checkpoint stays there) |
| feedback rule "measures reported, not targets, in judged spikes" | UNAFFECTED: stage 1 is no longer judged by eye; stage 2 still follows it |
| DECISIONS 2026-12-16 calibration autonomy | UNAFFECTED (S3 moves constants within research ranges, no questions) |

## Contradiction check
- "No numeric gates" against the gate: resolved by the explicit CP-A-sim1 exception.
- "The sim never reads the frame origin" against G1, which uses it: the gate reads the origin and
  the sim doesn't. S3 must not feed the origin or the built extent into any mechanism. Only the
  gate script reads them.
- No hard-coded market against S0's manor at the entries' centroid: that bias is removed in S3's
  baseline too (it's a placement rule).

## Re-issue list
NEW: S3 (spike-runner). After S3: pass → stage 2 wave expansion (amendment); constants → one
retune card S4 within ranges; architecture → strategy review (blind reviewers first), with Alexey.

## Open questions (Alexey)
1. Approve amendment 49.
2. **Terrain.** The site contract has no terrain, so a town can't choose its hill (Ludlow, Tábor,
   Český Krumlov). If S3 ranks terrain first, may a later card fetch Copernicus GLO-30 DEM tiles
   (free, attribution licence) for the 15 sites into a gitignored cache, spike-only?
   *Recommendation:* yes.
