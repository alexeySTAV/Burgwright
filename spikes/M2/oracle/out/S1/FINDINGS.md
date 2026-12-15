# S1 findings: B1 on our generated streets, blind lineup

Question: once the buildings are B1's, does our street generation read as real? Sheet: out/S1/lineup.png (seed 11), unblinded out/S1/pairs.png, key and per-panel measures in key.json only (letters are not given here).

## Setup
- 5 gen panels, 600 x 600 m windows centred on each generator's main market (street runs clipped to +-450 m): product `town` s0, `walled-town` s0 (walled preset used as asked), `river-town` s0, W2c town-s0, F3c town-s0. Every product town covers the window (residential lot area 31-57% of it), so no seed or preset substitution was needed.
- Real panels: B0's catalogue has only 6 real windows and B1/B2 used all of them, so none is unused. The sheet shows B1's three (sheet 1) windows, as the card allows. Alexey has seen them on the B1 sheet.
- B1 run unchanged: b1.ts only changed to take the panel ids from argv (constants, rules untouched). 0.1 s per panel (limit 30 s). Two runs: identical md5 (lineup.png c02c9675, key.json 5a660368, pairs.png 7a8b481f). Hard validity: 0 houses of 1408 on reserved land or landmarks.

## Street interface (the adapter, s1_adapter.ts)
- Class mapping (product streetEdges.class -> B1 cls / OSM class): highway -> main / secondary; street -> street / residential; lane -> lane / service. Edges with tags.role "plaza" (the market square outline) are dropped: the market district is reserved land instead. Bridges stay as ordinary streets (water is reserved). No footway or path class exists in the product, so B1's footway/path rules never fire on product panels.
- Market = main market landmark position (demand origin). Reserved land: water areas, market district polygon, churchyards (religious lots), open lots as green, yard lots as yard, castle footprint as castle, town wall as a 3.5 m line (castle colour). Landmarks: church, town hall, hospital, almshouse footprints (those with footprints only).
- W2c and F3c graphs carry no landmarks or reserved land: both received the market district, church yard, church and town hall copied from product town s0 (same frame, market at the origin). That is invented input; their street classes were taken as given (main/street/lane).

## What was missing / observations (numbers in key.json)
- B1 needs per-edge demand rank (it uses graph distance from the market over shared vertices) and the OSM-class shares; the product graph has both (long polylines, shared nodes). It lacks: footway/path edges, street names/roles are unused, no block or back-lane geometry (B1 has none either), no land value (B1 ignores lots entirely: the product lots, blocks and buildings are not used).
- Built cover of block land: product panels are visibly sparse (cover about 0.08-0.12, 170-230 buildings) against 0.16-0.23 for W2c/F3c and 0.25-0.45 for the real windows. The product streets are few and long with large empty interiors, so B1 has little frontage to fill; the street network density, not the house shapes, is what the gallery shows.
- Footprint quantiles and no-frontage shares are in the B1 band for all five gen panels (p50 84-94 m2, no-frontage 0.33-0.54).

## Not shown / recommendation
- Whether it passes is Alexey's call per the lineup protocol (CP-A-M2-3). The prototype cannot show the effect of synthesised landmarks on W2c/F3c, nor the real windows being familiar from the B1 sheet.
- If the product streets are named, the cue is most likely network sparsity and tree-like layout with empty interior blocks; fabric density, not B1, would be the fix.
- Promote: s1_adapter.ts (class mapping, reserved-land and landmark extraction) as the street interface sketch; lineup.py S1 branch is spike-only.
