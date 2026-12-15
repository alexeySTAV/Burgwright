# K0 findings: morphometrics, real vs ours (measure only)

Question: do the reviewers' unmeasured claims (street length per area, footway share, junction/block variety) hold?
Method: 600 m window centred on the market; 15 usable C1 towns (OSM, sidewalks/driveways already excluded by osm_to_graph) vs the 5 S1 product graphs (town, walled-town, river-town, W2c, F3c). Graph by 0.2 m coordinate snapping, clipped to window, faces by half-edge walk (faces touching the edge dropped). Table: out/K0/table.md and .csv; strips: out/K0/plots.png (blue = real, red = ours). Two runs identical md5 (table.md 6c8b12f9, table.csv 3649bb59).

Real range (min-max, p50) vs ours (p50):
- Street length m/ha: total 222-511 (320) vs 131 (0.41x); vehicular 40-284 (186) vs 131 (in range, 0.70x); major roads 36 vs 2.6 (0.07x).
- Footway/path/pedestrian share of length: 0.27-0.89 (0.40) vs 0.00 (ours has none).
- Faces (closed blocks, all classes): count 30-128 (51) vs 3 (0.06x); p50 375-2298 m2 (1078) vs 6358 (5.9x); p10 12-335 vs 3606; CV 1.24-2.45 vs 0.39.
- Degree shares: deg3 0.11-0.25 (0.18) vs 0.05; deg2 0.61-0.84 vs 0.87; deg4 in range; dead ends/km 2.5-10.2 (6.6) vs 6.4 (matches).
- Junctions per km 11-21 (14.6) vs 5.7 (0.39x).
- Junction angle SD 40-47 (42) vs 41 (matches); share within 90+-15 deg: 0.35-0.57 vs 0.66 (ours too orthogonal); p10 angle 54-82 vs 83.
- Mean straight stroke (pairs <30 deg deflection): 38-69 m (53) vs 104 (2.0x); length-weighted 144-253 (191) vs 188 (matches).

Three measures furthest out: (1) block count and size (faces_all_n 0.06x, p50 5.9x, CV 0.23x); (2) footway/path share (0 vs 0.40); (3) junction density (0.39x per km, deg3 share 0.27x), with total street length per ha (0.41x) closely tied.
Matches: dead ends/km, junction-angle SD, length-weighted stroke length. Reviewers' claims confirmed for footways, junction and block variety, and total length; vehicular length alone is not far out.

Caveats: ours has only 1-13 closed faces per graph (tree-like, so face quantiles are noisy and S1 graphs are partly sparse at the window edge); S1 graphs carry only 3 classes (no major roads except 2); OSM footways include informal paths, so not all are product-relevant; no bridge/tunnel noding; real faces include unnoded crossings. Real face p10 values near 12 m2 are sliver artefacts.
Triage for K1/L1: the gap is mesh density (more junctions, many smaller blocks, a pedestrian layer), not angle spread or dead-end rate.
Files: k0_measure.py (only code). Not promoted by default.
