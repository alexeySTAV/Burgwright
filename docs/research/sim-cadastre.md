# Pre-urban cadastre for the society simulation (research note)

Date: 2026-12-16. Agent mode (no human). Evidence quality is MIXED: web fetches of key papers failed
(Anubis blocks, binary PDFs), so many numbers below are standard-literature knowledge, marked
[K] (from memory, verify) vs [W] (seen in a fetched page this session).

## Question
What is known about how pre-urban field and property patterns shape town plans, and how can a plausible
pre-urban cadastre be synthesised on a given site (terrain, rivers, roads)?

## Answer (summary)
1. Plot/property boundaries are the most durable element of a town plan (Conzen/Slater tradition: "extremely
   conservative", [W] VCH/Historic Towns panel). Streets follow plots as often as plots follow streets. The
   strongest, best-documented inheritance is (a) street-front plot series (burgage series) laid out by a lord,
   (b) later suburbs whose streets run along the boundaries of the land parcels bought or leased for building
   (documented well for Melbourne/Fitzroy [W]; for English cities it is the standard Conzenian account but I
   could not fetch a source naming Leeds/Nottingham/Coventry, so treat those examples as unverified).
2. Inheritance from open-field strips is real but selective: furlong/headland lines and lanes along them
   become streets; selion-level lines mostly disappear unless one owner holds the whole furlong. Strips are
   ~1 chain x 1 furlong, so a street cut across them has plot lines at 5-20 m spacing "for free".
3. The model should therefore be: owner-defined parcels (not strips) as the unit of development decisions,
   with strips/furlongs providing the grain direction and the available cut lines.

## 1. Evidence and typical dimensions
Open field (England) [W unless marked]:
- Selion (strip/ridge): ~1 furlong long (220 yd, ~200 m) x ~1 chain wide (22 yd, ~20 m) = 1 acre in the
  textbook case; real widths 5 yd (4.6 m) to 22 yd, 0.25-1 acre (Wikipedia Ridge and furrow, Selion). Wikipedia
  Selion quotes "660 ft x 66 ft" (its furlong is 660 ft = 201 m).
- Furlong = block of parallel selions sharing direction; "a strip" in a holding = 1-3 selions; blocks up to ~40 selions (Rackham via Wikipedia).
- Holding: ~70 selions / ~20 acres scattered (Elton: virgate 24 ac, hide 144 ac) -> yardland 20-30 ac [W].
- Fields: 2-3 great fields per township, "several hundred acres each" [W].
- Croft (tenant's enclosed garden/paddock beside the toft/house): ~0.5 acre [W]; toft+croft ~0.5-1 ac [K],
  frontage 10-25 m, depth 40-100 m [K].
- Reverse-S: from left-turning ox teams; boundaries keep the S curve after ridges vanish; late medieval
  ridges are straight [W]. Headland = unploughed turning strip at furlong ends, becomes a lane/hedge line [W].
- Furlong direction follows slope/drainage: ridges run down-slope so the furrows drain [W: "laid along a slope"; K: usually with contour-ish short side].
- Open fields may be planned/regular (strips parallel, regular furlongs) vs organic; planned field systems
  often coincide with planned villages [UEA Compton thesis, Williamson, snippet only, unread].
- Boundaries older than furlongs may underlie headlands (Northants excavations) [W snippet], so continuity is
  deeper than medieval.

Town plots:
- Burgage: long narrow plot with narrow frontage; owned by lord and rented for money; closes/wynds follow plot
  lines (Royal Mile) [W]. Typical English burgage: frontage ~5-12 m (1 to 3 perches of 5.03 m [K]), depth
  30-100 m [K]; "unit width" with 3/4, 1.25, 1.5 multiples at Alnwick (Conzen 1960) [W snippet].
- Burgage cycle: backland infilling after a plot series is laid out (Conzen), fringe belts form at the edge
  of the built-up area when growth stalls (institutions, parks, cemeteries, golf, railways) and are later
  built over, so they mark successive frozen edges [W]. Plan units: individualized combos of streets, plots,
  and building plans (Conzen's four-tier regions) [W].
- Planned vs organic burgage series distinction is fundamental [W, Newcastle study snippet].
- Plan analysis caveat: do not read a modern cadastre as a medieval one; Brno-area study shows a single large
  13th c. plot later split into five house plots [W]. Back-projection is "significantly misleading" there.
- Melbourne example (not medieval): long streets trace the edges of 1839 agricultural allotments; ad hoc layouts
  arise where owners are uncoordinated and controls weak [W]. Good model of "owner-by-owner" growth.

## 2. England vs Bohemia
- England: nucleated villages in open fields, towns grow around a pre-existing market/minster/castle with
  incremental organic cores, then planned burgage extensions by the lord (e.g. Alnwick, Percy). Fields fixed
  by communal rotation; strips tiny (0.25-1 ac) and scattered, so *individual strip lines rarely become property lines*,
  furlongs and headlands do; enclosure (parliamentary 18th-19th c.) then creates rectilinear closes along which
  suburbs grow. [mostly K]
- Bohemia/Central Europe: 13th-14th c. colonisation under royal/noble control. Locatio = legal foundation of a town (or
  village) by locator; royal towns Ottokar II / Wenceslas II (2nd half 13th c.), České Budějovice archetype [W].
  Locatio as a process, not one surveying act; two-stage plans (primary location c.1230s with triangular square) [W].
  Nové Město Praha 1348: area already surveyed/parcelled before building, with older settlements and churches as exceptions [W].
- Villages: Waldhufendorf: Hufe/lán strips ~24 ha (Frankish Hufe) running back from a road or stream to the forest crest, farmsteads in a line
  ("beads on a chain"), valley strings up to 25 km [W]. Long thin holdings of one block, not scattered strips: so
  property lines run perpendicular to the axis; widths ~100-200 m x length 1-2 km [K] (derive: 24 ha / 1500 m = 160 m).
- Consequence: Bohemian town land came as a few large owner blocks (lán, lord's domain) so plot geometry follows the
  surveyed block, while English town land came from a messy mosaic of strips and ownerships.
- Czech town parcels: regular lots around a rectangular square (České Budějovice square ~133 x 133 m [K]); house plots
  ~ 15-20 m wide x 40-60 m deep, with back lanes/city wall zone [K]; 1 location tenement often 1 full or half plot
  and later split. Could not fetch dimensions from sources; verify.

## 3. Ownership and development decisions
Mechanisms (Conzenian, plus the Melbourne evidence [W]) for use in the simulation:
- Lord/borough: lays out burgage series in one operation along a street (planned), takes rent in money, can
  extend (new "gate") in the same module. Controls market, castle, park.
- Church/monastery: holds large blocks and tithe land; resists subdivision, builds precinct walls and gardens
  (-> fringe belt); sells/leases at the edge in later centuries (dissolution 1530s in England).
- Peasants/townsmen: hold scattered strips or lots; develop by backland infill, sub-letting, subdividing; individual
  plots are the unit; no coordination => organic lanes (Melbourne ad-hoc example).
- Commons/waste/meadow: remain undeveloped long (fringe belt), then enclosed.
- Rule: development follows the *owner's boundary*, so streets appear (a) along the edge of an owner block, (b) down
  the middle of a lord's block with plots both sides, (c) across a strip bundle only when one owner holds it.
- Fringe belts freeze growth edges; later layers jump them (suburbs beyond a belt).

## 4. Synthesis methods for a pre-urban cadastre on a site
Common inputs: terrain (slope, aspect, flood level), river/stream lines, existing roads/fords/bridgeheads,
a nucleus (church, castle, market point), date, seed.

A. Furlong-block tessellation (recommended baseline, English-style)
 1. Classify arable-suitable land: slope < ~8%, above flood, not marsh; meadow along river, waste on steep/wet.
 2. Place a few "townships" by distance to nucleus; partition arable into 2-3 great fields (Voronoi or
    road/stream-bounded cells, several hundred acres).
 3. Split fields into furlongs: choose direction = up-down slope (or parallel to nearest road for planned
    systems), furlong length ~ 150-250 m, split by lines perpendicular, add headland strips (~5-8 m) at ends and
    short tracks (lanes) between furlongs. Add gentle reverse-S warp (small offset curve).
 4. Cut each furlong into selions (5-20 m wide), assign owners by a shuffled holding pattern (~70 selions per yardland).
    Owners: lord demesne (consolidated blocks nearest manor), church glebe (a few bundled furlongs), peasants.
 5. Near the nucleus, carve tofts/crofts (frontage 10-25 m, depth 40-100 m) along the road, backed by paddocks.
 Look: ladder-of-strips on slopes, fan/herringbone near corners, lanes at furlong boundaries, curving edges.

B. Road/river-axis hufe system (Waldhufen / planned-village style, Bohemia)
 1. Pick axis = road, stream or valley line through site; compute offsets perpendicular to axis.
 2. Cut equal-width strips (100-200 m) running back from the axis to the ridge/forest crest (or 1-2 km cap),
    adjust width so each strip holds ~24 ha (or other area); homestead at the front.
 3. Owners: locator takes 2 or more lán, church 1-2, remaining settlers; common pasture on stream bank.
 4. If a town is to be founded: the lord's town block (regular grid of lots around a square) is cut from a
    few strips; gridded location towns keep outer strips as fringe fields.
 Look: very long parallel stripes perpendicular to a main line; clean, planned.

C. Owner-block growth with parcel subdivision (generic, ownership-first)
 1. Skeleton from rivers/roads gives a graph of faces (as in Vanegas et al. 2012 for blocks/OBB/skeleton parcel
    subdivision [W]); faces = proto-estates.
 2. Assign owner types by role (nucleus-near faces to lord/church; others peasants), using land-value-like
    scoring (road distance, flood, slope). Subdivide each face by owner style: lord = bulk or planned series;
    church = few large; peasants = strip bundles via method A/B inside.
 3. Time-step: ownership transfers, subdivisions, enclosures (merge strips into closes ~1-5 ha, hedged and
    rectilinear) from 15th c.
 Look: mosaic of different grain, matching Conzen plan units.

Recommendation: A with ownership layer from C (A inside owner blocks). Cheap, deterministic by hashed
ids, fits "owner develops land" and generates strips, furlongs, headlands, lanes with real dimension data. Add
B as a style switch for Bohemian presets (axis = road/stream). Both are spike-able in a single card.

## 5. What to compare against real data
- Historic cadastres: Czech Stable cadastre (1820s-1840s, CUZK Archive of Land Survey); English tithe maps (1836-50),
  enclosure awards, OS 1st edition 1:2500, Alnwick/Conzen plan-unit maps.
- Metrics per real site: plot width distribution (Alnwick unit-width harmonics), plot depth, strip-length/width, furlong area, closes area (1-5 ha),
  fraction of street lines coinciding with an old boundary (target to measure, not a target value),
  angle of street grain vs slope direction, fringe-belt positions vs growth edges.
- Look, do not push numbers (spike rule): show synthesized cadastre beside tithe/cadastral map for same terrain class.
- Caveat from Brno study: do not back-project 19th c. maps naively.

## Open uncertainties
- No fetched source verifies specific English town examples (Leeds, Nottingham, Coventry); no verified Czech plot dimensions.
- Conzen's actual numbers (Alnwick unit widths in perches) not verified.
- Local thirdparty folder has no cadastre or morphology texts; ScienceDirect zip not inspected (no shell tool); some local PDFs
  (villages on arbitrary terrain, Marrakech grammar, Urban Pattern) not read for this note.
- Which of Methods A/B/C Alexey wants as default; should enclosure be modelled as event or as pre-sim state.

## Sources (read 2026-12-16)
- Open-field system (Wikipedia): https://en.wikipedia.org/wiki/Open-field_system
- Ridge and furrow (Wikipedia): https://en.wikipedia.org/wiki/Ridge_and_furrow
- Selion (Wikipedia): https://en.wikipedia.org/wiki/Selion
- Waldhufendorf (Wikipedia): https://en.wikipedia.org/wiki/Waldhufendorf
- Burgage (Wikipedia): https://en.wikipedia.org/wiki/Burgage
- M. R. G. Conzen (Wikipedia): https://en.wikipedia.org/wiki/M._R._G._Conzen
- Search snippets only (not fully read): Ancient Origins of Medieval Fields (UEA) https://ueaeprints.uea.ac.uk/59802/1/The_Ancient_Origins_of_Medieval_Fields.pdf ;
  Compton PhD "How the land lies" https://ueaeprints.uea.ac.uk/id/eprint/94256/1/PhD%20Thesis%20-%20How%20the%20land%20lies%20Dec%202022%20Adrienne%20Compton%206243487.pdf ;
  Slater burgage patterns (cited via Wikipedia) ; Scotland burgage paper https://cambridge.org/core/services/aop-cambridge-core/content/view/4FC18665945BC7A9144C4C9165838A5A/S0963926814000789a.pdf/framework_and_form_burgage_plots_street_lines_and_domestic_architecture_in_early_urban_scotland.pdf ;
  Czech locatio sources https://historica.upol.cz/artkey/hol-201702-0001_litovelske-listiny-z-let-1287-a-1291-v-kontextu-mestske-kolonizace-v-ceskych-zemich.php ;
  Prague New Town https://en.wikipedia.org/wiki/New_Town,_Prague ; Vanegas et al. 2012 https://www.cs.purdue.edu/cgvlab/papers/aliaga/eg2012.pdf
- Melbourne/Fitzroy heritage reports (via search): https://vhd.heritagecouncil.vic.gov.au/places/102866/download-report
