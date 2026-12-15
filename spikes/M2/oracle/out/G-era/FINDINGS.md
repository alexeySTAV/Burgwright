# G-era: era sheet for the burgage module (product 34c, 96f26c5)

Question: does burgage() density by era.to look right by eye (CP-G-M2-era)?
Sheet: out/G-era/era.png. Rows: product town s0, walled-town s0 (34a adapter, reserved land + landmarks from s1_adapter); columns era.to 1250 / 1600 / 1850 / 1930; 600 m windows on the market. Reference R: York-1 (fragment-source town, not the pool; OSM today).
Inputs: whole-town StreetInput (rank breaks from the whole graph), era.from 1100, stream seed "s0". No O2b input.

Numbers (buildings with footprint fully in the 600 m crop; built cover = footprint area / 360 000 m2):
 town:        1250 131 bld, cover 3.0%; 1600 210, 7.6%; 1850 190, 10.1%; 1930 219, 7.5%
 walled-town: 1250 162 bld, cover 3.2%; 1600 261, 8.4%; 1850 215, 11.0%; 1930 263, 8.1%
 Phase is uniform per panel (all institutive / repletive / climax / recessive): the dR=50 y per-rank spread never splits a panel at these four years.

What the gallery shows:
- Monotone rise to 1850 and a fall at 1930 as specified, but the whole range is thin: peak cover ~10% of the window, York reference is visibly 5-8x denser (continuous street walls, big blocks).
- 1250 is sparse ribbons along streets; 1600 adds rear ranges; 1850 gives long strip plots and big blocks near the market and on the main road; 1930 is back to small scattered houses (it reads like 1600, not a Victorian town).
- The market square is bare in every era: few or no buildings on its frame, although rank 0 should be continuous and first. Probably the plaza edge sits inside the reserved market polygon so frontage is rejected (counts.rejectedOnReserved not checked here).
- Large parts of the window have no fronted street at all (the walled-town's inner ring road, most paths and some lanes), so density is limited by fronting, not by phase.

Not shown: other seeds, river-town, other y1/y2/y3 values, whether the 1850 -> 1930 drop belongs on a 1930 sheet (the doc says recessive falls back to the B1/OSM calibration, which is what we see).
Recommendation for CP-G-M2-era: era ordering is right, density level is too low for 1850 and 1930; look at the empty market frame and unfronted streets first (a wiring or input issue, not a constants issue), then raise climax cover. Y1..Y3 need no change to be judged at these four years.
Files worth promoting: spikes/M2/oracle/era_sheet.ts (generates the sheet inputs), the G-era branch of lineup.py.
