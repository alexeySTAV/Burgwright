# Dated fixed assets per site (S11b, amendment 60)

Question: per dev/pool site, which castle/burh/minster/abbey/bridge predates or founded the town: kind, date (first record), position, source. "none" is an answer. No market positions.

Method and limits: docs/research/thirdparty/ holds only procedural-generation papers (nothing on these towns). Facts come from English Wikipedia articles (read 2026-12-20, via fetch tool, so only the parts of long pages that the tool read); coordinates are Wikipedia's (WGS84). No OSM ids were retrieved (no OSM access in this run); the orchestrator can snap each position to an OSM object in the existing scratch/osm-ref/*.osm. site JSON `box_center` is in local metres, not lat/lon, so no conversion was done here. Uncertainty radius = r (m) where the position is only the town/area point or where the structure is lost.

Pool sites found: Beverley, Richmond, Telc, Freistadt (spikes/M2/realdata/pool/).

## Answer table

Legend: T = predates the town, F = founded/co-founded the town. Dates are "first record or founding as stated by the source".

| Site | Asset | Kind | Date | T/F | lat, lon (r) | Source |
|---|---|---|---|---|---|---|
| Cesky Krumlov | Castle | castle | shortly before 1250; first written mention 1253 | F | 48.8125, 14.3153 (r~50) | en.wiki Cesky Krumlov Castle, Cesky Krumlov |
| Cesky Krumlov | Lazebnicky most (Latran-Old Town) | bridge | present form c.1834; earlier bridge undated | - | not retrieved | en.wiki Cesky Krumlov (do not use; no early date) |
| Kutna Hora | Sedlec Abbey (Cistercian) | abbey | 1142 (first Cistercian house in Bohemia; its silver drew the settlers) | T | 49.9598, 15.2899 (r~100) | en.wiki Kutna Hora, Sedlec Abbey |
| Kutna Hora | Malin gord + Romanesque St Stephen | gord/church | early medieval; undated | T | not retrieved (town area ~49.95, 15.27, r 800) | en.wiki Kutna Hora (weak) |
| Kutna Hora | Italian Court | royal mint/fort | 1260-1300 | T/F | not retrieved | en.wiki Kutna Hora (town first mentioned 1289) |
| Ludlow | Ludlow Castle (Dinham) | castle | c.1075, Roger de Lacy; town planned after it | F | 52.3672, -2.7230 (r~50) | en.wiki Ludlow, Ludlow Castle |
| Ludlow | Ludford Bridge | bridge | replaced a ford; date not stated (12th c. maker Josce de Dinan, "possibly") | - | not retrieved | en.wiki Ludlow (weak, undated) |
| Prachatice | none supported | - | Old settlement at Stare Prachatice (9th-10th c., probably) moved c.1300; 1312 first "town"; St James church first mentioned 1359 | - | Stare Prachatice not located | en.wiki Prachatice |
| Salisbury | Old Sarum castle (motte+bailey) and cathedral (consecrated 5 Apr 1092) | castle, cathedral | castle by 1070; cathedral 1092 | T (of New Sarum) | 51.0933, -1.8047 (r~100) | en.wiki Salisbury, Old Sarum |
| Salisbury | Salisbury Cathedral | cathedral | move 1220, works from 1221; city laid out on grid with it | F | 51.0647, -1.7975 (r~30) | en.wiki Salisbury, Salisbury Cathedral |
| Salisbury | Harnham Bridge | bridge | c.13th c. (UNVERIFIED, recalled; source page 404) | F? | not retrieved | needs a check |
| Shrewsbury | Shrewsbury Castle | castle | c.1074, Roger de Montgomery (site possibly fortified pre-Conquest; ditch found) | T of Norman town | 52.7111, -2.7494 (r~50) | en.wiki Shrewsbury, Shrewsbury Castle |
| Shrewsbury | Shrewsbury Abbey | abbey | 1083, Roger de Montgomery | T/F | 52.7075, -2.7442 (r~50) | en.wiki Shrewsbury, Shrewsbury Abbey |
| Shrewsbury | English Bridge | bridge | "since at least Norman times" (site, undated); present 1926 | T | 52.7066, -2.7476 (r~30) | en.wiki English Bridge |
| Shrewsbury | Welsh Bridge | bridge | date not retrieved | - | 52.7100, -2.7578 (r~30) | en.wiki Welsh Bridge (position only) |
| Shrewsbury | St Chad's first church / Edgar's collegiate St Alkmund's | minster-like | Offa 778 (sources "link"); Edgar (10th c.) | T | not located | en.wiki Shrewsbury (weak) |
| Stamford | Burh/Danish borough | burh | borough 972 (Edgar); Danish settlement at the river crossing | T | 52.6539, -0.4828 (town point, r~500) | en.wiki Stamford |
| Stamford | Norman castle (St Peter's Hill / Castle Dyke), demolished c.1484 | castle | c.1075 | T | not retrieved; site St Peter's Hill, r~150 | en.wiki Stamford |
| Stamford | St Leonard's Priory | priory | established by 1082, possibly 7th c. | T | 52.6541, -0.4656 (r~50) | en.wiki Stamford, St Leonard's Priory |
| Stamford | Town bridge over Welland | bridge | date not stated (Romans forded W of town) | - | not retrieved | en.wiki Stamford |
| Stein am Rhein | St Georgen abbey (Benedictine) | abbey | moved from Hohentwiel c.1007 by Henry II to the then fishing village | T of town | not retrieved (town 47.6667, 8.85, r~300) | en.wiki Stein am Rhein |
| Stein am Rhein | Hohenklingen castle | castle | date not stated by page | - | 47.6667, 8.8583 (r~100); above the town | en.wiki Hohenklingen Castle |
| Tabor | Hradiste gord | gord | c.1270, destroyed 1276 | T (short-lived) | not located | en.wiki Tabor |
| Tabor | Kotnov castle | castle | probably late 13th c.; first documented 1370 | T of 1420 town | not retrieved (town 49.4144, 14.6578, r~600) | en.wiki Tabor |
| Totnes | Saxon burh | burh | 907, Edward the Elder | T | 50.432, -3.684 (town point, r~300) | en.wiki Totnes |
| Totnes | Totnes Castle (motte) | castle | William I's reign, probably Juhel | T | 50.4321, -3.6910 (r~30) | en.wiki Totnes, Totnes Castle |
| Totnes | Totnes Priory (Benedictine) | priory | 1088 | T | 50.4319, -3.6878 (r~50) | en.wiki Totnes, Totnes Priory |
| Totnes | First stone bridge (earlier wooden, undated) | bridge | probably early 13th c.; foundations just upstream of 1826-28 Totnes Bridge | - | not retrieved | en.wiki Totnes |
| York | Roman fortress Eboracum | fortress | AD 71; HQ under the Minster | T | 53.9619, -1.0819 (r~150) | en.wiki York |
| York | First minster | minster | 627 (wooden, stone later by Oswald) | T | 53.9619, -1.0819 (r~100) | en.wiki York; York Minster |
| York | York Castle (Clifford's Tower motte) | castle | 1068; second castle (Baile Hill) 1069 | T of later town | 53.9558, -1.0800 (r~50) | en.wiki Clifford's Tower, York |
| York | Ouse Bridge | bridge | earliest dated record 1154 (collapse); Roman and Viking bridges undated | T | 53.9448, -1.0821 (r~30) | en.wiki Ouse Bridge, York |
| Beverley (pool) | Church of St John / minster | minster | 7th c. (John of Beverley), abandoned c.850s, refounded later; present Minster begun 1220 | F | 53.8392, -0.4247 (r~50) | en.wiki Beverley, Beverley Minster |
| Beverley (pool) | castle/bridge | - | none in the record read | - | - | en.wiki Beverley |
| Richmond (pool) | Richmond Castle | castle | 1071 founded by Alan Rufus, completed 1086; town grew within/below it | F | 54.4017, -1.7376 (r~50) | en.wiki Richmond, N Yorks; Richmond Castle |
| Richmond (pool) | Easby Abbey (Premonstratensian) | abbey | founding date not retrieved (12th c., recalled, unverified) | later | 54.3978, -1.7169 (r~50) | en.wiki Easby Abbey |
| Telc (pool) | Church of the Holy Spirit (late Romanesque tower) | church | early 13th c. | T (first record of town 1335) | not retrieved (town 49.1842, 15.4528, r~400) | en.wiki Telc |
| Telc (pool) | castle | castle | mid-14th c. Gothic; (legend of 1099 town founding is undocumented) | after | not retrieved | en.wiki Telc |
| Freistadt (pool) | Schloss Freistadt | castle | 14th c.; town founded before 1220, name first 1241 | after (not predating) | 48.5125, 14.5064 (r~30) | en.wiki Freistadt |
| Freistadt (pool) | predating structure | - | none | - | - | en.wiki Freistadt |

## Reading for the sim (suggested, orchestrator decides)

Strongest usable (dated, positioned, predates or founded): Cesky Krumlov castle (c.1250), Ludlow castle (c.1075), Richmond castle (1071), Shrewsbury castle (1074) and abbey (1083), Salisbury cathedral (1220, and Old Sarum off-site), York minster/fortress/castle/Ouse Bridge, Totnes burh/castle/priory, Stamford St Leonard's priory, Beverley minster, Kutna Hora Sedlec Abbey (1142, about 1.5 km from the town point; likely outside the 2.2-3.4 km boxes' core).
"None": Prachatice, Freistadt (castle postdates the town). Weak or unlocated: Tabor Kotnov, Stein am Rhein St Georgen (abbey position not retrieved; likely under the town church, standard knowledge, unverified), Telc church.

## Open uncertainties

- No OSM ids retrieved; positions are Wikipedia (point) coordinates, often a monument centroid; snap to OSM objects in scratch/osm-ref.
- Wikipedia dates are secondary; "castle c.1075" etc. are founding estimates, not first record (first documentary record is later for most, e.g. Ludlow name "before 1138").
- Fetch tool truncated long pages (York, Shrewsbury, Stamford, Totnes, Salisbury read first 100k chars of 140-250k); later sections (bridges) may hold more.
- Harnham Bridge, Welsh Bridge, Stamford bridge, Ludford Bridge, Easby Abbey founding: undated or unverified.
- Salisbury cathedral and Beverley Minster are the town-founding structures, so the "exists from its date" rule means the town and structure coincide.

## Sources (all read 2026-12-20)

- https://en.wikipedia.org/wiki/Stamford,_Lincolnshire
- https://en.wikipedia.org/wiki/Stein_am_Rhein
- https://en.wikipedia.org/wiki/Tábor
- https://en.wikipedia.org/wiki/Prachatice
- https://en.wikipedia.org/wiki/Kutná_Hora
- https://en.wikipedia.org/wiki/Český_Krumlov
- https://en.wikipedia.org/wiki/Totnes
- https://en.wikipedia.org/wiki/Freistadt
- https://en.wikipedia.org/wiki/Telč
- https://en.wikipedia.org/wiki/Shrewsbury
- https://en.wikipedia.org/wiki/York
- https://en.wikipedia.org/wiki/Ludlow
- https://en.wikipedia.org/wiki/Richmond,_North_Yorkshire
- https://en.wikipedia.org/wiki/Beverley
- https://en.wikipedia.org/wiki/Salisbury
- https://en.wikipedia.org/wiki/English_Bridge
- https://en.wikipedia.org/wiki/Ouse_Bridge,_York
- https://en.wikipedia.org/wiki/Clifford%27s_Tower
- Wikipedia MediaWiki API prop=coordinates queries (2 batches) for all coordinates above.
