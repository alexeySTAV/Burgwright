# B2 findings (ceiling: pasted real building runs; diagnostic only, not a product candidate)
Question: are our building shapes wrong, or is the choice of which edges get houses wrong? B2 gives real shapes and an edge-choice rule of
B1's family. If B2 passes the blind lineup and B1 fails, shapes are not the problem; if B2 fails too, the edge/block choice is.

## Method (b2.py, Python + numpy/scipy, own-town runs excluded)
- Catalogue (leave-one-town-out, all 6 towns): per street way and side, OSM ordinary buildings (>= 8 m2, centre not on reserved land, nearest street within kerb + 45 m)
  are sorted along the way and cut into runs of 12-60 m (gap <= 12 m between neighbours); a run needs a building within 6 m of the kerb.
  Label: street group, demand rank (graph-distance quartiles to the market, per town, as measure.py), available block depth (ray from kerb to next
  street/reserved/landmark), built depth. 2593 runs: per town and group in out/B2/catalogue.json (Alnwick 387, Ludlow 353, Salisbury 829, York 199, Shrewsbury 499, Stamford 326).
- Placement: per window street edge and side, walk along it: with probability (B0 frontage_per_side_share for group/rank, exemplar pooled) place a run, else skip 20-60 m.
  Candidate runs: same group (fallback by alias), built depth <= available depth + 2, ordered by |rank diff| and |available depth diff| plus noise; first of 30
  with >= 90% of buildings surviving (else the best, needs >= 50%, else the stretch stays empty). Each building is placed rigidly (own shape, rotated to the local street
  tangent, mirrored for the other side); dropped if > 1 m2 over a street (non-path), reserved land, landmark or an already pasted house.
- Sheet: B2 windows (3 real of sheet 2 + 5 gen), sheet seed 22. Window rank comes from the full-town graph (window offset known).

## Numbers (out/B2/catalogue.json)
- Frontage stretches decided "yes" but left empty for lack of a fitting run: 0.31 (Alnwick-2), 0.28 (Ludlow-1), 0.36 (Salisbury-2), 0.38 (Shrewsbury-2), 0.35 (Stamford-1) of the yes-length.
- Houses pasted / dropped by block clipping per gen window (900 m extent): 371/124, 355/156, 430/128, 434/214, 448/194. Time per panel 0.6-0.9 s (catalogue build ~25 s once).
- Houses on reserved land or landmarks: 0 of 1186 in crop (lineup.py independent check). Own-town runs placed: 0 (asserted for every run; leave-one-town-out).
- Two runs: identical md5 for lineup.png, key.json, catalogue.json.

## What the gallery shows
Pairs sheet (out/B2/pairs.png, unblinded; not for Alexey before the lineup) puts each gen window next to a real window. Pasted runs carry real footprints, terraces and
rear ranges, but placement is edge-by-edge so runs sometimes stop short of corners, leave gaps at junctions, and rows run along footways more regularly than real ones.
House count in the gen windows is still lower than real windows with comparable cover (about 240 vs 350 in crop), because 30-40% of wanted stretches found no fit and
runs near crossings are clipped.

## Not shown / limits
- Block structure beyond per-edge depth is not used: runs are not matched to block shape, no rear lane/back-to-back logic, corner houses come only from clipping.
- Frontage decision is random per stretch from a share table; no demand field along streets, so hot streets are not guaranteed continuous.
- Run rank/depth labels are approximate (centre-line rays, curvature ignored); fill 0.94 means the share table is applied nearly unscaled.
- Held-out towns appear in the catalogue (leave-one-out only), so shapes are not "exemplar-only".

## Recommendation
Read the lineup first. If B2 is named generated as often as B1, the failure is in what is chosen where (edge choice, block depth, corners), not in footprints, and B1b should work on
those; if B2 passes, shape realism is the gap and B1's footprints are what to fix. Files worth promoting if kept: b2.py's catalogue/ray/at() helpers only as a diagnostic.
