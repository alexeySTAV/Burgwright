# Blind review A: society simulation stage 1 (location, extent, growth direction)

Reviewer note: no shell was available, so nothing was run. Numbers marked (hand) are my arithmetic
from the site JSONs and S3's reported results; they need a one-line script to confirm.

## 1. Diagnosis (from the evidence, before options)

Seen (files):
- S3 baseline market offsets from the origin (FINDINGS S3): Krumlov 481, KutnaHora 232, Ludlow 428,
  Prachatice 457, Salisbury 89, Shrewsbury 383, Stamford 215, Stein 323, Tabor 300, Totnes 372, York 213.
- Site contract (sites/README.md): every entry lies on a circle of radius `ring_radius_m` centred on the
  origin (Ludlow entries all at |p| = 656 m). The origin is the real market.
- Entries' plain centroid, no simulation at all (hand, from the 11 JSONs): Krumlov 290 m from the origin,
  KutnaHora 286, Ludlow 323, Prachatice 255, Salisbury 86, Shrewsbury 188, Stamford 63, Stein 208,
  Tabor 222, Totnes 60, York 140. Within 150 m: 4/11 (5/11 at 190 m, 10/11 at 300 m). Median 208 m, and the
  sim's S1 median was 213 m.

Inferred:
1. **G1 is not an information-feasible test on this site format.** The only location information in the
   input is the entries (plus water and crossings). A null predictor "entries centroid" already reaches the
   same ceiling (4/11) that S3 found for the junction-pick (4/11), and beats the sim on 10 of 11 sites. A
   mechanism that does better on G1 by using the entries' geometry (circle fit, ray intersection of
   bearings, gravity centre) would be reading the ring that the contract built around the origin, which
   is the leak SPIKE.md already warns about, not emergence. Real market points are fixed by things the
   input does not contain: castle or minster position, the defensible or dry spot, a mine, a planned
   foundation (Ludlow's market sits outside the castle gate on the hill; Salisbury was a bishop's
   foundation on a chosen meadow; Tabor a hilltop; Krumlov a meander). Historical accounts of town sites
   list exactly these: crossings, castle/monastery/cathedral nuclei, defensible high ground, dry
   ground, route crossings (Herefordshire Through Time, "the origin of towns"; Wikipedia, Market town).
   With no terrain and no nucleus, G1 at 150 m on 8/11 has no route to a pass except by tuning to the ring.
   This is a diagnosis of the gate and the inputs as much as of the simulation.
2. **The S3 architectural finding (market picked among 3-6 skeleton junctions) is true and still matters
   for the product**, but fixing it lifts the ceiling only from "junctions near the market" to "the centroid
   baseline" (about 4-5/11), not to 8/11.
3. **G3 has no mechanism and a weak definition.** Land value is a static function of route distance to a
   market fixed at foundation, with no feedback from what has been built. Core-first filling around a fixed
   point is isotropic, so the next strip converted decides the bearing. That is noise by construction. Also
   "fewer than 2 qualifying steps fails" makes Krumlov, KutnaHora and Salisbury fail on a measurement
   artefact (shifts under 50 m), not on direction. And real towns' century-step persistence is not known
   for the 11 sites; G3 has no real-world counterpart to be matched against.
4. **G2 is a unit mismatch** (net parcel density vs gross built extent), already shown to be constants
   (corr -0.88 with density.max). Do not spend architecture on it.

## 2. Options

### Option A: re-baseline the gate, keep the architecture (cheap, do first)
Assumes: stage 1's real job is producing a plausible town site, size and growth pattern from the inputs,
and that G1 and G3 as written do not measure that.
Changes (no new mechanism):
- G1 becomes a *baseline-relative and plausibility* test. Report offset to origin next to the null
  predictors (entries centroid, class-weighted centroid). Pass = (market on dry land, inside the ring,
  not within 300 m of the box edge, at a route confluence or crossing) and (offset no worse than the
  entries-centroid null + 100 m, or <= 300 m) on >= 8/11. Add seed spread (3-5 seeds): the market
  position's spread must be below ~0.25 ring radius.
- G3 becomes: step threshold relative to town radius (shift > 0.1 x equal-area radius) over 50-year steps,
  and persistence measured on cumulative displacement; fewer than 2 qualifying steps is "not
  evaluable", reported, and does not count as fail; G3 is judged only where evaluable, with a required
  number of evaluable sites (>= 6).
- G2: add a gross-to-net factor (plot + street + yard coefficient) as one research constant, then the 34
  sets that already pass G2 stay valid.
Why it might fail where others failed: it can't fail technically; it can fail politically (it looks like
moving the goalposts). Mitigation: the null-predictor table is the justification, produced before any
change, and the owner approves the gate change (gates are his).
Cheap first test (1 script, ~30 min of one card): compute the null-predictor table above for all 11 sites
with `src/gate.jl`'s style (confirm my hand numbers), plus the seed-spread of the baseline market
(S3 shows 1-4 distinct positions per site over 121 sets, so spread across constants is already small).
Kill criterion: if the entries-centroid null passes G1 at 150 m on >= 8/11 (my hand count says 4), then
G1 as written is feasible and Option A is dropped for G1.
Cost: 1 card (sonnet) + an owner decision on the gate text. Judge by: the table, and that the re-gated
baseline fails honestly where it should (G3 persistence).

### Option B: make town, market and routes co-evolve (mechanism change; no new input information)
Assumes: location and growth direction should emerge from accumulated mass and accessibility, which is
how the closest published models work (Barthelemy and Flammini 2008: density and roads co-evolve, no
global cost function; Weber et al. 2009 and Emilien et al. 2012: each new house attracts road, each road
attracts houses; SimFeodal: attraction poles, castles and churches, produce agglomerations; Schweitzer and
Nanumyan 2016: urban structure and transport co-evolution). Specific changes:
1. Replace "pick a junction by betweenness" with a **market-access field** over every dry cell:
   gravity sum over entries (class-weighted, main > street) of exp(-least-cost distance / lambda), cost
   surface with water blocked except at crossings, plus bridgehead and manor/church terms. The lord
   (foundation) takes the field's argmax; routes are then (re)built as least-cost paths to that point, so
   roads converge on it and a junction exists wherever the market is. This removes the "4/11 junctions"
   ceiling.
2. Make land value **endogenous**: accessibility = sum over built households of exp(-d/lambda) (agglomeration),
   updated each generation, with route reinforcement along corridors that carry flow. The market can
   move or a second market can appear when the field's argmax shifts by more than a threshold (S3's
   ranked mechanism 1 and 3). Persistence of direction then comes from feedback, not a fixed point.
Evidence it would help: S3's trace says growth is pinned and noisy because nothing in the world responds
to what was built; G5 and G4 already pass as constants so nothing else needs to move.
Why it might fail where others failed: it adds lock-in, so the market's position becomes seed-dependent
and G1 spread grows; and it still has no information beyond the entries, so G1 at 150 m will still sit
near the 4-5/11 baseline. The earlier "centrality pull" (S2) was the same information and the owner
rejected it as a rule; here it is a gravity field over a cost surface, which is a mechanism, but the owner
may see it as the same thing. Ask him before building.
Cheap first test (before touching society.jl): a standalone script computing the market-access argmax
(step 1 only) on the 11 sites on an 8 m grid using the existing route cost grid. Report offset to
origin beside the entries-centroid null.
Kill criteria: (a) argmax offset median > 250 m or fewer than 4/11 within 150 m: step 1 adds nothing,
drop it and keep only step 2; (b) after step 2, persistence (Option A's G3) on < 6 of the evaluable sites,
or seed spread of the market > 0.4 ring radius on > 3 sites: stop and go to Option C or A alone.
Cost: 3-4 cards (field+argmax test; routes rebuilt towards the market; endogenous land value;
sweep re-run). 1 card is the cheap test.

### Option C: add site information (terrain and nuclei), the only way to make location *determinate*
Assumes: if the owner wants market position within ~150 m, the generator must be told or must derive
where the castle/minster/defensible dry ground is, because history chose the market there.
Changes: fetch Copernicus GLO-30 (already approved, spike-only) for the 11 sites; add a site score
(height above floodplain, promontory/meander bend, slope, distance to water and crossings) from which
the sim's *founders* (lord, church) pick nuclei; the market emerges at the gate of the lord's nucleus
or at the route node nearest it (SimFeodal-style attractors). Terrain also gives growth direction (uphill,
away from floodplain) and a defensible-spot mechanism for G3.
Why it might fail: Ludlow, Stamford and Totnes sit on promontories above river bends, but Salisbury is
a flat meadow by a bishop's decision, and Shrewsbury/York are on a meander and a confluence; a terrain
score would pick the wrong spot on plain sites and may give a 150 m hit on only 5-6/11. It also changes
the product's site contract (users supply water and entries, not DEMs): an owner decision, and a
synthetic terrain gives no information. Terrain is the one thing the brief says the site does not give.
Cheap first test (zero sim code): fetch the DEMs and, per site, compute a plain site score (elevation
above nearest water, local prominence in a 300 m window, distance to a crossing) and report its argmax
distance to the origin. No simulation, 1-2 cards.
Kill criterion: argmax within 300 m of the origin on fewer than 7/11 sites: terrain score does not
explain the site, drop C.
Cost: 4-6 cards plus the DEM fetch and an owner contract decision.

(Stop/descope on stage 1 as a whole is not honest: G4, G5 pass on 9-11/11 at the baseline and the class
map is a sound basis for stage 2; it is only the location claim that needs reframing.)

## 3. Recommendation

1. **A now** (1 card): compute the null-predictor and seed-spread table and take the re-gate to the owner.
   It costs almost nothing, it prevents spending cards on a target the inputs cannot determine, and it
   makes G1 and G3 measure something real.
2. **Then B, steps 1-2, with the cheap test first.** It is the right architecture for a fast generator
   (the invariants stage 3 will mine need roads that converge on the market and growth that depends on
   what exists), and it addresses the S3 ranked mechanisms 1 and 3 directly. Expect G1 near the centroid
   baseline, not a pass at 150 m.
3. **C only if the owner wants the market placed to ~150 m on given inputs**, because that needs new
   information, not more mechanism. Run its zero-code terrain test first; it is cheap.

## 4. How to judge the outcome

- Everything is judged against the **null predictor** (entries centroid), not against zero offset: a
  mechanism that doesn't beat it carries no information.
- Treat any entries-geometry predictor reaching <= 50 m on most sites as a ring leak, not success.
- Stage 1 passes when: re-gated G1 and G3 on >= 8/11 evaluable, G2/G4/G5 as before, seed spread reported,
  and the 4 pool site JSONs run once afterwards.
- Look at the board of markets and roads for 3 sites per change before any numbers (house rule: look at
  renders).

## 5. Open uncertainties

- Entry bearings: I checked Ludlow only; its bearings do not point at the origin (the roads wind), so
  bearing-ray intersection is probably weak, but it was not measured on the other 10 sites.
- My centroid numbers are hand arithmetic. Salisbury 86, Stamford 63, Totnes 60 and York 140 sit near the
  threshold; a script should confirm them.
- Real century-step growth for these towns is not in the data; I cannot say whether the real towns would
  themselves pass the original G3.
- Whether the owner will accept a gravity field over a cost surface as a "mechanism" rather than a placement
  rule is his call; I cannot decide it.
- Prior-art citations are search-summary level (SimFeodal, Schweitzer and Nanumyan, Barthelemy and Flammini
  as summarised in docs/research/sim-architectures.md); no full text read here.

## Files read
docs/research/society-stage1-strategy-brief.md; spikes/M2/society/SPIKE.md; spikes/M2/society/FINDINGS.md;
docs/research/sim-architectures.md; spikes/M2/society/src/landvalue.jl; spikes/M2/realdata/sites/README.md;
spikes/M2/realdata/sites/*.json (entries only; Ludlow also crossings). Web: two searches (town site
selection; ABM market-town emergence).

Sources: https://htt.herefordshire.gov.uk/herefordshires-past/the-medieval-period/towns/the-origin-of-towns ;
https://en.wikipedia.org/wiki/Market_town ; https://hal.archives-ouvertes.fr/hal-02918535v1 (SimFeodal) ;
https://arxiv.org/pdf/1606.04707 (Schweitzer and Nanumyan, co-evolution of urban structures).
