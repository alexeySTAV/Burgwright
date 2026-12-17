# Red team B (code first) on the M2 society model

Written in two stages. Part 1 was written after reading only `spikes/M2/society/src/*.jl` and `params.toml`
(and before reading FINDINGS, gate TSVs or any research file). Part 2 was added after the evidence.

## Part 1. Flows traced from the code (written BEFORE the evidence)

Flow inventory (create / budget / conserve / feed back):

| Flow | Created | Budgeted | Conserved | Fed back |
|---|---|---|---|---|
| People | `popdrv(d,y)` from per-site anchors (society.jl:225, drivers.jl:60), exogenous | no | H = P/m, split into bands by fixed share tables; the rest is `over` (not placed) | nothing feeds back to P |
| Money | exists only as `spend` weights (params [trade].spend) | no income, no rent, no price | no | demand D is read only at the market review |
| Trips | `Traffic.tstep!` (traffic.jl:134) | no | per household `lph*HH*share` sums to lph per hh; entry flows do not scale with P | route hardening (T, decay 0.85) |
| Goods supply | `Trade.sources` (trade.jl:12) | independent of what households buy or produce | no | none |
| Land | parcel roles from cadastre or `choose_nuclei!`, conversion order by `bid` | no owner budget, no price | area fractions uphi/gphi; reverts after 2 empty generations | agglomeration A, view V |
| Rent | `landvalue()` geometric index x tcost x (1+0.8A) | nobody pays it | n/a (a rank) | density and band choice via percentile rank `lvr` |
| Time | 25 y generation; traffic decay 0.85/gen; traffic stops after 1850 (society.jl:182) | | | |

### Accounting bugs and one-way couplings (my list, ranked by how much I expect each to matter)

A1. **Money is a weight, never a flow.** `spend` (trade.jl:21) multiplies households into a demand
    field D. D never depends on household income, rent paid, or what the traders earn. Supply S
    (trade.jl:12) is `sqrt(P/100) * entry weight * water access`: independent of what the town
    buys. There is no circular flow (town buys, trader income, trader buys back, export base).
    Trade therefore cannot create a town, only pick a point between two fixed things. S sits on the
    entries and crossings (fixed in space), D sits on households placed by land value that was
    computed from the current market. The product peaks near the entries' centre of mass, which is
    exactly the null `ec` in G1a. 0/11 on G1a is what this structure predicts.

A2. **Rent is not paid, so no one has a budget.** `bid = lv*w*rb` (society.jl:261) is a rank. A band
    chooses a parcel by a Gaussian on land-value rank around `target` (society.jl:309), not by
    income minus rent. A poor household and a rich one never compete for the same plot. There is no
    landowner income, no lord's rent or toll revenue feeding his later choices, no church income.

A3. **Overflow households vanish.** `over = H - sum(cap)` (society.jl:286) is carried in the
    counts but gets no parcel, no demand in `Trade.review` (demv built only from placed hh,
    society.jl:208), no local trips in `tstep!`, no agglomeration. When the box (fixed 1600 m for
    every site, `HALF=800`, cadastre.jl:4) is full, the town's remaining population has zero effect
    on market, routes and land value. York (84 000 persons in 1930 in a 2.56 km2 box) and Shrewsbury
    are mostly overflow. This is also a measurement problem: see A9.

A4. **Nuclei are chosen once, from terrain, before anything else, and never revisited.**
    `choose_nuclei!` (actors.jl:32) picks the manor from prominence 0.45 + dry 0.25 + water/crossing
    0.30 over the whole box (area >= 3000 m2) and the church from dry/prominence/water + 0.30 near
    the lord. It never sees entries, routes, the warm-up traffic (which exists, society.jl:21-24) or
    where the market will be. The market is chosen later (Trade.place) and only receives a +0.30
    utility if it lies on lord land (trade.jl:66). One-way: terrain to nuclei; market and routes do
    not move nuclei. Real lords sited castles to control the crossing/route (a toll point), so the
    lord's utility lacks "on the route / controls the crossing"; only `wcnear` (crossing point or
    water, 0.30 total weight) stands in. A hill top 1000 m from the road beats a spur at the ford.

A5. **Nuclei neither attract nor generate value.** The church parcel is `special=:institution`
    (society.jl:162) and is excluded from conversion; the lord's seat is `:castle`. Neither adds
    land value (only Bohemian `node2` = church, society.jl:150), neither houses a retinue/clergy/
    garrison demand, neither is a trip destination of its own beyond the fixed weight 1.0 in tstep!
    (and those trips go to a point wherever the nucleus is, even 1 km away, so they harden roads
    toward the nuclei, which is not the same as drawing the town toward them). G6b (nuclei within
    150 m of the town) cannot pass unless the town grows toward the nuclei; nothing makes it.

A6. **The trip generator has inconsistent scales and no origin-destination logic.**
    - Entry to nucleus flow `2*we*fr[k]` with `fr = max(nw/sum(nw), 0.3)` (traffic.jl:138-141): the
      floor 0.3 means total outflow from an entry grows with the number of nuclei (crossings + 3
      locals) not with population or trade. Entry flow is independent of P (sc cancels in the
      normalisation); nucleus-to-nucleus flow `0.6*sqrt(nw_k nw_k2)` scales with sqrt(P/100);
      household trips scale linearly in hh. Three scalings in one traffic field.
    - Crossings are always nuclei (traffic.jl:137), so entry traffic goes to crossings as much as
      to the market, whatever the goods.
    - Local household trips are split among market/church/manor by node weights 1.5/1/1
      (society.jl:187-189), so a household sends 28 % of its trips to a manor 1 km away. No purpose
      mix by band (the rich go to the church/manor/market, the poor to the fields and the market).
    - Entry-pair "through" flow uses `0.5*we` with no relation to the entries' pull (what is carried
      where).
    - Trips are not tied to a budget of time or money: any extra nucleus creates trips for free.
    - Warm-up passes the same state 5 times for `Q` (society.jl:24) but `FQ` decays only in
      `through!`; trivial.

A7. **Land has no market and no sunk capital by owner.** Conversion picks the single highest bid
    first, one chunk (1.5 ha) at a time, until capacity >= H (society.jl:265-282). Owner roles
    only gate eligibility (church land locked until the dissolution year, commons until enclosure).
    No transaction cost, no hold-out, no landlord who prefers to keep his demesne, no minimum parcel
    size, no development cost versus value. Households are re-allocated from zero every generation
    (`hh .= 0`, society.jl:306), so there is no migration cost or inertia on residents; only `uphi`
    persists (and reverts after 2 empty generations).

A8. **Density is a rank function, not a rent function.** `dens = dm(y)*(0.4 + 0.6*lvr)` (society.jl:256)
    with `lvr` a percentile rank (society.jl:51-54). The core/outer ratio is fixed by construction
    (min_ratio 0.4) regardless of absolute land value; G6c passes because it is built in, not
    because anything produced it. Absolute land value never matters; city size does not change the
    gradient (a 1000-person and an 80 000-person town get the same relative shape).

A9. **Reference vs model scope (check this: possible wrong gate).** G2 divides model urban area
    (x1.38 gross/net, plus overflow households at the site's own m2/hh) by `built_extent_1930` from
    the site file (gate.jl:152-155). If that real extent is clipped to the 1600 m box (or measured
    by another rule) while the model adds the overflow beyond the box, York 11.3x and Shrewsbury
    4.96x are an artefact of the ratio construction, not of growth direction. I could not check the
    site file under the brief (only src was allowed first); see part 2.

A10. **Railway is a formula.** `station` is the vertex at route distance 450 m (250-700) from the
    market (society.jl:151-152), added as land-value node `w_station 0.4` after `d.railway`.
    Traffic stops after 1850 (society.jl:182), so the 1850-1930 market and routes are frozen while
    that period carries the largest growth (York 16.8k to 84k, Salisbury 7.4k to 26k, Shrewsbury
    14.7k to 32k). The station never sits where the real one did (typically on the edge, beyond
    the walls, on flat land) and never draws housing/industry by its own demand; it can be 450 m
    from the market on the route, which is inside the town.

A11. **Time scales.** 25 y generation with decay 0.85 per generation = a road's half-life of about
    4 generations = 100 y, so cheap early routes fade; hysteresis 3 generations = 75 y before the
    market can move, and moves only on the old route set. Plague shocks (tau 15-30 y) act on a
    25-year grid (a 25 y step cannot show a dip with tau 15 y reliably).

A12. **Gate G3 measures the centroid of `uphi*area`** (snapd.c) between snapshots 100 y apart. With
    conversion by highest bid in a fixed box and re-sorted households, the centroid can jump when
    a different cluster tops the ranking. It is not momentum: there is no mechanism that makes
    last century's growth direction persist (apart from agglomeration A, lagged one generation).

Suspects after code only (before evidence), ranked:
1. Missing circular money flow / export base: why a market is where it is is production + tolls,
   not the centroid of entries (A1).
2. Nuclei sited by terrain only, with no route/crossing/market logic and no pull on the town (A4, A5).
3. Rent/income budget missing, so band sorting and density are rank artefacts (A2, A8).
4. Overflow/box and reference-scope issues for York and Shrewsbury (A3, A9).
5. Frozen traffic after 1850 and a formula station for the rail era (A10).
6. No persistence mechanism for growth direction (A7, A12).

Part 2 below.

## Part 2. After the evidence (FINDINGS, S8b gate tables, research notes)

Findings that came after Part 1 are marked (post). Part 1 items A1-A12 stand; I add A13-A15 below.

### More accounting bugs found after the evidence

A13 (post, from trade.jl + FINDINGS S8a renders). **The market score counts route cells, not trade.**
    `winsum` (trade.jl:43) adds the S x D value of every route cell (R1) inside a 7 x 7 window. A
    place where the thinned network has many parallel cells (a "dense tangle", which the S8a/S6b1b
    renders report at the market in Ludlow and Prachatice) scores higher than a clean junction with
    the same trade. The route layer thus leaks into the market through cell count. Cheap check: rank
    candidates by max single-cell value or by window mean and see if the market moves.

A14 (post). **The charter-date market carries almost no information.** At placement (society.jl:235-240)
    D is the farm households spread uniformly over dry parcels by area, so D is nearly flat and the
    peak is the supply peak S: entries and crossings weighted 1.5/1 x (1 + 0.5 exp(-d_water/200)),
    restricted to route cells of the warm-up net. Review then moves it only 5 times in 10 seeds x
    20 (FINDINGS S8a: moves 5 per site, 15-16 of 20 seeds never move). So the 1850 market equals the
    placement, which equals S. Everything later (land value, band placement, G4, G6) is built round
    that point. The trade "market" is, in effect, a crossing/water-weighted supply peak.

A15 (post). **Hinterland is missing on the demand side.** Entries carry only goods (supply). The people
    who walk in along them to sell and buy (in a medieval market town a large share of the customers
    came from the hinterland) are not demand. All D sits on households inside a 1.6 km box. The box
    contains no villages, no rival markets, no catchment.

### Suspect list, ranked by expected effect on the failing gates

**S1. Market is drawn to the river/crossing on the valley floor; real centres stand on a terrace or
hill above it (dry, defensible, outside the flood).**
- What: flood-safety and elevation in the market/site choice, and a route cost surface that
  includes wet ground.
- Evidence: land-value.md puts quay/customs-house C +0.7 but A -0.4 (working waterfront) and
  floodplain A -0.4; London 1693 wharf trades poor, Amsterdam elites in the quiet ring. In the
  S-DEM table every real centre lies above the river by 5-46 m. Check on existing numbers (post, my
  arithmetic): ranking the 11 dev sites by "river minus centre" height (S-DEM table) against the S8b
  median market offset (dev_gate.tsv) gives Spearman rho about 0.82 (Salisbury 4.9 m/228 m, Stein
  8.7/238, Stamford 10/245, York 9.9/305, Totnes 14.6/357, Kutna 20/360, Krumlov 8/438 (the outlier),
  Prachatice 17/453, Ludlow 29/453, Shrewsbury 24/474, Tabor 46/526). The more the real centre sits
  above the river, the farther the sim's market lands from it. Also the sim offsets 245/453/453/228 at
  Stamford/Ludlow/Prachatice/Salisbury are nearly the S4 crossing-null offsets 240/463/471/86 (null
  figures from FINDINGS S4), consistent with S8a's report that the market sits at the crossing.
- Model: `Trade.sources` adds crossings (1.0) and a water-access factor (1 + 0.5 e^(-d/200)) to supply
  (trade.jl:15-16); `peak` considers every route cell (trade.jl:47) with no dryness/slope mask.
  Dryness exists (actors.jl:14) but is used only for lord/church. Traffic cost (traffic.jl:30) is
  slope + dry/wet only, so roads run along valley floors. The flood term `tcost` applies to land value
  only, after the market is fixed.
- Moves: G1a, G1b, G1c (offset), G6a, and G6b indirectly. Direction: market moves uphill/away from
  water toward the real centre on terraced sites (Ludlow, Tabor, Shrewsbury, Prachatice, Kutna).
- Cheap test: (a) the rank correlation above is already done; (b) toy run: multiply the trade score by
  `dryness` (or mask cells with flood > 0.5) in `Trade.peak` and compare offsets on Ludlow/Tabor/
  Shrewsbury; (c) switch `w_cross`/`w_water` to 0 and see how many sites move.
- Confidence: medium-high that the effect exists, low-medium that it closes the gap alone.

**S2. Founding order is reversed, and the nuclei neither see the market nor draw the town.**
- What: for 7 of the 11 sites (Ludlow, Salisbury, Krumlov, Kutna Hora, Tabor, Prachatice, Totnes) the
  histories say a lord, bishop or king planted the town, and the market was laid out at the founder's
  castle or minster gate (Ludlow: the wide market runs from the castle gates; Beresford: lay lords
  founded boroughs for rents and tolls). The founder's choice of seat is therefore a choice of the
  town's site, made with route and crossing control (toll) in mind.
- Evidence: sim-site-histories.md summary table; web: Ludlow planned around the castle, market east of
  the castle gates (journal.urbanform.org Ludlow article; Ludlow history pages); Beresford 1967 via
  summaries (lords' aim: rents and tolls). I found nothing that says rival markets or route decided
  success (that part is unverified).
- Model: `choose_nuclei!` picks manor and church from terrain only, before the market (actors.jl:32);
  the lord's toll enters the market choice only as +0.30 on the normalised trade (trade.jl:66). No term
  in the lord's utility reads entries, routes, supply or a crossing's toll value beyond a 0.30
  water-or-crossing weight. One-way: terrain to nuclei, nothing to nuclei. In the S8b dev table
  `manor_m` = 728 (Prachatice), 526 (Shrewsbury), 465 (Totnes), 347 (Stamford), 324 (Stein), 212
  (Ludlow); mean nuclei offsets 983/918/702/747/784/405 m in S6b2 (FINDINGS).
- Moves: G6b (nuclei within 150 m of the town: passes 5/11, and the passes are partly York/Salisbury
  where the town fills the box), G1 (if the market follows the seat), G6a.
- Cheap test: score each site's existing top-3 manor candidates (the choices are logged per seed)
  with an added "toll control" term = S-field value at the parcel; count how many seeds pick a
  parcel within 150 m of the trade peak. No new run needed beyond one dev batch.
- Confidence: high that the coupling is missing, medium that it fixes G6b.

**S3. The land-value field in the code is a strict subset of the researched one: nuclei have no
attraction and the nuisance/amenity terms are absent.**
- What: land-value.md (summary table) lists castle/close/town hall/cathedral as amenity +0.4-0.5 over
  200-300 m, bridgehead/gate/approach road C +0.4-0.5, quay +0.7 commercial with -0.4 amenity,
  noxious -0.8, wall/periphery -0.3, floodplain -0.4, and a saturating combination rule.
- Model: `landvalue` (landvalue.jl:109) = market + 0.45 node2 (nearest bridge, or church in Bohemia)
  + 0.4 station, times frontage, times terrain cost, times (1 + 0.8 agglomeration). No institutional
  amenity, no gate/approach term, no repulsion by noxious land on rich bands (noxious is allocated
  after the fact, society.jl:288-297, and does not feed back to land value), church parcels removed
  from conversion (`special`) with no halo. So a seat 1 km out never gains a neighbourhood, and
  nothing pulls the town toward it.
- Moves: G6b, G4 (rich band near the market), G6c slightly. Direction: towns grow toward their
  nuclei, which closes G6b; but only if S2 puts the nuclei near trade.
- Cheap test: add the +0.4 castle/church halo exp(-d/250) to `lv` (one line in `values!`) and read
  the existing G6b statistic and the distance from the nuclei to the nearest urban parcel at 1450.
- Confidence: medium.

**S4. No hinterland: demand and supply from outside the box are absent (A15, A14).**
- What: the weekly market is where the surrounding country's people and goods meet; the real
  roads leaving the box are the hinterland's access, with their traffic.
- Model: `Trade.blocks` uses in-box households only; entries are supply-only; at charter D is flat.
  The entries' ring is centred on the real market by construction (SPIKE.md caveat), so the null
  predictor (entries centroid) already holds information the trade rule ignores: entries as demand
  too would pull the peak toward their weighted centre.
- Moves: G1a, G1c (stability), hence G6a, G6b by knock-on.
- Cheap test: add demand sources at entries equal to supply sources (a weight 1:1) in
  `Trade.fields`; see whether G1a offsets fall toward the centroid null (86-324 m).
- Confidence: medium. Note this will also make the model closer to its null, not beat it; see
  "Not a mechanism" below.

**S5. Nuclei households and revenue are missing: no retinue, clergy, garrison or court demand, no tolls
or rents flowing to the lord and church.**
- Evidence: calibration-1 table 1.2: lord's household/garrison 1-3 % of persons in a castle town,
  clergy 5-10 % in cathedral/abbey towns (Salisbury, Shrewsbury abbey, Stein priory, Kutna Hora/
  Sedlec); Sjoberg/Newcastle: elites cluster near institutions (land-value.md 1.4).
- Model: lord and church are land owners only. No demand block at the manor or church (not in
  `blocks`), no population of clergy/retainers (merged into the five band shares), no income that
  feeds a lord's later foundation or extension (`rb`, `bonus_lord_planned`, society.jl:260, is a
  constant bid multiplier at one date).
- Moves: G1 (market near the seat if the seat is near the route), G6b, G4.
- Cheap test: add 1-3 % of P as band-1 households at the manor and a church block (5 % of P in minster
  towns) to the D blocks; see G1/G6a movement. Only worth running after S2.
- Confidence: low-medium.

**S6. G3 (direction): nothing in the model creates momentum or a direction after the market is fixed.**
- What: real growth direction comes from (i) walls/gates and suburbs on the approach roads, (ii) fringe
  belts (Conzen: where the edge stalls, institutional land collects, then growth leaps beyond it),
  (iii) landowner-planned extensions (estates opened at one date), (iv) station and rail yards,
  (v) the terrain (flood, slope), (vi) ownership (a block that is not for sale).
- Evidence: Conzen fringe belts and burgage cycle (Larkham & Jones glossary; Alnwick, Newcastle);
  calibration-1 3.1 (estate developers, church plots freed 1540/1785, planned estates); land-value
  note (planned extensions create an elite belt by rule).
- Model: only `tcost` (slope, flood) is a terrain direction; the station is a vertex at route distance
  250-700 m from the market (society.jl:151) added with w 0.4; traffic and markets freeze at 1850
  (society.jl:182) before the rail-era growth that is the largest in York, Salisbury, Shrewsbury; no walls
  or gates; no fringe belt; ownership blocks only by role and the two dates; households re-sorted from
  zero every generation (society.jl:306). G3 measures the centroid between 100-year snapshots (>50 m
  steps), and S4/S7 found steps in only 1-5 of 8 intervals.
- Moves: G3 (2/9), also the 1850-1930 growth shape for G2.
- Cheap test: (a) drop the freeze at 1850 (run `tick!` to 1930) and see whether any step lengthens;
  (b) put the station by a rule "on the flat land closest to the edge in the direction of the
  strongest entry in 1840" and check G3 step direction persistence; (c) count how many steps there are:
  if the typical seed has 1-3 evaluable steps, G3 is not a measurable gate (see below).
- Confidence: medium that some of this is missing, low that it is what G3 needs.

**S7. No tenure, no rent paid, no budgets (A2, A7, A8).**
- Evidence: calibration-1 section 3: land is mostly held by rent (Bruges owner-occupancy 43 -> 27 %;
  Prague owners are the upper strata; Bohemian 20-50 % renters, Cologne 80 % rented), rent and tenure
  fix who builds; calibration-2 1800-1930 owners fall to 25-35 %.
- Model: bid is a rank, bands sort by a Gaussian of rank, density is a rank function (min_ratio 0.4).
  Nothing is paid, so no band is priced out; the density gradient is the same for a 1000 or an
  80 000 person town.
- Moves: G6c (built in), G4 (band concentration), G2 (density by absolute rent), G5 weakly.
- Cheap test: make the density minimum depend on the absolute land value (not the percentile) and see
  whether G6c and G2 spread differently across small and large towns; I expect little effect on the
  location gates.
- Confidence: low for the failing measures (they are location gates); real for realism.

### Not a mechanism (wrong gate, wrong reference, wrong data), my reading

N1. **G1a (beat the entries-centroid null) is probably unreachable by construction.** The entries lie
    on a ring centred on the real market (SPIKE.md caveat), and real roads exist because the town
    exists. The centroid null therefore contains the answer. S4 found the null beats the model on
    every site; S5 found no terrain weighting beats the crossing null (best 5/11 at 300 m against
    the entries null's 10/11 within 300 m). A mechanism that cannot use hinterland and history cannot
    beat it. G1b (150 m) is already report-only. I would keep G1c (seed stability) and ask for
    "no worse than the crossing null" instead.
N2. **G2 high-end failures (York 11.3, Shrewsbury 4.96, Salisbury 3.52, Kutna Hora 2.34) look like a scope
    mismatch.** G2 divides the model's area, including overflow households outside the box converted at
    the site's own m2 per household, by `built_extent_1930` (gate.jl:152-155). My back-calculation
    from the table: York's 84 000 persons at the model's 190 persons/ha net x 1.38 is about 600 ha
    gross, so a ratio of 11.3 implies a reference extent near 50-80 ha; Shrewsbury (32 000), Salisbury
    (26 000) and Kutna Hora (15 500) back-calculate to about 50 ha as well. A real 1930 York is many
    times that. The reference seems clipped to about the frame (the S2 reference crop is +-500 m,
    about 100 ha) while the population anchors are whole-city figures (York 84 000 "site", with the
    wider 112 000 noted as not comparable, sim-site-histories.md). I could not read the site files
    (outside my brief) to confirm. If true, the same sites will always fail G2 whatever the mechanism.
N3. **G3 is a weak measure.** It needs >= 2 century steps of > 0.1 x sqrt(urban/pi); the median seed has
    1-6; the null is discrete; the model centroid is computed from a box of 1.6 km that clips growth.
    Passing is as likely a matter of how many steps cross the threshold as of direction.
N4. **G6c (core/outer density >= 1.5) and G6a are close to built in**: density is `min_ratio` + rank, and
    the market is placed on route cells.
N5. **G6b may be partly an artefact of "first core year" and of York/Salisbury filling the box**: nuclei
    near an urban parcel is trivially true when the whole box is urban (manor_m 36 at York).
N6. **Exogenous population is a design choice, not a bug**, but it means the model answers "where" for a
    given size and never "how big"; G2 over/under then reflects density constants and the clipped
    reference more than any mechanism.

### Open uncertainties

- I did not read the site JSON (built_extent_1930 scope, ring radius, entries' construction) nor any
  render; N2 is a back-calculation.
- `routes.jl` `net_from_cells` and the cadastre role dealing in `synth` were not read in detail: the
  1100 route net feeds the charter-date market and I do not know how many route cells in the real-
  market neighbourhood exist at all (a route cell is required for a candidate; S3 found only 4/11 sites
  had a junction within 150 m of the real market even for a perfect pick, for the old S0b tree; the same
  question for the grown net is not answered in FINDINGS).
- The S1 rank correlation uses 11 points and two confounded variables (relief and valley width); do not
  read it as causal until the dryness mask is tried.
- Beresford route/competition claim unverified (searched once, not found).
- Station sites, rail effects and the 1850-1930 period have no evidence in the gate (G3 steps mostly come
  from before 1850), so S6 may be untestable with this gate.

### Order I would try (cheapest first, no rewrite)

1. Compute the dryness mask test in `Trade.peak` and the A13 window test (one batch each, reading
   offsets only).
2. Add entries as demand (S4) and a church/castle halo to land value (S3).
3. Add a "toll control" term to the lord's utility (S2); only then judge G6b.
4. Re-read G1a/G2/G3 for the N1-N3 issues before more mechanism work: they may cap what any model
   can score.

## Files read

spikes/M2/society/src/{Society,society,drivers,landvalue,traffic,actors,trade,gate}.jl;
cadastre.jl lines 1-120; params.toml; SPIKE.md lines 1-78; FINDINGS.md (all);
out/S8b/dev_gate.tsv, pool_gate.tsv; docs/research/{sim-site-histories,land-value (first 140 lines),
sim-society-calibration (first 160),sim-society-calibration-2 (first 120),organic-era-populations (first 70)}.md.
routes.jl, sweep.jl, measures.jl, sheet.jl, render.jl, terrain_test.jl not read (not needed for the flows).
Web: 3 searches (Ludlow planned town; Conzen fringe belt; Beresford new towns), 4th not used.
