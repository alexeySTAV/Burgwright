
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
