# Red team v4 (history first) on the society model, stage 1, gate v4

Lens: which forces decided where a medieval / early-modern town's market, core and streets sat, and who laid
out its streets and plots; which are absent or one-way in `spikes/M2/society`.

Order of reading, so "before" and "after" are honest:
1. Read first: SPIKE.md `## Model (stage 1)` + calibration protocol + gate v4 table; FINDINGS `## S10i2`, `## S10j`;
   `realdata/sites/README.md` and `Ludlow.json` (what a site gives the model).
2. PART 1 below is the suspect list written at that point, BEFORE opening any `src/*.jl`, any `out/` file beyond
   S10j's table, or the two earlier audits. Part 1 is from history plus the gate/ablation tables.
3. Then read src (trade, actors, drivers, society, cadastre, traffic, gate), `out/S10j/gate_{none,founding}.tsv`,
   `out/S10i/render/*/ops.tsv`, 4 web searches. Findings from here are marked (post).
4. Last: `docs/research/society-red-team-{a,b}.md`. Section "What the earlier audits missed" is written after.
5. The Ludlow SVG (316 KB) was not rendered (no image tool for SVG); I read its `ops.tsv` instead.

---------------------------------------------------------------------------------------------------

## PART 1. Suspect list from history (before the code)

The question the tables pose: a market that sits 430-540 m from the real one "in every variant", with seed spread
small at the planted sites, and with the nuclei switches (S10j) changing nothing. That pattern says no switch acts
on the absolute position; something upstream fixes it. What fixed it historically:

H1. An authority chose the site of the core and had information about roads and crossings. Lord, king, bishop,
    abbot or a founding community (Tabor 1420). The seat/core was set by control of a crossing or road, by a
    pre-existing estate centre, minster or burh, or by a defensible loop or spur next to a road, never by "a hill
    somewhere in 4 km2". The market was then attached to that gate or placed on the through road.
H2. The same authority laid out streets and plots in one act (burgage series, locator grid, chequers, burh grid), on
    land it already held, from a survey technology (module of frontage and depth, base line along the road).
    Street + plot is one designed object; plot grain is finest where the lord sold plots, coarsest in his park.
H3. Pre-existing cores at 1100 (Roman fortress, burh, minster, Viking and Norman layers): an earlier authority act.
H4. Lords diverted roads and built bridges to pull trade through their market (Salisbury, Harnham bridge 1244).
    A crossing is a dated act with a builder, not a constant of the site.
H5. Collective works fixed edges: walls and gates (murage), ditches; a fringe belt formed outside.
H6. After foundation, landowners opened land by making a street or lane, because a plot without a frontage was
    worthless (estates, building leases); corporations and improvement commissions later straightened and added
    streets. The street is an instrument of development, not only a by-product of walking.
H7. Neighbouring places and the external network: which market lies at the other end of each approach road
    (hierarchy of the roads), rival markets, abandoned predecessors (Old Sarum; Ustí -> Tabor).
H8. Fixed resource sites (Kutna Hora mines, Prachatice salt on the Golden Path, Stein toll and priory) as
    attractors independent of the market.

Which survived the code reading: H1 (strongest, with a result the earlier audits did not have), H2 (survived and
sharpened: the model inverts the lord's grain), H3, H6 (survived), H4 (survived as a data issue), H5/H7/H8 (weaker).

---------------------------------------------------------------------------------------------------

## Where I draw the line between a mechanism and a placement rule (owner constraint)

A mechanism, as I use the word: a named actor, deciding at a date, from inputs it could observe at that date, for a
payoff in its own currency (rent, toll, security), against a cost it pays (survey, road, bridge, wall), with the
FORM of what it makes coming from a sourced technology constant (burgage module, perch, locator's plot size) and
the LOCATION coming from its payoff. Every act logged and reversible. A lord laying out a planned town qualifies.
A placement rule: anything that names the outcome geometry independent of an actor ("market at the junction nearest
the entry centroid", "grid in the core", "core radius r"), or that reads the target (origin, built_extent) or tunes a
constant until the measure passes. Borderline, owner's call: giving DATED FIXED ASSETS (castle site, burh circuit,
minster, bridge date) as site data. That is an input like water and entries, not a rule; it is correlated with the
origin, so it moves the test from "where does a market go" to "where does it go given the lord's castle". I would
not give them; I would give the actor the information he had (roads, crossings, his estate) and let him choose.

---------------------------------------------------------------------------------------------------

## PART 2. Ranked suspects (post: after the code)

### S1. The founder/lord sites the seat from terrain alone, with no view of roads or crossings; the market is then tied to it with a spur road. Confidence 0.65. [H1, H3, H4]

What it was historically. Castles, bishop's palaces and abbeys of these towns stand at the route/crossing or on the
estate centre, within a few hundred metres of the later market: Ludlow castle on the bluff above the Teme at the
end of the planted grid, linked to the old road (Old Street / Corve Street) [web: cariadslocal "Ludlow's Burgages":
de Lacys laid out the grid c.1090 linking the castle to the old road; motives: supplying the castle and profit
from a market]; Totnes castle above the Saxon burh on the old trackway; Shrewsbury castle at the neck of the Severn
loop; York castles at the Ouse/Foss junction; Salisbury new city on the bishop's own land next to the river crossing
he then bridged (1244) [web: Historic England list entry Ayleswade Bridge; southampton.ac.uk "Old Sarum Cathedral and
the move to New Salisbury"]. Founders had incomes that depended on toll and rent, so they sited the gate where
traffic passed [Beresford 1967, New Towns of the Middle Ages, K]. Dev sites governed: Ludlow, Krumlov, Salisbury,
Prachatice (planted), Totnes, Shrewsbury, Stamford, York, Stein (an authority's seat existed at each).

Where the model lacks it (file:line).
- `actors.jl:34-47` `choose_nuclei!`: seat utility = 0.45 prominence + 0.25 dryness + 0.30 water-or-crossing, over all
  parcels of the box (+-800..1100 m). `prominence` and `dryness` saturate (clamp to [0,1], `actors.jl:12-26`), so the
  landscape has wide plateaus. The log shows the near-tie: Ludlow seat u=0.644, runners-up 0.636 and 0.631
  (`out/S10i/render/Ludlow/ops.tsv` line 3); Prachatice 0.755 vs 0.749 and 0.729. The winner is an arbitrary
  parcel of a plateau, deterministic across seeds (hence small seed spread).
- `society.jl:21-29`: the warm-up route net `ts.R1` and the entries already exist when `choose_nuclei!` is called,
  but the call takes `parcels, s, M, dem` only: no route, no crossing toll, no S-field.
- `actors.jl:99-115` `found!`: for `fixed` seats (Ludlow 1075, Krumlov 1250) `cand = [1 seat]` (`:104`), so the
  "joint seat + market choice" cannot move the seat at all; for non-fixed (Prachatice, Salisbury) the candidates
  are the top `n_seats` of the same terrain ranking. The market then goes next to the seat; the missing link is
  built as a spur: Ludlow 1313 m, 144 cells hardened; Prachatice 929 m, 96 cells (ops.tsv line 2). A founder in
  history would not build a 1.3 km road to his market; he would not site the seat there.
- Evidence it is the cause, from tables I already have: with `[founding]` off (`out/S10j/gate_founding.tsv`) the
  G6b column `manor_m` (seat to nearest urban parcel at the first core year) is Ludlow 1177 m, Krumlov 1080,
  Salisbury 1544, York 1199, Shrewsbury 780, Totnes 580, Stamford 562; with founding on, the market follows the seat
  (Ludlow offset 1203 m vs 427 m off; Krumlov 1000 vs 509; Prachatice 973 vs 431). Real castles at Ludlow, Krumlov,
  Totnes, Shrewsbury, Stamford, York stand within ~100-400 m of the market point. So the seat is ~1 km wrong,
  identically in every seed, before any trade logic runs.
- Why the S10j switches change nothing (translation invariance): `nuclei_lv`, `nuclei_hh`, `old_core`, `safety` all act
  relative to the seat and market; the household cloud, land value and churches translate with the seat. Nothing
  in the model but the seat and the entries' centre acts on the absolute position. S10j is therefore not evidence
  that nuclei were historically irrelevant; it shows they were wired to a point that is itself misplaced.
- `[founding]` makes G6a worse (8 -> 3, S10j) because the founder's market is the end of a dead-end spur: a terminus,
  not a junction.

Measures moved: G1a, G1b, G1c (seed spread at Salisbury/Prachatice), G6a, G6b (manor_m), and indirectly G6c
(at Ludlow the market sits at the box corner, so the 400-800 m ring is cut by the box: G6c "n/e").
Mechanism entering (actor, decision, inputs): the lord chooses the seat among parcels of HIS estate (see S2),
with a payoff = toll revenue of the crossing/route he commands (the S-field at the gate, computed from entries and
crossings, which the model already has) + defence (prominence) + water, cost = road or bridge he must build.
Missing input: an estate (who held which land at the date). sites/ lacks it; the cadastre's `lord` role is dealt
AFTER the seat (S2). Minimum data: the lord's estate centre or the minster, as a dated site fact; or, without
data, the estate = the area within his reach (one constant) of the best crossing.
Cheapest spike (no new run for step 1):
 1. From existing S10j/S10i logs list per site: seat -> nearest crossing, seat -> nearest warm-up route cell, number
    of parcels within 0.02 of the best seat utility, founder's road length. Prediction: planted seats 0.5-1.3 km
    from any route, tens of near-ties.
 2. One-line change at `actors.jl:38`: add w x S-field(seat)/max to the seat utility (the field exists at
    `society.jl:297` as `F_`) and, for `fixed` seats, apply it too (the seat "predates the town", but its choice
    was the same lord's). Run the four planted sites x 3 seeds, founding on; read offset and `manor_m`. If
    Ludlow/Krumlov/Prachatice fall from ~1000 m to ~400 m or less, S1 is the main cause at planted sites.

### S2. Estate before seat is reversed: the lord's land is dealt around his seat, not the seat chosen on his land. Confidence 0.4. [H1, H2]

History: a lord planted a town on an estate he already held (Ludlow out of the Lacy lordship; Salisbury on the
bishop's Harnham/Milford land; Krumlov the Vitkovci domain); the borough's boundaries followed the tenure.
Model: `actors.jl:49-52` re-deals roles after the choice: lord = nearest parcels to the manor until 10 % of dry
area; church 4 % around the church seat. Order is seat -> ownership -> toll (`trade.jl:139` +0.30 on the lord's
land). One-way: seat -> land -> market; nothing flows back.
Effect (post, ops.tsv line 2, Stein am Rhein): "trade peak (-420,-236); lord's utility ... chose (60,-204) trade 0.9
of max, on lord land true": a flat +0.30 for being on the lord's land moved the market 480 m for a 10 % loss of
trade. The toll is in the same unit as normalised trade, so a land-ownership accident (the manor was
terrain-chosen) decides the market. That is a sign of S1 acting at organic sites too.
Measures: G1a/G1b/G1c at the organic sites with a lord (Stein, Totnes, Stamford, Shrewsbury).
Mechanism: estate is a given of the actor (input), toll is the actor's income as an explicit rent flow in units
of the trade score (revenue), not a bonus. Needs: estate per site (history note), or the S1 stand-in.
Cheapest spike: set `toll` to 0 at organic sites (`params trade.toll`), 3 seeds: if Stein/Totnes/Stamford offsets
fall toward the trade peak, the bonus was the cause. Existing code, one constant (it stands for a missing revenue
mechanism, so changing it is a diagnosis, not a retune).

### S3. Nobody lays out streets and plots as one act; the planned core is inverted. Confidence 0.55 for street form, 0.2 for the gates. [H2]

History. Planned/authority-laid cores at: Ludlow (grid c.1090, over 500 burgage plots, long narrow rectangles
[web: cariadslocal; en.wikipedia Ludlow: "laid out on a regular grid adjusted to the terrain"]); Salisbury (grid
"chequers" under Poore from 1220 [web: salisburycathedral.org.uk, british-history New Salisbury]); Totnes (late Saxon
burh planning: "narrow property plots on either side of the High Street contained within curving boundaries",
Fore Street along the trackway [web: Totnes Conservation Area Appraisal]); Prachatice, Krumlov (locator towns,
rectangular square, K); Tabor (founded by a community in 1420 on a hill above a river [web]; internal plan not
confirmed by my search); York (Roman fortress grid fossilised, K). So 6-8 of 11 have a core whose street + plot
pattern was designed. Plot grain in a lord's town is the FINEST in the map (burgage series), and the street is
laid along a baseline (the existing road or the market axis), plots perpendicular.
Where the model lacks it:
- Streets exist only as hardened walker paths (`traffic.jl:212-233` `tstep!`), between entries, crossings and
  nuclei and from household CELLS to market/church/manor. No actor lays out a street.
- Plots are fields from the pre-urban cadastre: route faces carved by random jittered splits (`cadastre.jl:157-171`,
  target 5-12 ha), peasant parcels = 18-36 m strips, and the lord's parcels `:bulk`, 1-3 slices of a block
  (`cadastre.jl:257-261`). So the planted-town owner holds the COARSEST grain and the peasants the finest. This is
  the Voronoi-like cell pattern the owner sees; it is not a rendering accident, it is the plot system itself.
- Order: routes (warm-up) -> cadastre carved to route faces -> later traffic cuts parcels (`society.jl:224-235`
  "cut" ops). Plots precede streets; in a planted town street and plots are simultaneous, and in an organic
  one the plot grain follows the old road frontage and strip boundaries (Conzen: plots are the durable element).
- `bonus_lord_planned` (`society.jl:359`) is a flat bid multiplier for lord parcels at the foundation date: the
  "planned town" is a price effect, not a layout.
Measures: not G1; G6a (a street market on a laid-out through road is a junction/entry-to-entry cell), G6c
(plot grain fixes density per hectare, notably the 400-800 m ring), and stage 2's input (its construction acts will
inherit the cell geometry). Probably the main reason the render reads as "cells".
Mechanism: at the charter date the founder lays out a market street along the through road (existing, by S1) on
his estate, with N burgages of frontage f and depth d (module from a regional/era table; sources: Beresford;
Conzen; Czech locatio sources, K), at a survey cost per plot against the burgage rent + toll the S-field says;
number and length set by expected households (known: `demv`), not by a target. The plots are `lord` parcels
replacing the bulk blocks inside his estate. Needs: module table (research agent), survey direction = road tangent
(`route_tangent` exists, `routes.jl:325`).
Cheapest spike: (a) cadastre.jl:257-261, give `:lord` parcels the strip treatment of `:peasant` with the burgage
module (14-18 m) and the orientation perpendicular to `route_tangent`; render Ludlow/Salisbury; count G6a/G6c/
G2 (one site, 3 seeds, local). It costs no new actor and shows whether grain alone changes the picture. (b)
the full act, a ~60-line add-on to `found!` that already computes a road (`road_field`), after S1.

### S4. Landowners and corporations never make streets, so development cannot open land; one-way coupling street -> development. Confidence 0.5 on morphology, 0.2 on gates. [H6]

History: lanes, courts and back lanes opened by owners to reach backland; estate streets by ground landlords
(Georgian/Victorian, K: Dyos on Camberwell; Stamford under the Burghley/Exeter estate, per earlier audit);
improvement commissions and turnpike trusts (18th c.). A plot without frontage did not let.
Model: parcels convert by highest bid (`society.jl:364-381`); `ffac(pg[i].fclass)` is only a weight in the band
choice (`:418`), not a constraint; households' trips (`lph`) harden paths but nobody pays for a street. Street
creation = walkers only. The coupling "development raises trips -> routes" exists (via `HH`), but "development
needs access -> owner builds access" is absent. Founder's road (`actors.jl:121`) is the one place in the model where
an actor builds a road; it is used once, at the foundation, then never again.
Measures: owner's morphology criterion (street grain); G6c; G2 (area reachable).
Mechanism: an owner whose parcel's bid exceeds conversion cost but has no route cell within r pays for a
street (road_field cost, same units as rent) and the cells harden at that generation; logged act. The cost
must be paid from the owner's income (rent stream) or the actor does not act.
Cheapest spike: gate conversion on frontage (parcel within r of a route cell) and let the owner extend via
`road_field` from the nearest route cell when bid-minus-cost > 0; count owner-built vs walker-built cells and
compare the planform at Ludlow 1850 (local, one site).

### S5. Crossings are static and modern; bridge-building and road diversion are not acts. Confidence 0.35. [H4]

History: Salisbury's bridge (Ayleswade, 1244) diverted the southern road to the new city [web: Historic England,
Harnham article]; bridges were costly, lord- or guild-built, and fords precede them; many modern bridges post-date
the medieval town (K: Dinham Bridge at Ludlow is early 19th c.; I did not verify; check against the site's
`crossings`).
Model: `s.crossings` from modern OSM, used from 1100 as supply sources (`trade.jl:38`, `w_cross`) and as permanent
traffic nuclei (`traffic.jl:215`, all crossings are nuclei). One-way: crossings -> routes and trade; nothing builds
or dates a crossing; no act diverts the road to the market.
Measures: G1a/G6a at river towns (Salisbury, Ludlow, Shrewsbury, Totnes, York, Stein).
Mechanism: crossing = asset with a first-use year and a builder; the lord's payoff at S1 includes "bridge adds a
route to my market" (cost vs toll). Needs: first-use years (research card) and OSM class filter.
Cheapest spike: at Ludlow and Salisbury, remove crossings of class street/lane from supply and nuclei before 1300
(`trade.w_cross = 0`, or filter `road_class`), compare offset and G6a. Constant already exists; reading it as
"crossing not yet built" is the point.

### S6. Walls, gates and the fringe belt are absent as a collective act. Confidence 0.3. [H5]

History: murage grants, wall circuits fixing the extent and the gate positions (Ludlow, Stamford, Krumlov, York,
Kutna Hora, Tabor); suburbs outside; plots inside densified (burgage cycle).
Model: `Trade.protection` states "walls: not modelled" (`trade.jl:122`); `[safety]` is off (S10k2), so the only
edge effects are terrain and the church/commons release dates.
Measures: G6c (density fall-off at 400-800 m is a wall/fringe effect), G2 shape, G3.
Mechanism: corporation (burgesses + crown) decides to wall at date d when the walled-eligible households
exceed a threshold and funds exist (income by band, `money` module already has band incomes); circuit fixed by
the settled extent at d; parcels outside carry the safety penalty, inside densify first.
Cheapest spike: a toy: from the median urban extent at the generation the walls were licensed (K dates) forbid
band 1-2 outside and cap conversion outside until a later date; read G6c only.

### S7. Entries are equal sources; no destination or rival market behind them. Confidence 0.25. [H7]

Model: entries carry only a class weight 1.5 / 1 (`traffic.jl:207`) and bearings are unused by the model (they only
feed a null, `gate.jl:79-92`); S scales with sqrt(P/100) at every entry alike. The road to the regional town and
a lane to a village are the same source apart from class. Hinterland (`[hinterland]`) is the only stabiliser in
S10j (seed spread 446 -> 301 m), which says a source with real weight does fix location; its weights are uniform
by entry weight (`trade.jl:79-80`).
Mechanism: each entry gets the size of the settlement at the end of its road (gazetteer by bearing and the
regional-town table) and the rival markets' spacing. Data not in sites/ (needs a research card).
Cheapest spike: weight entries by the log of the destination town's size at 3 sites (hand table), see seed spread
and offset. Diagnostic only.

### S8. Fixed resource/export attractors (mines, salt depot, toll station) not present. Confidence 0.2 (1-3 sites). [H8]
Kutna Hora (silver from 1260s, St Barbara's miners' church and the Italian court away from the market, K), Prachatice
(salt), Stein (toll bridge, priory). Not modelled; `old_core`/`hinterland` do not carry them. Low priority.

---------------------------------------------------------------------------------------------------

## What the earlier audits missed, or that the model has since added without effect

- Both audits asked for coupling (nuclei <-> market, halo in land value, retinue demand). All were implemented
  (`nuclei_lv`, `nuclei_hh`, `old_core`, founder). S10j: no effect. They missed that the coupling is between two
  things that BOTH sit at a point the seat choice fixed; couplings relative to a misplaced seat translate, they do
  not correct. Their cheap test "toll control term in the lord's utility" (B-S2) was never applied to the seat.
- Neither noticed the founder's road length (929-1313 m) and that `fixed` seats cannot be moved by the joint
  utility; the patch (S10g3) hid the seat error behind a road.
- A: "organic" vs planted was taken from the sites file. Nine of the eleven sites had an authority-made core
  (burh, fortress, castle, abbey, bishop, community); the "organic" tag (`drivers.jl:57`: Kutna Hora, Tabor,
  Shrewsbury, Stamford, Stein, Totnes, York) is the exception category and is nearly empty; Tabor was founded by a
  community on a defensible hill [web], Totnes and Stamford are burhs. So the choice between "founder" and
  "gravity" branches is itself a mis-specification (the gravity branch puts the core at the entries' centre).
- Plots and streets as an actor's product (S3, S4) were outside both audits' lens (locations and flows).
- Both treated the entries null as leaked because the ring was centred on the origin. Since amendment 53 the ring is
  centred on `box_center`, 300 m from the origin by hash. The "entries-centroid null" is then ~ the box-centre null
  (null offsets 222-324 m at 6 sites, 60-86 at the three where entries cluster toward the origin). Not a leak now.

---------------------------------------------------------------------------------------------------

## Accounting bugs and one-way couplings (post)

AB1. Unit mismatch in the lord's utility: `trade/max` in [0,1] plus a flat 0.30 bonus (`trade.jl:139`) and
     `seat desire + w_rev * revenue - road_cost*length` (`actors.jl:115`) mix desire units, a normalised trade
     share and a road cost; `w_rev=1.0` is the conversion factor between a desire and a revenue. Nothing is paid,
     no one has a budget (same family as "trips with no budget").
AB2. Two location logics for one market that disagree. Ludlow `ops.tsv`: "challenger peak 5243.5 vs current 28.0"
     at 1150, still 61,672 vs 236.7 at 1600 (ratio ~190-260 for 600 years). The trade score rates the founder's
     market at ~0.5 % of the best cell; the charter lock (`society.jl:250-265`) then enforces the founder's choice.
     A mechanism that has two incompatible answers and a lock is a placement rule in disguise.
AB3. Founder's road is free: `ts.T = TSAT` on 96-144 cells (`actors.jl:121`) without any budget; its cost enters
     the utility only as a number subtracted from revenue.
AB4. Ownership derived from the seat (S2) and lord parcels the coarsest (S3): inverted order and grain.
AB5. Crossing dates absent (S5); `road_class` is carried in the site file but not used in cost or date.
AB6. Charter demand: whole P spread by area as farmers (`society.jl:291-294`): at 1100 York's 8,500 and
     Shrewsbury's 2,000 have no core (earlier audits B3; still present). With `old_core` on, only churches are added.
AB7. Seat domain = whole box (4.8 km2 at Ludlow) while the built town is ~0.6 km2 (`built_extent_1930` 600,000 m2):
     a founder could plant the town anywhere in the box; the real choice set was within a few hundred metres of
     a route. At Ludlow the sim market sits near the box corner (-712, 728) so rings are clipped: G6c "n/e".

---------------------------------------------------------------------------------------------------

## Not a mechanism (gate, reference, data)

N1. G1a's null is ~"the box centre" at 6 of 11 sites (Krumlov 156 and Kutna Hora 143 aside, most 220-420 m): the
    gate asks for < ~300 m accuracy at sites where the founding model is ~1 km off. The gate is not the reason
    for 1/11; the seat is. But for Salisbury (new market place 600 m from the cathedral close) and York (several
    markets) "origin = market" is a weaker reference than for Ludlow; G1a tolerance there may be too tight.
N2. S10j "no change" is expected under translation invariance (S1) and should not be read as "remove the
    switch". Do not drop nuclei terms on that evidence.
N3. G6c at Ludlow/Stein is "n/e" because the market sits at the box edge or the town is small: a frame effect
    of S1, not a density finding. S10j `[money]` binding kills G6c fall-off (6/9 -> 0/8) which may be genuine
    (rent per floor area x quality flattens the gradient) but the density gate cannot be read while markets are
    misplaced.
N4. Street form (the owner's "Voronoi cells") is a stage-2 product by the roadmap; stage 1's cadastre is a field
    system. But stage 2 inherits the plot geometry (S3), so waiting does not remove the problem.

---------------------------------------------------------------------------------------------------

## Open uncertainties

- I did not see the SVG; the S3 "cells" reading rests on `cadastre.jl` and the owner's description.
- `prominence`/`dryness` near the box edge use DEM `height` clamped to the grid (`Society.jl:19`); an edge effect on
  the seat (Ludlow seat at the NW corner, Prachatice at the box edge) is possible and untested. D0 step 1 shows it.
- Real castle-to-market distances for the 11 sites are recalled (K), except Ludlow/Totnes/Salisbury web notes; S-M1
  (`sim-society-location-targets.md`) measured castle-market distance at planted towns outside the sets; I did not
  read it (outside my brief). Use it as the reference for the S1 spike, not my recall.
- Beresford's claims and Czech lokace forms are recalled, not searched.
- Tabor's internal plan not confirmed (web gave founding, hilltop above the river, the abandoned Ustí only).
- I could not compute near-tie counts without running; claimed only from the logged runner-up lines.

## Web searches used (4 of 8)
Salisbury Harnham bridge / grid; Ludlow planned grid; Totnes burh street plan; Tabor 1420 founding.
Sources: https://www.salisburycathedral.org.uk/discover/history/the-cathedral-that-moved/ ,
https://historicengland.org.uk/listing/the-list/list-entry/1273133 ,
https://www.cariadslocal.co.uk/news/efqig8ohnpk0xvosuo7ik1nc0k8w6l ,
https://en.wikipedia.org/wiki/Ludlow ,
https://southhams.gov.uk/sites/default/files/2023-07/Totnes%20Conservation%20Area%20Appraisal%20-%20Fore%20Street.pdf ,
https://en.wikipedia.org/wiki/T%C3%A1bor .

## Files read
SPIKE.md (model, calibration protocol, cards S10h-S10j, gate v4), FINDINGS.md (lines ~600-676, grep of S4 nulls),
`docs/../realdata/sites/README.md`, `realdata/sites/Ludlow.json`, src: trade.jl, actors.jl (1-130), drivers.jl,
society.jl (16-75, 200-350, 349-490), cadastre.jl (150-280), traffic.jl (1-80, 196-250), gate.jl (70-100),
Society.jl (height/slope), out/S10j/gate_none.tsv, gate_founding.tsv, out/S10i/render/{Ludlow,Prachatice,
SteinamRhein}/ops.tsv (grep), docs/research/society-red-team-{a,b}.md (last).
Not read: routes.jl (grep only), landvalue.jl, params.toml, other research notes.
