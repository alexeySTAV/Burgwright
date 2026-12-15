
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

## X1 — lineup repair: fill the window, market as widening

Question: with size, rim and market ring removed, is our fabric still picked? Sheets (blind, shuffled, key apart): out/X1/size.png (A, 11 panels) and out/X1/crop.png (B, 12 panels); each panel full render beside its street-only render (primed letter). Key: out/X1/key.json. Numbers: out/X1/numbers.md (names kinds; open after Alexey's picks). Alexey writes picks + cue per pick first.
- Sheet A (size): 6 product land-first towns (`town` preset, P 15/18/21/24/27/30k, seeds s0-s5, era.to 1930, product burgage(), 600 m window on the main market), 4 controls (pool real streets + B1: Beverley-P1, Richmond-P2, Telc-P1, Freistadt-P1), 1 degraded (Telc-P2, paths/footways dropped by me; X2 not used). Removes the size confound (towns were 10-20% built cover and sparse) and the rim: gen cover 0.14-0.24 of window vs controls 0.09-0.14; hull fill 0.80-0.995 (controls 0.82-0.87). Note gen is now denser than the B1 controls, so size over-corrects on cover.
- Sheet B (crop): S1's 5 gen panels + product town s1 and walled-town s1 (B1 buildings, default presets P 4-6k) = 7 gen, 4 controls (Beverley-P2, Richmond-P1, Telc-P3, Freistadt-P2), 1 degraded (Freistadt-P3), each masked to the buffered convex hull of its buildings (white outside). Removes the rim/void confound only; size is not removed: gen hull fill is 0.40-0.77 (controls 0.87-1.0), so the gen crops are visibly smaller blobs and the mask outline itself is a possible tell (small blob = ours). Cover of hull: gen 0.11-0.24, controls 0.07-0.18.
- Market on every gen panel (both sheets): plaza ring edges not drawn, market polygon drawn as street area. It reads as a bare rectangular paved place hanging off the streets, not a true widening of a through route (no through route is routed into it). Real panels keep theirs.
- Pool windows: 10 distinct (5 per sheet, none twice in a sheet). Controls show B1 buildings, not real ones; cover 0.09-0.18 is below the real windows' catalogue cover (0.19-0.29), B1's known thinness.
- Determinism: two renders identical md5 (all 4 files); one product town regenerated (json + buildings) identical md5; b1 on a control identical.
- Couldn't show: whether gen-vs-control difference is a street cue or the bare place and long straight ring/radial runs (street-only column helps). Pool real-only features (water, castle ring in Freistadt/Richmond, round squares) appear in controls but not in gen panels, a leak I did not crop. P 20-30k towns hit the 3 km frame edge east of the market; the window sits at the core so it is unaffected. Gen towns take 60-100 s each.
- Recommendation: use the size sheet (A) as the main judgement, since it removes size and rim without an outline tell; if A is picked on fabric cues, the crop sheet adds nothing; if A passes but B fails, the shape of the mask is the tell. For later sheets: crop is the only option for small default-preset towns; for P 20k+ use size.
- Files: spikes/M2/cogrowth/x1_sheets.ts (promote the product Settlement to lineup-window extraction), spikes/M2/oracle/lineup.py (X1 branch, widen/hull flags, spike only).
