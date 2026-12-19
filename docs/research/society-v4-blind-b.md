# Blind strategy review B: society simulation stage 1, after gate v4 (outcome-first)

Reviewer B, 2026-12-20. I had no shell and no way to rasterise SVG, so I did NOT see the three 1850 renders as
images. For them I used the owner's verdicts plus the logs that sit next to them (ops.tsv, 1850.json header,
site JSONs). SEEN = read in a file. INFER = my reasoning.
Order note: I opened docs/research/society-stage1-blind-b.md before finishing my diagnosis (by mistake, it was
in my search results). It is the early S3-era review; my comparison with it is at the end.

## 1. Diagnosis

### 1.1 The gate table says: the model fails exactly where it is asked to place or structure the town, and passes where it was fitted

SEEN (gate_S10i2A.tsv, dev 11):
- Pass: G2 11/11, G4 10/11, G5 6/7 evaluable. These are density and class-gradient gates. INFER: they pass because
  the S10h calibration targets (persons_per_ha, housing_share, population_vs_anchor) are the same quantities, so
  they are near-tautological; the gate is "validating" something it was effectively fitted to by a different name.
- Fail: G1a 1/11 (York only), G1c 2/11, G3 2/4 (7 not evaluable), G6a 5/11, G6b 5/11, G6c 0/8, whole-site 0/11.
- The sim market is 4 to 10 times farther from the real centre than the trivial entries-centroid null at
  10/11 sites (med_off_m vs null_ec_m: Ludlow 1052 vs 233, Cesky Krumlov 984 vs 156, Prachatice 996 vs 239,
  Freistadt 1120 vs 489). A model that is worse than "average the entry points" is not a near miss, it is
  destroying information the site input already contains.
- Pool (gate_S10i2P.tsv) fails the same way (0/4 on G1a/G1b/G1c/G3). So this is not dev over-fitting; the model
  is uniformly wrong, which points at architecture.

SEEN (compare.tsv / FINDINGS S10j): of seven amendment-54 switches, `nuclei_lv`, `nuclei_hh`, `old_core` change
nothing on any gate (identical rows), `hinterland` only stabilises (G1c dist 446 to 301 m), `money` binding
turns G6c from 6/9 to 0/8, `founding` moves G6a 8 to 3. ALLOFF vs all-on differ on 2 gates, both in the
direction "fewer mechanisms is better or equal". Median offset 431 to 536 m in every variant, never below the
null. S10h calibration cut its own loss 46 to 10 and moved no gate in the right direction (G1c 3 to 2, G6c 5 to 0,
S10i vs S10i2). SEEN: 75 constants, 9 sourced, 32 calibrated, 34 proxy (S10h). INFER: the model has far more
degrees of freedom than the site inputs carry information about, and the targets it is calibrated on are
orthogonal to the gate.

The market offset history shows no learning: S4 sim 89-574 m, S9 dev 228-526, S10a 129-909, S10i2 137-1120.
Ten spikes of mechanism, same or worse. SEEN (FINDINGS S4): "G1a fails on both configs by construction (the sim
cannot beat the centroid null without terrain)", and the terrain weighting test (W1/W3) did not beat the
crossing-only null either. So the owner's own record says G1a was not reachable from these inputs, yet G1a is
still one of the pass conditions. That is a goal/gate mismatch, not a tuning problem.

### 1.2 The Ludlow log shows the market and the town are two different objects in the sim

SEEN (out/S10i/render/Ludlow/ops.tsv, 1125 and following):
- The founder picks seat (-778, 650) and market (-712, 728). The box centre is (-293, -66) with half-size 1100 m
  and the entry ring radius 656 m (Ludlow.json), so the market is 898 m from the box centre: OUTSIDE the
  ring of real approach roads, 1018 m from the real market (matches med_off 1052). Rationale logged:
  U = seat desire 0.644 + 1.0 * revenue 0.201; "market placed: through-traffic peak 0.0".
- Every charter review for 700 years says "no event: challenger peak X vs current Y": 5243 vs 28 in 1150,
  42,844 vs 169 in 1500, 158,909 vs 510 in 1850. The traffic maximum of the sim's own route graph is 100 to 300
  times the traffic at the "market", and the charter keeps the market where it was founded. Prachatice: 2106 vs 97
  in 1125 (20x). Stein am Rhein: 9169 vs 7426 (about equal; the one site where it works).
- params.toml: `n_seats = 12`: "the founder weighs his 12 best seats (by his own desire) against the market
  cells". Desire is 0.45 defensible + 0.25 dry + 0.3 water-or-crossing. FINDINGS S4 already showed "Defensible
  (prominence) is worst: it picks hills at the box edge (800-1000 m away)". The founding mechanism reintroduces
  that term as the primary filter, and the revenue weight only chooses among 12 pre-selected hill seats. The
  calibration target for this exact mechanism, castle_market_m, is in range at only 2 of 9 rows before and after
  (S10h table): the one place a target constrained founding, it did not move.

INFER: the "market" the gate measures is a pinned founder's pick (a hand-weighted seat utility, which is a
placement rule in everything but name), while the thing that actually emerges from trade, the traffic and land-
value maximum, sits elsewhere and grows the Ludlow core there. The owner's remark about the Ludlow centre "again
looks like a cluster of Voronoi-style-grown cells" fits: the dense cluster is the cadastre cells around the
traffic peak, not a place a market opened. G1a/G1c/G6a/G6b are all measured against the pinned point, so they fail
together, and stay together in every ablation (no switch moves G1a). This explains why ten retunes of the traffic
and land-value mechanisms never moved the gate: they changed the object that is not measured.

I did not verify that the traffic peak is closer to the real centre than the market is; the logs do not give its
position. This is the first thing to test (option 1).

### 1.3 Owner verdicts fit this

- "Straight lines on the east leading outside the frame" (INFER): entry stubs are extended from the ring (656 m) to
  the box edge (1100 m); routes.jl has leaf bookkeeping for that and nothing curves them. They are exogenous
  inputs drawn as if they were the town's streets. Render-only fix: clip drawing to the ring, or treat the
  outside as "hinterland" in another style. It is not a model bug and should not cost a card of mechanism.
- "Streets look natural now": consistent with the route layer being the part that has worked (least cost on a
  grid, hardening by flow). The parts that fail are siting and the cadastre geometry.
- "Show me buildings, not colourful rectangles": stage 1 emits parcels with use and class; it is not designed to
  look like a town. Judging it by eye and gating it on location mixes two questions. FINDINGS and memory
  (feedback-judgeable-checkpoints) say abstract sim maps get automatic gates, not the owner's eye. The owner is
  now judging on his own criterion (buildings), which stage 1 cannot meet by construction.

### 1.4 Do goal, gate and site inputs fit together?

No, on three counts.
1. Location vs reality (G1a/G1b) needs information the site does not carry (S4: nulls reach 150 m at 1 to 4 of
   11 sites; terrain did not help). The product input is "water + entries + crossings", so a generator on a new
   site will not know where the real market is either; plausibility, not fidelity, is what the product needs.
2. The gate is conjunctive over eight columns, and the passing ones (G2, G4, G5) are the fitted ones. The
   failing ones (G1c, G6a, G6b, G6c) are all consequences of one pinned object (1.2) or of one mechanism that
   works against them (`money` bind kills G6c).
3. The gate has been revised four times after seeing results (G3 to report-only, G1b report-only, box_center
   offset, G6b redefinition). I flag this, not as a fault, but "gate never a fitting target" is already only
   partly true; the owner should not rely on that constraint as if it were intact.

## 2. Options

### Option 1: test whether the pinned market is the whole problem (one diagnostic card, then a small fix)

Assumes: the traffic/land-value maximum is a better "centre" than the founder's seat, and the failures of
G1c/G6a/G6b/G6c are consequences of the decoupling.
Why it might fail where the others failed: it still keeps the whole 75-constant model; if the traffic peak is
also far from the real centre, the problem is the route layer and entries, and nothing here fixes it.
Cheap first test (1 card, no model change, about 1 CI run, 3 seeds x dev 11 plus the Ludlow/Prachatice/Stein
renders): log the position of the traffic peak ("challenger") and of the density centroid of urban parcels at
1850 per run. Rescore G1a/G1c/G6a/G6b/G6c with that point in place of the market. Also run once with
`[charter]` and `[founding]` both off (S10j did not ablate charter).
Kill: if the traffic-peak rescoring still gives G1c < 6/11 and G6a < 8/11 on dev, the decoupling is not the
cause; go to 3 or 4. If it passes, the fix is the founder's search (revenue evaluated over the whole route graph,
not 12 desire-ranked seats) plus a charter that yields to a persistent traffic maximum (a documented new-
marketplace event); that is a mechanism change with no placement rule, 2 to 3 cards.
Effect on the gate: G1c, G6a, G6b, G6c should move together if the diagnosis holds; G1a stays failing (see 1.1).
Cost: 1 card to test, 3 to fix. Risk: moderate; it is another mechanism round after ten.

### Option 2: re-scope the gate (owner decision; this relaxes "gate fixed")

Assumes: the stage-1 job is a plausible internally coherent town, not the historic market of a named site.
Change: remove G1a/G1b from the pass rule (they are unreachable by the project's own S4 reading) and replace them
by (i) market within 100 m of the sim's own traffic peak (coherence), (ii) market on a junction of at least
three entry routes (already G6a), (iii) G1c stability, with location vs real and the four nulls reported only.
G2 is relabelled a sanity check, not evidence. Keep G4/G5/G6. Say aloud that this is a gate revision after seeing
results, and record it in the amendment.
Why it might fail: it lowers the bar; the model still has to pass the remaining four gates, and S10i2 shows it
passes none of G1c, G6a, G6b, G6c today. By itself it changes nothing.
Cheap test: rescore the stored S10i2 rows (no run) and see how many sites would pass. Kill: below 6/11 on the new
rows means option 2 alone is no rescue.
Cost: 1 card plus an amendment. Use only together with option 1 or 3.

### Option 3 (cheapest route to a judged-good town): freeze stage 1 as an invariant source and judge buildings now

Assumes: the owner's real test is the look of the town (buildings, streets, the Ludlow core), which only a
generator that makes buildings can show, and that the invariants already passing (G2 density, G4 class gradient,
G5 noxious near water, route layer shape) are enough to drive it. Where the sim's emergent gradient fails (G6c
0/8 all-on; 6/9 with `money` cap off), take a sourced profile (Hull 1347, London 1693, docs/research) as input.
Change to the owner's constraints (explicit): the market/centre point is an INPUT to the fast generator (given,
or the sim's traffic peak, option 1), not an emergent output; and the density gradient may be sourced rather than
emergent. "No placement rules on emergent outcomes" still holds for stage 1; it is not extended to the fast
generator, whose job is to turn a centre and gradients into streets and buildings.
Cheap first test (1 card): feed the three 1850 sim outputs (Ludlow, Prachatice, Stein: density, class, route
graph, traffic peak as centre) into the existing frontage-first / growth generator spikes (spikes/M2/frontage-
first F3c, spikes/M2/growth) and render a 600 m window with buildings next to the real fabric from the pool.
One board for the owner.
Kill: if the owner's verdict on that board is still "Voronoi cells / rectangles" at the core, the shortfall is
the building generator, not stage 1, and further stage 1 work is not the blocker; or if the sim's traffic peak
gives a window that does not contain the real core, option 1's diagnosis failed.
Effect on gate: none; stage 1 gate no longer blocks. Cost: 1 card test, 6 to 10 cards if it works. Risk:
moderate; it uses stage-1 invariants that have not passed the v4 gate, so they are reported as "unvalidated" and
checked by the blind lineup on the held-out pool (stage 2's own judge), not by v4.

### Option 4: stop the emergent-society line, keep it as research

Assumes: options 1 and 3 fail their kill tests. Archive stage 1 with FINDINGS, take the sourced gradients, and
go back to a generator on given centre and entries. Cost 0 to 1 card. It is the honest fallback and costs the
fewest cards; it gives up "the market emerges", which the S4 record already says the site data cannot support.

## 3. Recommendation

Run option 1's diagnostic card now (one CI run; it is a measurement, not a retune) and, in the same window, option
3's one-card board. Decide at the following checkpoint:
- If the traffic peak passes the option-1 kill test and the option-3 board is judged better than the previous
  ones, keep stage 1 with the decoupling fixed and the gate re-scoped (option 2, owner's call) and build stage 2
  on it.
- If the traffic peak fails, descope to option 3 with sourced inputs; if the board fails too, option 4.
Do not spend a further card on any mechanism that is measured against the pinned market (no more calibration
passes, no more ablations) before the diagnostic; the ablation table already shows that is a closed loop.
Separately, fix the render (clip entry stubs to the ring); that is a side task, not a stage-1 card.
Alexey decides: option 2 (gate relaxation), and whether the market may be an input in the fast generator (option 3).

## 4. How the result should be judged

- Option 1: the five numbers (G1a, G1c, G6a, G6b, G6c) rescored on the traffic peak, dev 11 x 3 seeds, pool 4
  reported beside them; thresholds are the existing v4 ones, not new ones, so the test cannot be tuned. Say in the
  report that the gate was revised before this test.
- Option 3: one board, real fabric and generated buildings side by side, same window size, three sites; then the
  blind lineup on the pool (stage 2's protocol). The owner judges buildings; automatic gates judge sim maps.
- No numeric push in judged spikes (feedback-no-numeric-push-in-spikes): measures reported, not targets.

## 5. Open uncertainties

- I did not see the renders. The Voronoi centre and the east lines are read from the owner's words and logs.
- Position of the traffic peak vs the real centre is unknown; the log only gives magnitudes.
- Whether S10i's render ran with `[charter]` on is inferred from the "charter review" lines in its ops.tsv.
- G2/G4/G5 being near-fitted is inference from the calibration target list.
- The 12-seat founder search could be fine at other sites; Ludlow is one site, and Stein am Rhein shows the
  coupling working. Per-site breakdown of market vs traffic peak (all 11) is not in the files I read.
- The sourced density profile in option 3 must exist in docs/research at a usable resolution; I did not check.

## 6. Against the earlier blind review (society-stage1-blind-b, S3 era; read after my diagnosis was mostly formed)

Agree: part of G1 is not recoverable from water + entries + crossings; G2/G4/G5 are constants problems; route-first
ordering and the missing market feedback were real. Disagree on outcome: its recommended option A (routes and
market co-evolve, judged on ensemble) was implemented in wave 2 and the market is still 4 to 10 times worse than
the centroid null. The new finding it could not have had is that after co-evolution the traffic peak and the
charter market separate by two orders of magnitude, so more route/market co-evolution cannot help while the
market is pinned by a founder's seat utility. Its option B (re-scope) is my option 2. I did not read the other
blind reviews or the red teams.

## Files read

docs/research/society-stage1-blind-b.md (after diagnosis was mostly formed); spikes/M2/society/out/S10i/gate_S10i2A.tsv,
gate_S10i2P.tsv, out/S10j/compare.tsv; out/S10i/render/Ludlow/ops.tsv (grep), Prachatice/ops.tsv and
SteinamRhein/ops.tsv (grep), Ludlow/1850.svg (head); FINDINGS.md (S10h-S10j; grep of S4); SPIKE.md (Rules, Model,
Calibration protocol, gate v4 table); spikes/M2/realdata/sites/README.md, Ludlow.json (head and the half_m block);
src/routes.jl, params.toml, cadastre.jl, gate.jl (grep only); out/S10i/README.md.
