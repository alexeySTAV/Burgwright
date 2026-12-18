# S-REF sources (images are NOT committed: ref/cache/ is gitignored; internal comparison only)

Fetched 2026-12-17 with a generic User-Agent, ~0.05 s between tile requests, once per tile (cached).
Transform (all sites): site frame (x east, y north, origin = market point) -> lon/lat with the same flat projection as
`make_sites.py` (`osm_to_graph.load_town`: kx = 111320 cos(lat0), ky = 110540, extract centre lat0/lon0, market offset), then
Web-Mercator tile pixels, nearest-neighbour resample to 0.5 m/px, window +-500 m (2000x2000 px). Grey = no tile / transparent.
Code: `fetch.py`, `warp.py`. Survey years below are from memory of the published series (not read from the tiles): verify by eye.

| site | source | layer (tile path) | survey | licence statement | coverage of 1 km window |
|---|---|---|---|---|---|
| Ludlow | NLS map-series tile bucket https://mapseries-tilesets.s3.amazonaws.com | `25_inch/Shrop_Derby/{z}/{x}/{y}.png` z18 | OS 25-inch 1st ed., Shropshire c. 1881-84 [K] | none in tile metadata; NLS says its out-of-copyright scans are free to view, no statement read here | 100 % |
| Shrewsbury | same | `25_inch/Shrop_Derby` z18 | same, c. 1881-84 [K] | same | 100 % |
| Salisbury | same | `town_england/Salisbury` z18 (1:500 town plan) | c. 1879 [K] | same | 97.8 % (2 of 132 tiles absent) |
| Stamford | same | `25_inch/lincolnshire` z18 | Lincolnshire 1st ed. c. 1886-90 [K] | same | 100 % |
| Totnes | same | `town_england/devon_towns` z18 (1:500) | c. 1880s [K] | same | 80.2 % (17 tiles absent; `25_inch/devon` would fill the gaps, not done) |
| York | same | `25_inch/yorkshire` z18 | Yorkshire 1st ed. c. 1850s-90s [K], not the 1852 1:500 plan | same | 100 % |
| Stein am Rhein | swisstopo WMTS https://wmts.geo.admin.ch, layer `ch.swisstopo.hiks-siegfried`, time 1890, EPSG:3857 z17 | Siegfriedkarte 1:25000 (buildings as black blocks, no plots) | edition 1890 (1880 and earlier returned empty tiles) | swisstopo open government data (attribution "swisstopo"); not re-read here | 100 % |
| Cesky Krumlov, Kutna Hora, Prachatice, Tabor | NPU `geoportal.npu.cz/arcgis/rest/services/Polohopisy/StabKat/MapServer` | stable cadastre | c. 1826-43 | "Token Required" (HTTP 499 JSON error) on the service; the folder listing no longer shows StabKat | **none: access refused** |

Notes
- The NLS web pages (maps.nls.uk) answer automated requests with an AWS WAF "Human Verification" page. The tile bucket is a separate public S3 host
  that serves the same georeferenced XYZ tiles (y not flipped) and allows bucket listing; I used only that, no WAF bypass.
- Czech: the CUZK Archiv viewer (ags.cuzk.gov.cz/archiv) uses an anonymous GenerateToken service. I did not call it: a token-gated service
  is a refusal of automated access per the card. Needs Alexey's call (see FINDINGS).
- Pool towns: none fetched.

## S-DEM: Copernicus GLO-30 (fetched 2026-12-17)
Source: Copernicus DEM GLO-30 (COG tiles, public AWS bucket `copernicus-dem-30m`, `Copernicus_DSM_COG_10_<N|S>dd_00_<E|W>ddd_00_DEM`), generic User-Agent, one request per tile, cached in `ref/cache/dem/tiles/` (gitignored).
Attribution: "Contains modified Copernicus data (2021), produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." The derived grids `ref/cache/dem/<site>.bin` are committed (Alexey 2026-12-18, amendment 58 doc fix, so CI reads the same inputs); tiles and hillshades are not. The attribution above applies to them.
Transform: site frame (same flat projection as S-REF `site_geo`; York via the York-wide extract) -> lon/lat; bilinear sample of the 30 m surface (DSM: includes buildings and trees) onto an 8 m grid, +-800 m, 201x201 (`ref/dem.py`, own TIFF decoder). Heights are metres above EGM2008.
Pool sites: only their site JSON (water, entries) read, plus the OSM extract's frame origin to place the box.
Output: `ref/cache/dem/<site>.bin` (float32 LE, row-major, row j = y -800+8j, col i = x -800+8i), `ref/cache/dem/<site>.png` (gitignored); committed `ref/dem_index.json`.
