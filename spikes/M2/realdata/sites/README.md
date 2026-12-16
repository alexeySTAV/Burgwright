# Site and fabric contracts (R0)

All coordinates are metres in a local frame: x east, y north. No terrain. Angles are degrees clockwise from north.

## Site: `sites/<town>.json`
| field | type | meaning |
|---|---|---|
| `name` | string | town |
| `frame` | string | prose; origin = the real market point (town centre). The market itself is NOT given |
| `population` | int | approx. 1930 population (recalled, +-25 %, unverified; see `population_source`) |
| `built_extent_1930` | `{polygon:[[x,y]..], area_m2, radius_m, source}` | proxy for the 1930 built extent: dense present-day OSM building fabric, convex hull. `radius_m` = equal-area radius. Weak: saturates near 450-560 m for every town whatever the population |
| `ring_radius_m` | m | circle around the origin where entries sit: min(1.5 x `radius_m`, distance to the nearest edge of the OSM extract - 10 m). Usually < 1.5 x because the extracts are only 1.1-1.5 km wide |
| `entries[]` | `{point:[x,y], bearing_deg, class:'main'|'street'}` | a real approach road crossing the ring. `bearing_deg` = direction of travel into town. `main` = OSM primary/secondary/trunk, `street` = tertiary. Ordered by angle around the ring |
| `crossings[]` | `{kind:'bridge'|'ford', point, bearing_deg, road_class:'main'|'street'|'lane'|null, length_m}` | where a real (non-path) road crosses water, inside the ring. Bridge = midpoint of the OSM bridge way; `bearing_deg` is the way direction mod 180. Fords from OSM nodes have null class/bearing. Hints, not obligations |
| `water.rivers[]` | `{pl:[[x,y]..], width, kind:'river'|'canal'|'stream'}` | centre lines; width is a default per kind (10 / 6 / 2.5 m), not measured |
| `water.polygons[]` | `{ring:[[x,y]..], holes:[[[x,y]..]..]}` | water bodies and riverbanks (OSM natural=water, riverbank, reservoir) with their real shoreline; where a river has a polygon it also has a centre line, draw both |
| `osm_source`, `held_out` | | provenance; `held_out` only in `pool/` |

Real streets, buildings and landmarks are deliberately absent. Water and entries are spike-only OSM inputs (c) OpenStreetMap contributors (ODbL).
York uses a wider 1.5 km re-fetch (the C1 extract was 660 m square); the frame origin is the York market point.

## Fabric (generator output): `fabric.json`
Written with `node <contender>/gen.ts --site <site.json> --seed <n> --out <fabric.json>`; deterministic.
| field | type | meaning |
|---|---|---|
| `site`, `seed`, `generator` | | echo |
| `water` | as in the site | pass the site's `water` through unchanged (the renderer reads it from here) |
| `streets[]` | `{id, class:'main'|'street'|'lane'|'path', width (m), pl:[[x,y]..]}` | one polyline per street segment; render width falls back to 8.5/6.5/3.5/2.0 by class when `width` is absent |
| `markets[]` | `{poly:[[x,y]..]}` | market place polygons (drawn as market land under the streets). The window centres on the first one's centroid |
| `plots[]` | `{poly}` (optional) | not drawn |
| `buildings[]` | `{poly:[[x,y]..], kind:'house'|'church'|'castle'|'civic'|'other'}` | church and castle are drawn in the landmark style, all others as houses |
| `view_centre` | `[x,y]` (optional) | overrides the window centre (used by real fabrics) |

## Tools
`render.py fabric.json panel.png [--scale s] [--label L]`: 600 m window, same style for real and generated. `make_sites.py` writes the sites.
`real_fabric.py` (judging material, writes `pool/real/*.fabric.json`, contenders must not read `pool/`).
