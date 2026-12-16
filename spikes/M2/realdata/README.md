# Real-town data (M2, society-sim)

Raw input and reference data only, copied 2026-12-16 from the archived branch `fabric-restart`
(spike M2/restart R0, research R-POP). No generation approach comes with it (Alexey: copy the data).

- `sites/` — 11 development sites (terrain, water, entry roads, crossings, 1930 population). Contract: `sites/README.md`.
- `pool/` — 4 held-out sites (Beverley, Freistadt, Richmond, Telč); `pool/real/` their real OSM street and
  building fabrics (3 windows each). Simulations and calibration agents must not read `pool/`; it is judging material.
- `make_sites.py`, `real_fabric.py` — how the above were built (their OSM extracts lived in scratch/, not kept).
- `render.py` — one renderer for real and generated fabrics (same style, same scale).
- Populations c. 1800 (and c. 1500 where found): `docs/research/organic-era-populations.md`.
