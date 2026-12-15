# O2b placement

Question: can O2a fragments be placed along our routes/market/water/reserved land and come out as a valid StreetInput (doc 6.5.9), with low trimming?

Method (o2_place.ts, o2_geom.ts, o2_prod.ts): product town (o2_prod.ts = s1_adapter extraction for town s0/s1/s2, walled-town s0, river-town s0; market at origin, 450 m window).
Lattice of 125 m slots round the market; a slot is filled if the product has >= 30 m of street in it and < 70% is reserved. Role per slot: ribbon (<= 150 m from market),
river (>= 5% water or water in reach), main (>= 40 m of product highway), edge (> 0.75 x max radius), else back-lane. Each slot takes one fragment from the role's pool (tiers: role label, then looser measures).
Rigid fit: rotation aligns the fragment's main (or street, or water-axis) bearing to the product's, translation pins the fragment's main line / water centroid onto the route / bank (<= 35 m).
Smooth warp (5 m sine field) on all vertices. Fragment clipped to its slot square. Top-6 (+8 widened) candidates are simulated; the least trimmed wins. Trim = cut at water, market, castle, yard/green, landmark footprints; pieces < 2 m dropped (sliver).
Seams: degree-1 slot-boundary ends snap to a vertex of another fragment within 15 m, else to an edge within 15 m, else stay stubs. Market boundary ring added as class `market`; trim ends on it snap to the ring. Then planarize (split at crossings/T-touches).
Variants: mixed (11 towns) and regional (town-s0, s2, river: English; town-s1, walled: continental). Caps: no source > 40% of slots when picking.

Numbers (stats.json). Time 0.03-0.21 s per town (limit 60 s). Two runs: 10 identical md5. Independent check: 0 crossings, 0 vertex-on-edge in all 10.
town-variant: slots; trimmed share (ex-sliver); seam ends / snapped vertex+edge / stubs; sources; max source share
- town-s0 mixed 15; 3.5% (2.3); 57/24/33; 11; 0.13. regional 15; 2.1% (1.0); 68/25/43; 6; 0.20
- town-s1 mixed 14; 1.3% (0.7); 68/25/43; 10; 0.14. regional 14; 2.3% (1.3); 56/20/36; 5; 0.29
- town-s2 mixed 16; 2.6% (1.7); 54/18/36; 11; 0.13. regional 16; 2.7% (1.6); 61/14/47; 6; 0.19
- walled-town-s0 mixed 22; 2.7% (2.0); 84/19/65; 11; 0.14. regional 22; 3.6% (2.9); 92/35/57; 5; 0.23
- river-town-s0 mixed 28; 10.7% (10.0); 96/32/64; 11; 0.11. regional 28; 11.3% (10.2); 86/26/60; 6; 0.18
Kill (> 20% trimmed): not hit, worst 11.3% (river: water 735 m). Trim causes are mostly market, water, reserved; "another fragment" trim is 0 by construction (slots disjoint; 0-2 crossings after warp, split not trimmed).
Seams: 24-35% of seam ends snapped (all but 4 to a vertex); 65-76% stay stubs. Networks are fragmentary: 49-97 connected components per town, 183-312 dead ends.
Not counted as trim: the loss from clipping a rotated 125 m fragment to its square slot (up to ~20% of fragment area at 45 deg).
Fragments per town by source: mixed uses 10-11 of 11 towns (1-3 each); regional 5-6. Max share 0.11-0.29 (< 0.5). Unused: none reused (reuse 0). Per-fragment log in placed.json.
Back-lane slots: 2-3 on the small towns, 9 walled, 8 river. 53 of 55 filled by back-lane-labelled fragments; the 2 exceptions are walled-town regional (continental has few back-lane fragments), filled by tier 1 (lane share >= 0.2, no main). Role pools never ran dry; reuse never needed.
Gallery: out/O2b/<town>.png (mixed left, regional right; streets, market red, water blue, landmarks grey; .svg alongside).

What it shows: streets are real OSM geometry and valid input, but the town reads as patches: seams rarely match, many stubs, large gaps (slots only where the product has streets), no continuous through-street. The product's own highway is only matched by bearing and a <= 35 m shift of a 125 m patch.
Not shown: whether burgage() / a lineup judge accepts this (O2c, B1 run). Planted-grid label unused. No fixed-width quarter/radial ring logic.
Recommendation: placement is cheap (< 0.25 s), valid, low trim, so O2c can go ahead on these 10 files; if the lineup flags fragmentation, the next lever is seam matching (choose the neighbour fragment by end positions) and filling slots without product streets, not trim.
Promote if chosen: o2_geom.ts (clip/cut/planarize), o2_place.ts (slot roles, fit, snap), o2_prod.ts.
