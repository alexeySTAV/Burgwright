# Historic cadastral / town plans as plot-level reference (research note)

Date: 2026-12-16. Tags: [F] fetched and read, [S] search snippet only, [K] memory (unverified).
Complements `docs/research/sim-cadastre.md` §5 (not repeated). Nothing in `docs/research/thirdparty/` covers this (all procedural-generation papers).

## Question
Which historic cadastral or large-scale town plans can be the plot-level reference for the society sim, and how available are they (vector, georeferenced, scan) for Český Krumlov, Kutná Hora, Prachatice, Tábor, Ludlow, Salisbury, Shrewsbury, Stamford, Totnes, York, Stein am Rhein? Held-out pool excluded.

## Answer (summary)
- Best by-eye reference, Czech: stable cadastre (1:2880, c.1824-43), viewable free in the ČÚZK Archiv app and as a self-georeferenced ArcGIS REST service from NPÚ. Scriptable, but raster only: plots must be traced. [F]/[K]
- Best by-eye reference, England: OS 1:500 town plans (1850s-90s) via NLS georeferenced tiles. All six English towns have a 1:500 plan in Edina Digimap's list [F]. Whether NLS serves all six as XYZ tiles is not confirmed [S]. Raster only.
- Best stats reference: no ready vector plot dataset exists for our sites [S, negative search]. Use published plot-series/modal-width studies for England and tracing of 20-40 plots per site for the Czech towns.
- Stein am Rhein is the weakest-covered site: no georeferenced historic cadastre service found. Staatsarchiv Schaffhausen (klio.sh.ch) holds a 1:500 Mülchi plan of the town before and after the 1863 fire, and Grundbuchpläne [S]. Digitised status is unconfirmed.
- All sources show a 19th-century fabric. Back-projection caveat below.

## 1. Czech stable cadastre
- Scale/content [K]: 1:2880 (1 Wiener Zoll = 40 Klafter). Parcel boundaries, parcel numbers (building parcels in red, ordinary parcels in black), building vs garden vs field by colour, masonry buildings red and timber buildings yellow. Owners and land use are in the protocols (Parcelní protokol, Indikační skica), not on the map. Original sheets are hand-coloured. The "císařské otisky" (imperial prints, 1:2880) are lithographed copies without the later hand-colouring. The sheet-level colour code is from memory and should be checked against a sheet before it is used.
- Access [F]: ČÚZK ÚAZK runs the Archiv viewer https://ags.cuzk.gov.cz/archiv/ (the old archivnimapy.cuzk.cz is superseded [S]). Viewing is free. Scans are ordered by e-mail or from the Geoportál e-shop (priced per item) [F]/[S]. The page states no licence.
- Scriptable: NPÚ ArcGIS REST service "Stabilní katastr", https://geoportal.npu.cz/arcgis/rest/services/Polohopisy/StabKat/MapServer. It serves self-georeferenced císařské otisky scans, plus originals for part of the territory, in S-JTSK (EPSG:5514). Coverage is the whole of the Czech Republic. Access has no restrictions, and the constraint field says "copyright ÚAZK" with no licence named [F]. Created 2016, so it may have moved; the metadata is at geoportal.npu.cz/metadataserver. Use `export` or `exportImage` with a bbox. Because of the copyright note, use it for internal reference only and do not redistribute the tiles.
- Vector: none public for historic plots [S, negative]. The current ČÚZK vector cadastral map (KM-D, bought in the e-shop; WMS at services.cuzk.cz/wms/local-km-wms.asp) is the modern map. Parts of it were vectorised from stable cadastre maps in old Gusterberg/Svatý Štěpán systems [S]. Its parcel lines in old town cores often still follow the 1830s plots, so it can be used as a cheap proxy for plots, but it is not the historic state.
- Effort: georeferenced raster, so tracing 1 town core is about 200-400 plots by hand or semi-automatic. Colour-coded (building red) so thresholding red building fills could automate footprints.
- Era: c.1825-40. Not medieval. Prachatice, Tábor, Český Krumlov and Kutná Hora cores preserve their medieval lot pattern only in part (merged lots, post-fire rebuilding).
- Existing studies: a CTU diploma analysing Tábor's urban structure on the 1830 stable cadastre [S]. Prachatice appears in a stable-cadastre georeferencing thesis [S].

## 2. England
- OS town plans 1:500 (1:528 for the early ones) [S/F]: Digimap's list shows 1:500 plans for Ludlow, Salisbury, Shrewsbury, Stamford, Totnes and York (York also 1:1056) [F]. The page gives no dates; Digimap's product table gives "Town Plans 1:500, 1st edition 1856-1908" [S]. Shows individual building footprints, plot walls, yards and gardens, and house numbers. This is the best plot-level English source. Plots are at best 1850s-90s.
- Access: NLS maps.nls.uk has georeferenced XYZ tile layers [S]. The API page (maps.nls.uk/projects/api/) returned HTTP 405 to our fetcher, so I couldn't confirm the layer list or URL pattern. NLS's English town plans coverage is not verified; NLS "Town plans" list at maps.nls.uk/towns [S, not fetched]. Licence: NLS's out-of-copyright scans are free to view; OSM list says "freely available" is not the same as OSM-compatible reuse [S]. Digimap (Edina) is academic-login only, with a Historic Digimap Licence [S]. Check the NLS terms page before any scripted bulk tile pull, and fetch only a small AOI.
- OS 1st ed. 1:2500 County Series (1880s-90s) [K]: covers all six, with parcel numbers and acreages in the area book. Also on NLS as georeferenced tiles [S, only 1:1250 layers were seen in the snippets]. Good fallback where no 1:500 tiles exist.
- Tithe maps (1836-50) [K]: 1:2640 typical, and they come with apportionments (owner/occupier). Cities such as York and Salisbury often have no tithe map for their built-up cores. Scans are on county record office and TNA sites, not systematically georeferenced; the Tithe Map project at TNA (IR 30) is scanned. Low priority for urban plots.
- Enclosure awards: rural, not useful for town plots.
- Vector plot datasets: no burgage dataset for our six was found [S]. Methods from published work: QUB Edward I new towns atlas (ADS, ArcGIS layers from 1st ed. OS 1:2500, Welsh bastides, not our towns) [S]; Scottish burghs re-measured from OS 1st ed. with modal-width/quarter-width findings [S]; Historic England Extensive Urban Survey reports (all small towns by county; plot analysis in reports and in county HERs) [S]. British Historic Towns Atlas (Salisbury, Shrewsbury?, Stamford?, York? are Conzen/BHTA-style; volumes not checked) [K]. The Catalogue of British Town Maps (townmaps.history.ac.uk) is a catalogue of maps, not data [F].
- Effort: OS 1:500 tiles are georeferenced raster. Tracing needed. Building footprints are crisp (black outlines), so edge detection plus manual cleanup is feasible. Modern OS OpenMap/MasterMap parcels in old cores often retain burgage lines too [K].

## 3. Switzerland: Stein am Rhein
- Swiss cantonal cadastre (Grundbuchvermessung) is the modern one [K]. Historic: the Staatsarchiv Schaffhausen reading room (klio.sh.ch) lists a Mülchi 1:500 plan showing the town before and after the 1863 fire and a 1:250 Grundbuchplan [S]. Some are noted as physical copies only. The Swiss Federal Archives (helveticarchives.admin.ch) list Stein am Rhein plans, 1838-1885, view-only [S].
- swisstopo's historic maps (Dufour, Siegfried) are 1:25000 and 1:50000, too coarse for plots [K]. map.geo.admin.ch has a time-travel viewer, but nothing at plot level [K].
- No scriptable service found. Practical route: ask Staatsarchiv Schaffhausen, or use the current cadastral survey (amtliche Vermessung, opendata.swiss; cantonal geoportal), whose old-town lots are mostly medieval and 1863-fire-era, as a proxy. Stein am Rhein is a Swiss Inventory of Heritage Sites (ISOS) town, with the ISOS documentation offering text and a plan [K].

## 4. Vectorised plot datasets in Europe
- None found for our sites by search [S]. Czech Historical Atlas web portal (cha.fsv.cvut.cz, free since May 2021) is a thematic map app, not plot data [S]. Historický atlas měst ČR (Institute of History): Český Krumlov (vol. 11), Tábor (vol. 7) published, Kutná Hora in preparation as of 2012, Prachatice unclear [S]. Each volume carries a stable-cadastre-based plan and medieval parcelation reconstruction (the "Mapa 2: vývoj parcelace" idea) as print, with © Institute of History map collection [S/K]. Not freely downloadable as vector; no data licence found.
- Other: Edina/QUB-style GIS from OS first edition, as above; Historic Towns Atlas networks (IHTA). HistoGIS, Brno/Prague vectorisations: no hit [not verified].

## Caveats on back-projection
Plots at 1825-60 reflect centuries of merging, splitting, fire rebuilds and in the English case 18th-19th-century infilling of burgage backlands (courts, yards). Frontage widths are more stable than depths. Use 19th-c. plans for the shape of the final state and the frontage width distribution, not the medieval initial state. Sim output at the "c.1830" stage is the fair comparison.

## Recommendation
(a) By-eye plot geometry:
1. Stable cadastre via NPÚ REST (Czech 4: Český Krumlov, Kutná Hora, Prachatice, Tábor).
2. OS 1:500 via NLS tiles, or the OS 1:2500 as fallback (Ludlow, Salisbury, Shrewsbury, Stamford, Totnes, York).
3. Stein am Rhein: Staatsarchiv Schaffhausen plans (manual), plus the current Swiss cadastre.
(b) Plot width/depth statistics: trace a sample (c.30 frontage plots in each of 2 streets per town) from sources 1 and 2, so we measure frontage-width distribution (modal width, quarter-width multiples) ourselves. Complement with published burgage studies (Thame, Scottish burghs, Edward I towns) for English medians [S]. For Czech, use the literature cited in `sim-cadastre.md`. Stein am Rhein is the one site without a path to statistics beyond manual work.
All 11 covered by (a) except Stein am Rhein (partial); (b) covers the 10 by tracing.

## Open uncertainties
- NLS layer list and licence were not fetched (HTTP 405). Verify in a browser.
- Whether Digimap's 1:500 plans exist as NLS tiles for each of the six English towns.
- Whether the NPÚ REST service is still live and its terms.
- Stable cadastre colour code, from memory.
- Kutná Hora and Prachatice atlas status.
- Stein am Rhein digitisation.

## Sources (read 2026-12-16)
- NPÚ metadata, Stabilní katastr map service [F]: https://geoportal.npu.cz/metadataserver/en/record/full/CBD3206B-E05A-484E-98CC-9C90D1681392?dlang=cze
- ČÚZK ÚAZK, Prohlížení archiválií (Archiv app) [F]: https://cuzk.gov.cz/Urady/Zememericky-urad/Dalsi-informace/UAZK/Prohlizeni-archivalii,-archivni-mapy.aspx
- Digimap historical town plans list [F]: https://digimap.edina.ac.uk/help/our-maps-and-data/historical_town_plans/
- Catalogue of British Town Maps record [F]: https://townmaps.history.ac.uk/townmap/shropshire-shrewsbury-1851/
- NLS API page [S, fetch failed]: http://maps.nls.uk/projects/api/index.html
- Digimap historic products [S]: https://digimap.edina.ac.uk/help/our-maps-and-data/historic_products/
- Staatsarchiv Schaffhausen, klio.sh.ch [S]: https://klio.sh.ch
- Swiss Federal Archives, Stein am Rhein 1838-1885 [S]: https://www.helveticarchives.admin.ch/detail.aspx?ID=1413015
- Historic Towns Atlas of Czech towns [S]: https://www.hiu.cas.cz/en/historical-atlas-of-czech-towns
- Czech Historical Atlas portal [S]: https://cha.fsv.cvut.cz/en/
- Mareš, Tábor urban structure thesis [S]: https://fa.cvut.cz/galerie/diplomove-prace/2020-0-stepan-navaznost-mestske-struktury-tabora-85276/f5-dp-2020-mares-stepan-sm_plachta.pdf
- Mapping the Medieval Townscape (Edward I new towns) [S]: https://archaeologydataservice.ac.uk/archives/view/atlas_ahrb_2005/atlas.cfm
- Historic England Extensive Urban Survey (ADS) [S]: https://archaeologydataservice.ac.uk/archives/view/EUS
