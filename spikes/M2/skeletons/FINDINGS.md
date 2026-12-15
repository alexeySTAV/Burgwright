# K1a findings: skeleton format, fitter, linear market street

Question: does the format + fitter work: one hand-drafted plan type, four era stages, fitted to 3 sites, valid StreetInputs?
Answer: yes. Sheet: `out/K1/linear-market.png` (rows = town / walled-town / river-town s0, columns = skeleton + 1250/1600/1850/1930, 600 m windows; red = edge new since previous column).

Format: `types/linear-market.json` (edges with cls, since, until, widenedAt; anchors; optional groups; vertices `[x,y]` or `[x,y,"anchor"]`).
Fitter (`fit.ts`): spine = the two leaf routes of the product street graph with the widest bearing separation, extended straight to 450 m,
Chaikin + moving-average smoothed; skeleton (x,y) maps to spine arclength x and normal offset y (a smooth curvilinear warp, no separate similarity step);
orientation (flip x/y) chosen to minimise church/castle residual; church and castle anchors then pull nearby vertices (Gaussian) or pinned vertices fully;
free vertices are bent away from water (10 m) and landmark footprints (5 m); edges are cut where they touch water; crossings drop the later/lower-class edge;
pieces not connected to the market are dropped. Optional groups switch off by hash (p 0.25; castle group needs a castle).

Numbers (all from out/K1/linear-market/report.json)
- Hard validity on all 12 StreetInputs: planar issues 0, nothing on water 0, era nesting violations 0, two runs identical md5 (896ca52b... over all inputs).
- Edges / length m per era 1250, 1600, 1850, 1930: town 17/1087, 30/2208, 37/2857, 38/3411; walled-town 18/1401, 29/2459, 36/3242, 35/3180 (courtS `until` 1930);
  river-town 15/943, 28/1980, 33/2453, 34/2783.
- Fit residual (m, mapped skeleton anchor vs site feature before the pull): church 20 / 159 / 32; castle (walled only) 244; market 0 by construction.
  Real route support at gate:W / gate:E: town 140/450, walled 172/450, river 333/450; the rest is straight extrapolation (310, 278, 117 m).
- Drops: town 1 (backNE.b vs infillN); walled 2 (backNW.a crosses main, churchSt crosses market); river-town: east gate end (mE.c-d), subE1/2, part of infillS are
  cut off by the river (the main road ends at the bank; no bridge, that is K1b's bridge-town).
- Optional groups fired: town/river all but castle; walled all but infill-N/S.

What the sheet shows: the market spindle and a believable main street with back lanes, market-corner streets and the church close read as a plan;
stages add streets where frontage exists. Weak: walled-town church is 159 m from where the skeleton wants it, so the close is stretched and churchSt was dropped
(the close floats in 1250); infill loops are blobby and read as arbitrary ring roads (1930); lane spacing is regular (ladder-like parallel back lanes);
the main street runs out to gates with no side lanes beyond 1600 except the suburb pair; the river-town spine ends at the bank.

Not shown: burgage fill (plots/buildings), real gates and walls, the site's own townhall/hospital landmarks (only church, castle, water are emitted),
choice of orientation by anything but church/castle, bridge handling. Era filtering is done in fit.ts (34e fields emitted anyway).

Recommendation: promote the format and fitter; the spine-warp idea is the load-bearing part. Before K1b fix: church placement (use a church-side lane
without hard pins when the residual is > 100 m), irregular lane offsets, infill shape. Files worth promoting if chosen: `skeleton.ts`, `fit.ts`, `types/linear-market.json`.
Probes in scratch/ (gitignored) not committed.
