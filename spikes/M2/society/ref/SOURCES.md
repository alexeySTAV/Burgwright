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
