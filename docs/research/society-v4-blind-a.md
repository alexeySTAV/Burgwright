# Blind strategy review A (v4): society simulation stage 1 — lens: code first, measure first

Date 2026-12-20. Reviewer had no shell: nothing was run, no Julia. All numbers are read from the
tables and files named. **I viewed no render.** The three 1850.svg files are 300 KB text SVGs that this
toolset cannot rasterise, so for the visuals I rely on the owner's verdicts plus the code that draws them
and `ops.tsv` / site JSON. Marked SEEN (file and line or table cell) or INFER.

## 1. Diagnosis

### 1.1 What the gate says once you read the columns, not the pass counts

SEEN, `out/S10i/gate_S10i2A.tsv` (dev, all switches on):

- G2 11/11, G4 10/11, G5 6/7 pass. G1a 1/11, G1c 2/11, G6a 5, G6b 5, G6c 0/8, whole-site 0/11.
- **G4 and G5 pass by construction.** `society.jl:417` assigns band b to parcels by a Gaussian on
  land-value rank around a per-band target (`exp(-(lveff-btg[b])^2/(2sig^2))`) times frontage and
  distance-to-market weights. "Rich near the market" is the allocation rule, so G4 (top band near the
  market) cannot fail unless the town is empty. G5 nominates noxious parcels by
  `wprox(i)*(1-lvr[i])` (`society.jl:395`), i.e. by water proximity, then G5 measures water proximity.
  G2 is the calibrated density times a research m2/person constant (FINDINGS S9a: "the pass is largely
  the constant"). So three of the ten gate lines carry no information about emergence. Only G1, G3,
  G6a/b/c test something the model has to produce.
- **The location error is not a model-wide scatter; it is 3–4 planted sites near 1000 m.** Median
  offset, S10i2A: Krumlov 984, Ludlow 1052, Prachatice 996, Tabor 536; organic sites 137–547
  (York 137, Totnes 166, Kutna Hora 392, Stamford 381, Shrewsbury 502, Steinam Rhein 508, Salisbury 547).
  Ludlow's box is ±1100 and its entries ring has radius 656 (`sites/Ludlow.json:1253`), yet the founder's
  market is at (-712, 728) and his seat at (-778, 650) in box-centred coordinates
  (`out/S10i/render/Ludlow/ops.tsv` line 2): 1014 m from the box centre, i.e. well outside the ring on which
  the real approach roads cross. The founder lays a 1313 m road to it (same line). Prachatice: seat and
  market at (906,-312)/(908,-308), road 929 m (`Prachatice/ops.tsv` line 2).
- **The sim's own economics reject the chartered site, and the charter lock keeps it.**
  `Prachatice/ops.tsv` lines 25–112: "challenger peak 2105.6 vs current 97.2", then 4088.9 vs 338.2,
  10724.7 vs 1907.1, 16514.3 vs 2247.4 — the best site by the trade score the model itself uses is
  7–20× the chartered one, every generation, and the amendment-59 charter lock (`trade.jl:145-158`,
  `frozen`) holds the market in place. Founding (seat desire + revenue at the charter date, D flat) and
  review (S×D on a grown town) are two different objectives; the charter makes the first one final.
  Everything downstream (land value, band layout, G6a/b/c, G3) is built round that point.
- **Regression from the S9b2/S9d baseline.** Planted sites, median offset, S9d "both" (FINDINGS S9d) →
  now: Ludlow 366 → 1047 (S10i, switches off) / 1052 (all on); Prachatice 682 → 984/996; Krumlov 385 →
  992/984; Tabor 583 → 910/536. S9b2 sim offsets at the other sites (128–473, median 256) vs now (median
  of site medians ≈ 508). The nine weeks of mechanism work did not reduce the location error; at planted
  sites it roughly tripled. Causes between S9d and S10i are not isolated: S10g3 founder's road, S10h
  constants (`trade.sup_len` 60→75 etc.), S10m1 charter lock. S10j ablated flood and founding, not the
  charter or the founder's road, so the ablation cannot name it.
- **Three of the seven amendment-54 mechanisms do nothing the gate can see.** `out/S10j/compare.tsv`:
  `nuclei_lv`, `nuclei_hh`, `old_core` off give identical median seed distance (301.2) and median offset
  (535.5) to all-on, and identical G1/G4/G5/G6a/G6c counts (G6b 5→4 for nuclei_lv only). ALLOFF
  (445.8 / 483.6) equals "hinterland off" exactly. Also S10i (switches off) vs S10i2 (all on):
  Krumlov 992/984, Ludlow 1047/1052, Steinam Rhein 508.45/508.45, Totnes 166.07/166.07, York 137.25/137.25
  — to the metre. The market is fixed upstream by founding/trade/calibrated constants; the switches only
  act on households after the fact.
- **Calibration could not move the one location target and moved the mechanisms' own targets.**
  S10h table: `castle_market_m` 2/9 in range before, 2/9 after; `market_height_m` 32/33 → 32/33. What
  moved is `housing_share_1850` 83 → 165/165 and `inbox_share_1930` 22 → 33, quantities defined by the
  `[money]` constants being fitted (`money.cover`, `yield`, `lv_exp`). Loss 46 → 10 is the fit of a
  mechanism to its own outputs; the effect on the gate was G6c 5 → 0, G1c 3 → 2, G6a 6 → 5, G6b 6 → 5
  (S10i vs S10i2 lines).
- **G6c failed by calibration, not by accident.** `society.jl:349-356`: with `bind`, storeys =
  `1 + max(0, yield*relf*payback - 1)/storey_cost`, `relf = (lv/lv_median)^lv_exp`. S10h pushed `lv_exp`
  0.5 → 0.375 and `cover` up; a flatter exponent flattens the centre–edge storey ratio. No calibration
  target constrains the gradient (and may not, under the protocol), so the fit satisfied housing share by
  flattening density. Red team B A8/N4 predicted this ("G6c passes because it is built in"): removing the
  built-in `min_ratio` rank exposed it (G6c 6/9 → 0/8 with `money` bind, compare.tsv). Separately, G6c is
  not evaluable at 3 of 11 dev sites (Ludlow, Prachatice, Steinam Rhein: NaN) because fewer than 5 urban
  parcels sit within 200 m of the market. See 1.3.

### 1.2 Why the location cannot come out of these inputs (and what that means for G1a)

SEEN: S4 nulls, S5 terrain test (best weighting 5/11 within 300 m), S9b2 ("the sim's offset did not
follow the move of the null": nulls rose by up to 300 m, sim offsets did not), S10j (no switch moves G1a;
offset 431–536 in every variant), pool offsets 300–1120 m. SEEN `trade.jl:97-107`: the market is the
argmax over hardened route cells of a 7×7-cell window sum of S×D, with S = sum of entry/crossing weights
× exp(-route cost / sup_len) (sup_len 75 cells ≈ 600 m) and D = household spend at 240 m blocks
(dem_len 40 ≈ 320 m). INFER: with both length scales the size of the whole ring (656 m), S is nearly flat
inside it; at the charter D is flat as well; the peak is then wherever hardened-route cell count and
crossing/water bonuses are largest (Red team B A13/A14 said this; S10j confirms the constants and
switches do not change it). The only information about the real origin in the input is the entries ring
(centred on `box_center`, 300 m from the origin by construction), crossings, water and a 30 m DSM. S5 shows
terrain does not carry it; the entries centroid already sits 60–420 m away. G1a ("beat the centroid null",
`gate.jl`) therefore asks the model to out-predict the one input that contains the answer, using inputs
that do not. It has failed identically in every version (v1 0/11, S9b2 4/11, S10i2 1/11) and the 4/11 of
S9b2 came from the null rising, not the sim improving. I agree with Red team B N1 and Blind A §1.1: G1a is
not a measure of the model; I would add that G1c, G6a and G6b inherit the same location and therefore the
same flaw.

What the 1000 m planted-site offsets add: those are not "information-limit" errors (a ring-bounded guess
would be ≤ 950 m by geometry, a centroid guess ≈ 300 m). They are a **domain error**: seat and market
choice runs over the whole ±1100 m box (S5 already found "defensible = prominence picks hills at the box
edge, 800–1000 m away"; the founder's seat desire reuses the same terms, `actors.jl` per Red team B A4), so
the founder picks the box's edge. That is fixable without any placement rule.

### 1.3 Why the centre of Ludlow looks like "Voronoi-style cells", and why there are straight lines

SEEN `cadastre.jl:157-171, 199-243`: every parcel is a leaf of `carve!`, a recursive split of each route
face along the long axis with jittered angle (±0.12 rad) and split fraction 0.38–0.62 until area
≤ `50000 + 70000*rnd` m² = **5–12 ha** (`cadastre.jl:221`). A 5–12 ha cell is 220–350 m across; the whole
medieval core is about that radius. Urban land is these cells (fraction-filled) and households are counted
per cell (`society.jl:383-386`: greedy fill of parcels in descending land-value rank). The cadastre is drawn
before and independently of the simulation; the sim only picks which cells convert. So at the centre the
render shows irregular convex cells at field scale, by construction, and the gradient the gate wants
(200 m vs 400–800 m rings) has fewer than 5 cells in the inner ring on small towns (G6c n/e). INFER: this
is the owner's "cluster of Voronoi-style cells, even though they look natural"; no stage-1 mechanism change
will remove it. It needs a finer urban unit (plots/frontage), i.e. stage 2 or a stage-1 resolution change.

SEEN `routes.jl:183-185` and `409-415`: every entry gets a straight spur from its snapped cell radially
away from the frame origin to the box edge (`proj_box`, `d = e/|e|`); dangling leaves also run to the nearest
box point (`routes.jl:191-200`). Entries sit on the ring (r = 656 at Ludlow) and the box is ±1100, so each
entry gets ~450 m of straight, unhardened, flow-less line that is nonetheless in the planar graph, the
faces and the frontage classes. This matches "straight lines on the east leading out of the frame" and is
also Blind B's 2026-12-17 note ("the origin leaking in through the back door"); it was never fixed.
Note that after S9b2 the frame origin is `box_center`, so the leak of the real origin is gone, but the
artefact (radial, straight, to the box edge) remains. It is an input-boundary stub, not a model output, and
should not be drawn or used for frontage.

The owner's "I'm a building guy" is a statement about stage 1's output type: parcels with households per
band cannot show buildings. It is not something any of the options below can fix inside stage 1.

### 1.4 Constraints check

No placement rule: `btg`/rank-target class layout (society.jl:417) is a prescribed layout in the same sense
as the removed centrality term; it makes G4 pass and costs nothing, but it should not be sold as emergence.
Gate-never-fitted: the gate was re-defined at v2/v3/v4 and sim variants were picked by dev whole-site count
at S9d ("Pick by dev whole-site count: both (1 vs 0)"), which is gate selection; amendment 54 closed that,
but S10j's ablation (which names mechanisms to drop) is again gate-driven. Fine as diagnosis, not as fitting.

## 2. Agreement and disagreement with earlier reviews (read after the above)

Agree: Blind A/B and Red team B N1: G1a is ill-posed by the site format (they predicted "expect G1 near
the centroid baseline, not a pass"; that is what 10 gate versions show). Red team B A8/N4: G6c was built in
(confirmed by the 6/9 → 0/8 swing). Blind B diag 2: radial spurs from entries (still in the code). Red
team A F3/F15 (market locks in; inherited cores): implemented as amendments 59 and `old_core`.
Disagree: both blind reviews recommended building route/market co-evolution and (Red teams) money, nuclei
halo/households, hinterland, inherited cores. All were built; I find three of them inert and one harmful to
the gate. Their ranking of "expected effect on the failing gates" was wrong: the information-limit reading
was right and the missing-mechanism reading was not. Blind A's Option C (terrain) was run as S5 and killed.
Red team B S1 (dryness mask) was built as `[flood]`; it improved market height and worsened offset. New here:
the domain error at planted sites, the charter lock vs review contradiction, G4/G5 by construction, the
resolution mismatch (5–12 ha cells), and that the calibration protocol targets mechanism-defined quantities.

## 3. Options

### Option 1 — Decisive pin test, then split the gate (recommended)

Assumes: the failures divide into "where the centre is" (not recoverable from the inputs) and "what the
town looks like given a centre" (the part later stages need). Pinning the centre separates them.
- Do: add a spike-only `S_PIN` switch; the charter site and market come from a driver field in the site
  JSON (nearest hardened route cell to the real market point, like the foundation date: an exogenous
  historical fact). Run dev 11 × 3 seeds on CI with the S10i2 config, one variant. In the same CI batch add
  a **null allocation** variant: same parcels, same population, households placed by a random permutation
  (and by distance to `box_center`) instead of rank targets. Report G2/G3/G4/G5/G6b/G6c for pinned, and
  G4/G5/G2 for the null.
- Why it might work where others failed: every earlier card changed the model and read a gate that is
  dominated by location; none held location fixed or checked whether G4/G5/G2 are non-trivial.
- Reads: if with the market pinned G6b ≥ 8/11, G4 ≥ 8/11, G6c ≥ 6 of the evaluable and the null fails G4
  (< 4/11), then the downstream machinery works and location is a separate, honestly-limited problem. Then
  the product reading is: market = input or one of the sim's top-k trade candidates (an owner decision, it
  relaxes "the centre is not given" for the product, not for G1c); G1a is dropped, G1c/G6a stay. If G6c
  stays ≤ 3/11 or the null passes G4/G5, the density/class mechanism is itself broken and Option 3 or 4.
- Kill criterion: pinned G6c < 4/11 and G6b < 6/11, or null G4 ≥ 8/11 → stop calling G4/G5 evidence and
  go to Option 4.
- Cost: 3–4 cards (driver + switch 1, null allocation 1, CI run via ci-runner 1, table 1) and ~1 CI batch
  (the S10j shape, ≈ 33 job-hours was a calibration pass; a 11×3 run is a fraction). Gate change: G1a
  demoted to reported; G1c/G6a/G6b/G6c read conditional on the pin; no change to G2/G4/G5 definitions but
  annotated "by construction unless the null fails".
- Risk: the owner reads pinning as violating "the centre is not given". It is stated as a diagnostic; the
  product decision stays his.

### Option 2 — Bound the choice domain and reconcile founding with review (cheap, keeps the owner's premise)

Assumes the 1000 m planted-site errors are a domain and objective-consistency bug, not an information limit.
- Do: (a) restrict seat, church and market candidates to the entries ring disc (or hull), a boundary
  condition from the site contract, not a location rule; (b) make the founder's revenue term use the same
  S×D field the review uses, evaluated with D at the first settled generation (not flat D) or at the
  population anchor + 1 generation; (c) one-line ablation `S_CHARTER=off` and `road_best=0` to isolate which
  of S10g3/S10h/S10m1 produced Ludlow 366 → 1047. Run the check trio plus Krumlov/Tabor/Salisbury, 3
  seeds, local ≤ 10 min per batch.
- Falsifies by: planted-site median offset (Krumlov, Ludlow, Prachatice, Tabor) from ~1000 to ≤ 500 m
  (what ring-bounded guessing would give anyway), and the challenger-vs-current ratio in `ops.tsv`
  ("charter review" lines) < 3. If offsets do not fall, the objective in (b) is the cause, not the
  domain; if they fall to ≈ 450 m and G1a stays ≤ 3/11, G1a is confirmed as an information limit.
- Gate effect: G1b/G1c/G6a/G6b up at 3–4 planted sites; G1a at most +1–2; G6c and G3 unchanged;
  whole-site pass stays ~0/11 (G6c and G3 remain).
- Cost: 3 cards. Risk: low; fixes a real defect but does not make stage 1 pass the gate, and does not
  touch the owner's visual complaints. Best run as the second half of Option 1's decision.

### Option 3 — Give stage 1 a fine urban unit (resolution change)

Assumes the owner's complaint and the G6c n/e at three sites are the same defect: 5–12 ha cells cannot
carry a medieval core.
- Do: when a parcel converts to `:urban`, replace it by frontage strips (burgage plots, 8–15 m × 30–60 m
  along its route frontage, backland by `density` era) and count households per plot; density gradient
  then comes from plot depth and backland infill; G6c becomes evaluable. This is the "streets and buildings
  one fabric" direction, and it overlaps stage 2.
- Cheap first test (1 card, no model change): set the `carve!` target to 6–14 k m² (`cadastre.jl:221`),
  run the check trio × 1 seed, report runtime, G6c evaluable and ratio, and look at the Ludlow render once.
- Kill: runtime > 10 min/site (parcel count ×8–10 hits `parcel_geo`/`capf` loops), or G6c ratio < 1.2 on
  all three, or the render still reads as cells.
- Cost: test 1 card; full change 8–12 cards. Risk: high. It re-enters the territory of the killed
  cogrowth and archived growth waves. Gate effect: G6c evaluable on 11/11; the rest unchanged.

### Option 4 — Stop/descope stage 1 as a gate project; start stage 2 on what works

Honest if Option 1's pin test fails, or if the owner prefers to see buildings now.
- Keep: traffic-hardened routes (owner: "really natural in curvature, noise and form"), DEM cost surface,
  the trade gravity as an advisory market-candidate generator, drivers and shocks, band budget tables as
  research inputs. Drop: calibrated `[money]/[founding]/[charter]` as claims of emergence; mark G4/G5/G2
  "by construction"; derive the invariants stage 2 needs (class mix by distance and frontage class,
  centre-to-edge density, burgage depth by era) from the research notes with ranges, and take the market
  as an input or a top-k candidate.
- Cost: 2 cards (amendment + status) then stage 2 starts; saves the CI cost of a 4th calibration. Risk:
  abandons the "class/generation sim as invariant source" ambition; stage 2 quality then depends on the
  hand-fed gradients. Gate effect: replaced by a stage-2 gate.

## 4. Recommendation

Option 1 first (with Option 2's three-card block as the second variant of the same CI batch), decision by
the pin/null readings; default to Option 4 if the pin test fails. Do not run another calibration or add
mechanisms before that: every added mechanism since S9d changed G6c/G6a for the worse or not at all, and
the dominant error is a domain/lock-in bug plus an unreachable gate line. Also fix the entry spurs
(`routes.jl:183-185, 191-200, 409-415`): end routes at the entry or at the ring and do not use the stub in
`finish_net` faces or frontage classes; one card, and it directly answers the owner's second remark.

## 5. How to judge

- By the pinned run, not the pass count: G6b, G6c, G3 conditional on the pin; the null variant for G4/G5/G2.
- By challenger/current trade ratio in `ops.tsv` (should be near 1 after Option 2) and by planted-site
  offset ≤ ring radius.
- Judge location only against its information limit: a result equal to the entries-centroid or box-centre
  guess is not evidence for a mechanism (box centre is exactly 300 m from the origin by construction).
- Look at the render once per change at 3 sites before reading numbers, after the spur fix.
- Pool once at the end (4 sites), unchanged from the protocol.

## 6. Open uncertainties

- I could not view the SVGs or run anything; the 1.3 explanation of the owner's visual remarks is from code
  and parameters, not from looking.
- The Ludlow/Prachatice founder coordinates are box-centred; `half_m` for Prachatice was not read, so I
  state "outside the ring" for Ludlow only (ring 656, seat 1014 m from centre).
- Cause of the 366 → 1047 regression is not isolated (S10g3 vs S10h vs S10m1); S10j did not ablate
  charter or founder road. Different S9d and S10 gate versions (v3 vs v4) may differ slightly in the offset
  column; both are median-of-seeds distance from the origin.
- Whether the null allocation will pass G4/G5 depends on how they are scored; I have argued by the
  allocation code, not measured it.
- G2 passes may partly reflect calibrated density; `sim_urban/uncapped` ratios 0.53–7.2 show the extent
  disagrees at several sites even when G2 passes.

## Files read

spikes/M2/society/SPIKE.md (lines 1-135, 1130-1180); FINDINGS.md (S3, S4, S5, S-DEM, S8a-S10j, lines
108-352 and 586-676); out/S10i/gate_S10i2A.tsv, gate_S10i2P.tsv, gate_A.tsv; out/S10j/compare.tsv;
out/S10i/render/Ludlow/ops.tsv, Prachatice/ops.tsv (grep), Ludlow/1850.svg (first 12 lines; not rendered);
src/routes.jl (60-460), traffic.jl (1-250), trade.jl, landvalue.jl, cadastre.jl (1-40, 150-280),
society.jl (320-445), params.toml (grep [trade], [market], [founding]); realdata/sites/Ludlow.json (grep);
S9d summary_dev.tsv (grep). After the diagnosis: docs/research/society-stage1-blind-{a,b}.md,
society-red-team-{a,b}.md. No web search.
