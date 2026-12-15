
## X2 — perceptual ablation of real towns

Question: which street features does the eye use? Ladder on 3 SOURCE windows (Ludlow, Shrewsbury, Stamford; 600 m centred on the market, not the catalogue windows), B1 buildings on every panel, 18 panels, one shuffled sheet (seed 11).
Steps, each adding to the last: a real; b drop footway/path/steps; c + drop block-closing chords <120 m (short non-main chain between two junctions, only if still connected); d + edges straightened to junction-to-junction chords; e + market -> 100x72 m rectangular ring road round a lawn (landmarks inside the ring dropped); f + town rim (wavy edge 150 m from the market, non-main streets cut beyond it, main roads run on).
Files: x2_ablate.py (one file, runs B1 via b1.ts on scratch/oracle-in/X2-*.json); out/X2/{sheet.png, key.json, numbers.md}. Two runs: identical md5 on all three.

Numbers (numbers.md; mean fraction of the way from real p50 to our p50, 0 = real, 1 = ours):
| measure | a | b | c | d | e | f |
|---|---|---|---|---|---|---|
| len_total | .09 | .64 | .70 | .79 | .76 | .89 |
| foot_share | -.02 | .74 | .75 | .74 | .77 | .79 |
| faces_all_n | .17 | .76 | 1.03 | 1.03 | 1.02 | 1.04 |
| face_all_p50 | .07 | .58 | .79 | .65 | .99 | 1.16 |
| junctions_per_km | -.07 | .41 | .83 | .75 | .80 | .89 |
| stroke_mean_m | -.10 | .24 | .13 | .45 | .39 | .38 |
| junc_angle_near90 | .13 | .12 | .24 | -.59 | -.59 | -.66 |
Reading: b (footways) moves length, foot share and junction density most of the way; c (chords) finishes face count and junction density (1 to 4 closed faces per window left, like ours: 3); d (straightening) moves only stroke length and pushes junction angles past ours (too orthogonal, deg3 share overshoots); e, f add little on K0 (e fixes face size). a-to-b carries about 0.6 of the total K0 distance, c about 0.2.
Gallery: out/X2/sheet.png (key.json apart). What to judge: does the eye pick b, c, d or e panels as "generated"? Where the first reliable pick appears names the feature. Note A-style panels with lawn ring (e) and the rim (f) are easy to spot by eye regardless of K0.
Caveats: K0 here uses windows centred on the market of the panel (the K0 table also does, 600 m); faces nan when none closes. Step d's straight chords have no curvature, so it is harsher than ours in angle terms. Rim is a straight-ish cut, not a real town edge; the landmark drop in e changes more than the market. One window per town, no pool towns. Not tested by eye: Alexey's picks are pending.
Recommendation: use steps b and c as the pre-registered cue candidates for Y3 (footway/path network and short block-closing links; they carry most K0 distance), d as a secondary (curvature), e/f as known tells. Do not tune Y toward d: it overshoots angles. Promote: x2_ablate.py (drop_chords, straighten, ring_market, rim) as the degraded-control generator (step b is the X1/Y3 degraded control).

## Y0 — plot cadastre check

Question: does product burgage() expose plot boundaries (seams, rear lines, backland depth) the Y operators need?
Setup: real OSM streets of Ludlow (361 edges) and Alnwick (439), market at origin, era.to 1850, no reserved land, product burgage(); y0_cadastre.ts derives per plot, from the returned polygon only, frontage edge, rear line, depth, neighbours (collinear edge overlap, 0.3 m tol). Out: out/Y0/{cadastre.json, plots.png (Ludlow, 300 m window: red frontage, green rear, orange backland buildings), Alnwick.svg}. Two runs identical md5.
Numbers (Ludlow / Alnwick): plots 335 / 449; plots with a derived rear line 335 / 449 (every plot is a 4-vertex rectangle, no holes, so a "rear" edge always exists; 100% / 99.3% with rear >= half the frontage and depth >= 5 m); depth p50 40.9 / 36.7 m, p90 52.6 / 49.7 m; plots with backland buildings 141 / 138.
What the data shows: the rear line is geometrically there but is not a cadastre. (1) No seams: neighbouring plots on the same side sit with gaps (median 3.0 / 2.7 m, p90 11-14 m between frontage corners); 0 / 6 plots share any boundary with another plot. (2) Plots from different edges and sides overlap: 121 / 257 plots (36% / 57%) overlap another plot's area (shrunk 0.8, so real overlaps). (3) Rear lines clear of streets and other edges' plots only for 72% / 63%; the rest cross a street or land inside another edge's plot (visible in plots.png: strips from facing streets interpenetrate, rectangles run over lanes). Backland depth is the plot depth (fixed strip depth to the "spine", 37-41 m median), not a block-derived rear.
Not shown: pool towns, non-OSM (generated) armatures, plots after the era-phase amalgamation of a big town; whether the overlaps are harmless (plots are building-envelope placement areas, not a partition).
Recommendation: burgage() does not return a cadastre; Y operators (backland access, lane promotion at seams/rear lines) cannot read seams or block rears from it. Y1 should derive its own partition on the spike side (e.g. block faces from the street graph, then strips cut from each block face with a rear line where strips from opposite sides meet), using burgage() only for building placement. A product card would need: (a) plots clipped to block faces so they tile without overlap, (b) explicit frontage edge, rear line and neighbour ids on each plot, (c) shared seams (no inter-plot gaps).
Promote if chosen: y0_cadastre.ts (frontage/rear/depth/seam derivation and the overlap and clear-rear tests).
