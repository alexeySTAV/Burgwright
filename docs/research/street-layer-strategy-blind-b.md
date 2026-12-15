# Street layer strategy, blind review B (2026-12-16)

Reviewer B, independent. Read only the files listed at the end. Everything marked SEEN comes from a render or a findings file; INFERRED is my reading.

## 1. Diagnosis

### What real towns have that ours lack
SEEN (S1/B1/G-era renders, S1 FINDINGS):
1. **Street length per area is 3-5x ours, and every gap has a way through.** Real windows have built cover 0.25-0.45, product 0.08-0.12 (S1). In real panels (B1 C/G, S1 A/B/C) blocks are 30-100 m across and irregular. Product panels (S1 D/E/F, G-era a/b) have a few long streets enclosing 150-250 m empty interiors. Even W2c/F3c (cover 0.16-0.23) were named.
2. **A third street class that we do not produce at all: footways, ginnels, service lanes, yard entries.** The B1 frontage tables show footway and service edges are a large share of real graph length (footway/r1 610 m, service/r3 880 m in Salisbury-1). The product has no footway class (S1 adapter note), so B1's footway rules never fire. This is the cheapest explanation for "empty interiors" and "set too far from the streets" that Alexey keeps naming.
3. **Direction varies continuously and locally.** Real streets bend around a church precinct, a castle, a river bend or an old field boundary (B1 C, G; S1 A, C). Ours are either straight (product, F3c, G-AP1) or ring/rectangle (W2c, product ring road in G-era a1/b1). G-AP1 plus F3c share one coherent local frame, which reads as a distorted grid (Alexey's words).
4. **Non-street objects shape the network.** Churchyards, castle precinct, market infill islands, water edges. Real fabric is the residue between such fixed things. In our renders the market frame is bare in every era (G-era), which is wrong for the land that is built first in any real town.
5. **Era history is visible in the network.** In York (G-era R) there are rank-ordered street widths and lanes cut through later. Ours has one skeleton at all dates (G-era a1-a4: identical streets, only plots change; the 1250 panel is a ring of empty carriageways).

INFERRED:
- Alexey names generated panels "from patterns regardless" (CP-A-M2-3). Six different generators (product, F3c, W2c, G-AP1, W-variants, O2b) were all named, each for a different visible cause (sparse, ladder, ring, grid, collage). The common factor is that **each is a single-pass synthesis of the final-state graph from an abstract rule set**, and each rule set leaves its own signature. A rule set strong enough to hide its signature is likely as hard as the town itself; this is why metrics passed while eyes failed (progress file: numeric passes hid the cp6-cp7 decline).
- The failures are not random: sparsity (no footways, no ginnels), one-frame directionality, and bare high-value land are three separable defects. None of the attempts addressed all three; the one that looked best in S1 (F3c, "best of five") added density.
- Era growth is not a separate problem from the generator: the product's 1250 panel shows what happens when a 1930-sized skeleton is cut down to "less plots".

### Evidence that the plot layer is not the bottleneck
B1 passed on real streets (1 of 5 named, one real named as generated). In O1 real streets plus plots were named 3/3 before the B1 rework, so the ceiling is noisy: on a 5-panel sheet one pass is not strong evidence either way (INFERRED; small n).

### What I disagree with in the brief's premises
- "Real streets plus our plots passes" is the ceiling; the street generator should be judged against that control on the same sheet, not against real towns alone (section 4).
- The lineup has leaked: real panels contain channels, round squares, and recognisable layouts (progress file, B1 and S1). Generated panels without them are separable by elimination. This inflates every fail.
- The "earlier agreed fallback" (authored skeleton) is not a defeat. For a medieval core the skeleton of a real town is a small number of decisions (spine routes, market, precinct, a few lanes), and the plot layer then supplies most of the ground-truth texture. It is cheap to try seriously.

## 2. Options

Common to all options (cheap, do first, independent of the street method): **streets carry a birth era and a class-by-era width** (`bornBy`, `widenedBy`, optional `removedBy`), and the product renders a settlement at era E as the subgraph with bornBy <= E. This makes "streets grow by era" a data property rather than a growth simulation. It also fixes the empty-1250 look, because a 1250 town then has only the spine, the market and the burgage-back lanes.

### Option A. Authored, typology-based, era-staged skeletons (Claude- and owner-proposed), with generated plots
- **Assumption.** A medieval core is determined by about 10-25 decisions: spine routes, market shape and position, church/castle precinct, back lanes, 2-4 cut-throughs, a later suburb or planned grid. These can be written as a small declarative skeleton (polylines with class, bornBy, anchors to site features such as "route 1 enters at gate g", "market on the high ground") and warped onto a site (water, routes, relief). 6-10 typologies (linear market street, triangle market at route fork, green village, spindle market as in Telč, bastide-like grid, minster town with precinct, river-crossing town, castle-and-borough) drawn by us and by Claude, each with 3 era stages. Plots, buildings, density by era follow from B1 + burgage module (already working).
- **Why it might succeed where 1-7 failed.** It removes the unsolved synthesis problem: curves, precincts and cut-throughs are drawn, not emerged. Era is native. No licence issue (hand-drawn from morphology, not traced). The plot layer already passes on real streets, so the street layer need only be as good as drawn streets, which are real-like when drawn by someone looking at real towns.
- **Era handling.** Native: each polyline has bornBy (and widths per era). Each typology authored with 1250/1600/1850/1930 stages.
- **Cheapest first test (2 cards).** Card 1: Claude (using the renders loop) drafts one skeleton, 3 stages, for a flat site, as JSON polylines; adapter into StreetInput; run B1 plots; render at 1250/1600/1850. Card 2: place its 1850 panel in a 6-panel sheet with 3 real-street+our-plots controls from the unseen C1 pool windows and 2 product panels; Alexey names generated.
- **Kill.** If Alexey names the authored panel on street layout (not buildings) and the oracle controls are named less often, after one revision from his comments, drop it. Also kill if drawing a second distinct typology takes more than 2 revision cards (it does not scale), or if fitting to a site with a river trims more than 30% of edges.
- **Cost.** Test 2 cards; if it holds, schema + site-fit + 6 typologies + era stages about 8-10 cards. Diversity is the weak point: repetition across seeds will be named after a few towns (INFERRED).

### Option B. Transplant a whole real-town topology (abstracted), warp it to the site; era by age labelling
- **Assumption.** Real through-street continuity, curvature and lane structure is exactly what we cannot synthesise; a whole town graph (not 125 m fragments) keeps all of it. Take the 11 source towns from C1, strip it to an abstract graph (drop footways below a length, simplify, quantise, keep classes), then warp with a smooth field to put its market, one gate route and water where the site needs them; rotate/mirror; optionally combine two towns by a seam along a route. Age labels from rules (centrality and distance to market, class) give era subgraphs.
- **Why it might succeed.** O2 failed because 125 m pieces cannot form through-streets (49-97 components, 183-312 dead ends). A whole town has one connected network. Its failure mode is different (visible warp, reused towns) and is testable at once with existing oracle code.
- **Era handling.** Age rules on the real graph; the labelling is itself the test: does the 1250 subgraph of Ludlow-like graphs look like a plausible early town?
- **Cheapest first test (1 card, spike only, OSM allowed in spikes).** Take Ludlow and Stamford graphs; warp one by a smooth displacement that moves its market 200 m and bends its main street; assign ages by rule; render at 1250/1600/1850 with B1 plots; show warped, unwarped, and original side by side (blind sheet).
- **Kill.** Warped panel named more often than the unwarped control with a street-layout reason; or age pruning produces dead-end fingers or disconnected pieces in the 1250 stage (more than 10% of edges isolated); or the owner rules the idea out (he already called OSM chunks "a dead end", his feeling not a ruling).
- **Licence and values.** Shipping topology derived from OSM triggers the ODbL derivative-database question against GPL-3; it is deferred in the progress file but is a hard blocker for shipping, not just a detail. Possible mitigation: the "abstraction" step plus drawing our own templates from it, which makes it Option A with a measuring aid. I rate it as a diagnostic and a source of reference stages for A, rather than a product method.
- **Cost.** Test 1 card; product 5-7 cards plus a legal decision.

### Option C. Keep generating, but change what is generated: a dense, multi-class, bent final network with era-born subgraphs
- **Assumption.** The three separable defects (sparsity, one local frame, bare market frontage) can be fixed inside the existing land-first product by additions rather than a new algorithm: (1) add the missing footway/ginnel/service class by cutting through blocks at plot ends and between plot series (lane every 50-150 m, class `footway` or `service`, mostly dead-end-free); (2) bend streets around fixed objects (churchyard, castle, water) with an obstacle-relaxation pass so direction varies locally; (3) force rank-0 frontage on the market and its approach streets, filled first; (4) era birth labels as in the common step.
- **Why it might succeed.** It targets the measured differences (S1: cover 8-12% vs 25-45%; G-AP1 vs real: no curvature) and keeps the whole existing pipeline, so every card is small. F3c was the best of the five in S1 and denser, which supports "density first".
- **Why it might fail where others did.** Cut-through lanes added after the fact tend to produce ladders (F-series history) and the "unnatural distorted grid" of G-AP1; and tree-like layout of the long streets stays. I put its chance of passing the lineup alone at 20-25% (INFERRED), but its pieces (footway class, market frontage, era labels) are needed by every option anyway.
- **Era handling.** Birth labels: spine at 1250, cut-through lanes born at 1600 and 1850.
- **Cheapest first test (1 card).** Post-process S1's five product graphs: add footway/ginnel class by the cut rule, bend around obstacles, fix the market frame; re-run B1 on them in the existing S1 harness; compare with S1 numbers and a fresh sheet with controls.
- **Kill.** Built cover below 0.2 after the change, or Alexey names the panels again for a layout-pattern reason (ladder, grid, rim ring); one retry, then stop.
- **Cost.** 3-4 cards for the test and product wiring.

### Option D. Stop/descope the dense-town street generator
- Ship M2 with: generated hamlets and villages (a1 in G-era is already plausible for a 1250 ribbon village), the plot/building/era layer (works), and for towns and cities a **skeleton given as input** (drawn in the editor or proposed by Claude through operations), not generated. This is honest if A and C both fail and fits the product story (editor plus Claude commands).
- Cost: 3-4 cards (skeleton import, validation, editor operation set). Risk: "generator" promise is weakened for the central use case; owner must accept it.

## 3. Recommendation

Run in this order, each step cheap and decisive:
1. **Common step now:** era-born street labels in the model and renderer (1-2 cards). This is certain value and answers the owner's 2026-12-16 requirement regardless of the street method.
2. **Option C test** (1 card): footway/ginnel class, market frame, obstacle bending, on the S1 graphs. It tests the three seen defects directly and is the cheapest.
3. **Option A test** in parallel (2 cards): one authored three-stage skeleton judged against oracle controls. If C and A both fail, take D.
4. **Option B** only as a spike-only diagnostic (1 card) if A needs reference stages: use it to look at which streets of real towns exist at which age, not to ship geometry.

My prior: C alone 20-25%, A 50-60% for visual acceptance but with a diversity risk, B high on looks but blocked by licence and owner sentiment, D certain. A with C's additions (footways, market frame) as the plot-layer-facing details is the most probable full solution (INFERRED).

## 4. How to judge results from now on

1. **Judge relative to the oracle control, not to real towns.** Each sheet contains at least 3 real-street + our-plots controls (unseen pool windows from C1, such as Beverley, Richmond, Telc, Freistadt) next to the candidate panels. Pass means the candidate is named no more often than the controls (B1 baseline: 1 of 5).
2. **Bigger sheets.** At least 8 generated panels and 4 controls, since a 5-panel sheet is too noisy for a pass/fail (B1 and O1 disagreed on essentially the same plot code).
3. **Plug the leaks.** Put water, a round square or precinct in generated panels too (or crop real panels to hide channels and parks), or exclude those features by design. Do not reuse towns Alexey recognises. Keep one pool of never-seen windows (C1 has 12).
4. **Record why.** For each named panel, Alexey's stated cue (sparse, grid, ring, buildings, collage). A panel named for buildings or density is a plot-layer finding, not a street-layer fail; this avoids the O1 type "buildings give it away" conflation.
5. **Era sheets.** A fixed sequence per town (1250 / 1600 / 1850 / 1930) with the structural gates: streets nest (each era a superset except explicit removals), 1250 has no unfronted street over a set share, and every added street is fronted by plots at its birth era. These are hard gates; look-based pass is the owner's.
6. **Numbers are triage only.** Street-length density per area, edge-class shares (including footway), face-area spread, component count and dead ends are reported but never gate; one sheet of renders plus the whole-town view (rim rings only show there) is always shown. Optionally validate a simple real-vs-generated classifier on morphometrics against Alexey's past picks (S1 5/5, O1 5/5, B1 1/5): use it as a pre-filter only if it reproduces his picks.
7. **Cap iterations.** After a failed lineup, at most one revision card with Alexey's cue before the next option is tried.

## 5. Open uncertainties
- Whether the footway/ginnel gap alone explains much of the "empty interior" cue (needs the S1 post-process test).
- Whether Alexey's eye is calibrated to modern OSM density; he doubted this himself (progress file). Era-dependent density may change what "right" means for 1250 and 1600 panels, but the only quantitative phase data is Koster's plot cover, and that is single-source (burgage-cycle-density.md).
- Whether authored typologies hold up across seeds; 6-10 templates may be named by repetition.
- Licence: ODbL against GPL-3 for anything derived from OSM geometry; I make no legal claim.
- Whether Claude can draw good polylines from text; it needs a render-and-look loop (the card budget assumes 2-3 iterations).
- The lineup's noise: with 5 panels one name flips a verdict; the numbers I give for success chances are guesses, not measurements.
- I did not check the F2 market unit, which was reported as the one piece that "looked right"; it may be reusable in A and C as the market frame.

## 6. Files read
.claude/agents/strategy-reviewer.md; AGENTS.md (given in context); docs/roadmap.md (grep of steps 5-9 and era sections only); renders: spikes/M2/oracle/out/{G-era/era.png, S1/lineup.png, B1/lineup.png, O2b/town-s0.png}, spikes/M2/plan-units/out/G-AP1/sheetA.png, spikes/M2/frontage-first/out/F3c/town-s0.png (W2c render not opened; only its progress-file summary, 8 images used or fewer); findings: oracle/out/{S1,B1,O2b,G-era,C1}/FINDINGS.md (first 3500 chars each) and S1/key.json (head); docs/design/M2-progress.md lines 1700-1800 (partial, via sed); docs/research/{organic-town-methods.md (headings, answer, synthesis), through-streets-and-blocks.md (first 5000 chars), burgage-cycle-density.md (first 25 lines)}; oracle/out/C1/catalogue.json (checks only).
