# Street layer strategy: blind review A

Reviewer A, 2026-12-16. Based only on the files listed in section 6. "Seen" = I looked at a render or read a measured number. "Inferred" = my reading.

## 1. Diagnosis

### Seen
- The plot layer is not the main problem any more. Real OSM streets plus our plots passed B1 (D, F "can't tell"). One caveat: B2 (a different plot rule set) failed, and Alexey called even real panels "too much unused land", so the plot layer is only proven for the B1 rules and the B1 density.
- Every generated street network differs from the real ones in four visible ways (S1 lineup, era sheet, G-AP1 sheet, W2c sheet):
  1. **Too few streets, and the interiors are empty.** Product cover is 8-12% against 25-45% real (S1 findings). Real York and Salisbury panels are almost solid built mass, cut by streets every 40-80 m. Product panels are islands of ribbon houses in empty land.
  2. **A single geometric idiom per panel.** The product has a rectangle or ring round the market (G-era a1, S1 E and F). W2c has ring and rectangle streets at the rim (W2c sheet). G-AP1 has parallel strips and a distorted grid. F3c has a lattice. Real towns mix several idioms inside one 600 m window: a broad curved main street, a triangular market, a kinked lane, a straight burgage back lane and a diagonal cut-through.
  3. **Junction and edge geometry is too clean.** Our junctions are near 90 degrees and our edges are straight or smoothly curved. Real junctions come at 40-130 degrees, with small kinks and offsets. I did not measure this; it is what the panels look like. The catalogue measures (q1-q3) exist and could settle it.
  4. **Block sizes are too uniform.** Real blocks range from tiny wedges to large mixed blocks with courtyard interiors, and the big ones have no interior street. Ours are all about one size, because every approach used one spacing rule.
- Alexey's cue words are consistent across all verdicts: "patterns" (S1), "grid-like, distorted grid" (G-AP1), "alien" (W2c), "collage" (O2b), "ladders and fingers" (F). They are the same defect seen from different angles: **the output is the result of one rule applied everywhere**. Real towns are the result of several unrelated processes applied at different times.
- G-era: street skeleton and era density come from two different clocks. The skeleton is complete at 1250, and only plot cover varies (3.0% to 10.1% to 7.5%). The market frame stays empty in every era, and a lot of street has no fronting at all. This is the owner's complaint in picture form. Also, 1930 looks like 1600, not like a denser town.
- Failure history is a pattern. Approaches 1, 3, 4 and 5 all generate the *final* network by a global or greedy rule and then settle on a lattice. Approach 7 shows the opposite failure: real local geometry, no global structure (49-97 components, no through-street).

### Inferred
- Real structure comes from **history, not from a rule**. A few old routes and a market come first. Plot series are laid along them. Back lanes, passages and cut-throughs appear later wherever backlands become deep or when a plot is amalgamated. Planned extensions arrive in a later era with their own, different geometry. The structure is a palimpsest, and the irregularity is the residue of sequence. A one-pass generator, however good its rule, will tend to uniform texture. A generator that really runs in time order should break that uniformity by construction. That is also exactly what the owner's era requirement needs.
- The strongest single hypothesis I can't rule out from the evidence: **a good part of the "patterns" problem is street density and idiom variety, not geometric realism**. If so, an authored skeleton with the right density and variety would already pass. That is testable cheaply (Option A).
- Alexey's lineup reactions also include renderer and building-placement cues (B "square buildings set back", H "leaves the market empty"). These cues contaminate street verdicts. The lineup judges street plus plot plus render plus window choice together.

## 2. Options

### Option A: authored, era-tagged skeleton oracle (cheapest, decisive)
- **Assumption:** the street problem is mostly density, variety and era sequence, and a human-quality skeleton fixes it. A skeleton is small: 25-60 edges (routes, market outline, back lanes, 8-15 cut-throughs), each with a `since` year and a width.
- **Why it might succeed:** none of approaches 1-7 ever tested a *designed* skeleton at this level of detail with era tags. Approaches 6 and 7 tested real geometry. A designed skeleton separates the two questions ("can the skeleton look right?" and "can a program make it?") that all earlier spikes mixed. It also supplies the training and test material for any later generator.
- **Era growth:** native. Each edge has `since`, `widenedAt` and `removedAt` (wall line, demolished lanes). The network at year T is the filter on `since <= T`. Plots run on that network at era T, so 1250 has few streets and a bare market frame to fill, 1850 has cut-throughs and ring boulevards.
- **Cheapest first test:** three sites (flat market town, river town, walled hill town). An agent (the product's own "Claude-proposed skeleton" path) authors an era-tagged skeleton for each, looking at the real references. Run through the B1 plot code at 1250, 1600, 1850 and 1930. Show a blind lineup with five generated skeletons (three towns plus two re-seeds or variants) among real panels from the *held-out pool*, plus the era strip for one town next to historic maps if available.
- **Kill criterion:** if Alexey names 4 or more of 5 skeleton panels as generated, even though the skeleton density and variety are now right, then the skeleton is not the blocker. Stop street work, and look at the plot, renderer and window layer instead (building footprints, setbacks, band colours). If he names 3 or fewer, the exit is open and Options B/D proceed.
- **Cost:** 3 cards (skeleton authoring with an era-tag schema; era plot run and sheet; blind lineup and score). Roughly 1 card is the skeleton data format (nodes, edges with `since`), which the product needs anyway.

### Option B: history simulator, plots as the driver (the automation of A)
- **Assumption:** streets exist because plots need access, so a time-ordered simulation with *demand-driven* lane insertion can reproduce the palimpsest. Only routes and the market are inputs (they come from the FMG region and terrain, a small armature).
- **Process in era order:**
  - 1250: market, routes, burgage plot series along rank-0 and rank-1 streets only.
  - 1600: where backland depth exceeds a threshold (about 60-80 m), insert a back lane or a passage. It is not scored by distance to market. Its geometry is taken from existing plot boundaries (plot-boundary inheritance), which keeps it slightly irregular and aligned to the older fabric. Add suburb ribbons on routes outside the old edge.
  - 1850: planned extension laid with its own idiom (straighter, wider) where the wall is demolished, with plots following.
  - 1930: widening and some removals.
- **Why it might succeed where F, G and W failed:** they scored growth by position (distance to market, field alignment, Courtat division), which gives ladders and lattice because the score is smooth. Here growth is triggered by a local plot condition (deep backland) and follows existing boundaries, so the result inherits the irregularity of earlier plots. The honest risk is that it repeats F3 (ladders behind plot series). It will only differ if plot boundaries really are irregular (inherited from route curvature and wedges between routes).
- **Era:** native; this is the design principle. Never generate the final network and thin it.
- **Cheapest first test:** single era 1250 to 1600 on one town, compared with the Option A skeleton for the same site: street count, edge-length and junction-angle distributions, block-area CV against the catalogue, plus a look at the sheet. Do not run a lineup until the numbers are near the authored skeleton.
- **Kill criterion:** orientation entropy and junction-angle spread outside the catalogue band after two cards, or the same "ladder" look as F2. Count only one fix card before stopping.
- **Cost:** 5-8 cards after A (armature, plot-depth trigger, boundary-inherited lane routing, era 1850 extension, era strip gallery, one fix).

### Option C: whole-town template transplant with era pruning (works visually, is the weakest on diversity and licence)
- **Assumption:** the real graph of a whole 600-800 m core (not 125 m fragments) can be warped to the site and pruned to earlier eras by removing the lowest-rank edges (dead ends, short connectors, outer ring) in order.
- **Why it might succeed:** real streets plus our plots passed B1. Whole-town warp keeps global structure, which the O2 collage lacked.
- **Era:** reverse pruning gives plausible earlier states, but they are my inference, not recorded history.
- **Cheapest first test:** York or Ludlow graph pruned to three states, plots on each, look at the sheet (one card).
- **Kill criterion:** Alexey's verdict "this is the same as OSM chunks" (he already said it is a dead end), or the warp breaks junction angles. Also stop at any licence doubt: ODbL derived database plus GPL distribution has not been cleared (deferred by the owner).
- **Cost:** 4-6 cards. I would use this only as an analysis tool (pruning order and era statistics from real graphs), never as a product path.

### Option D: archetype skeleton library with Claude/author-proposed variants (the agreed fallback, made concrete)
- **Assumption:** 15-25 hand-designed, era-tagged archetype skeletons (linear market street, triangular fork, church-and-castle pair, bastide grid, bridge-head town, ring round a green) are adapted to site by warping and by route snapping, and varied by seed through optional edge sets.
- **Why it might succeed:** it ships the thing that Option A tests, and has no generation risk.
- **Weakness:** diversity is capped by the library; the owner said diversity matters most. A seed will probably show repeats after 10-20 generations.
- **Era:** native, as in A.
- **Cheapest first test:** the same A run, plus a diversity count (how many distinct archetypes does a 20-seed sweep use, and are any two named as the same town?).
- **Kill criterion:** library repeats named in a blind sweep.
- **Cost:** about 6 cards (schema, adapter/warp, 6 archetypes per card x 3, sweep).

### Descope (honest option)
Ship M2 with Option A/D skeletons for the hamlet-to-town range only, and defer the "generated street network" as a research item. The plot layer, water and era work do not depend on it. This is credible if Option B fails.

## 3. Recommendation
1. **Run Option A now.** It costs 3 cards and answers the question every earlier spike left open: is a *correct* skeleton enough? It also forces the data model that the owner's era requirement needs (`since`, `widenedAt`, `removedAt`) and produces reference material for judging.
2. If A passes (3 or fewer of 5 named): build **D** as the product floor (an authored library, so M2 can ship), and start **B** as an automation spike measured against A's skeletons. Keep C only as a measurement tool.
3. If A fails: stop street spikes; the cause is elsewhere (plots, render, windows); do the cheapest single-variable check there (for example one real graph with our renderer against the same graph rendered with OSM-like style).
4. Do not run another generator spike that produces a final network in one pass.

## 4. How to judge results from now on
- **Decouple the layers.** Always show a street-only line render next to the full render. Street verdicts come from the line render. The full render tests plots and style.
- **Fix the baseline per sheet.** Include the same-render control (real streets plus our plots, one panel) so that "real streets and our plots" is the visible floor. If the control is named generated, the sheet judges the renderer, not the street layer.
- **Held-out real windows, never recognised.** Windows must come from the unseen pool (C1: Beverley, Richmond, Telc, Freistadt), cropped so that no channel, round garden or cathedral gives the answer away (Alexey's B1 process finding). Use at most one real window per town for the whole programme, and burn it after use. Alexey recognises layouts; use continental towns for English-biased judging and vice versa.
- **Name the cue.** Record not only picks but the stated reason for each pick (empty land, pattern, setback). A reason that is not about streets is routed to the plot/render owner.
- **Era sheets are first-class.** Each era step is judged on: does it look like a plausible earlier state (not an empty version of the final state), does the market fill first, do new streets come from a visible cause. Real references: first-edition OS plans (about 1850s) for 1850, and engraved plans (for example Speed 1610) for 1600, where they exist. Do not use today's OSM as ground truth for 1250 or 1600.
- **Numeric measures as screens, not gates.** Use the 26-town catalogue for junction-angle spread, block-area CV, edge-length distribution, orientation entropy, dead-end ratio, built cover (25-45%). Failing numbers are diagnostic; passing is not acceptance (W2c passed most numbers and was "alien"). Hard gates stay: no crossings, connectivity, reserved land.
- **Pass bar.** Keep "at most 2 of 5 generated named" for acceptance, but also track the trend: count named and the "least bad" ranking per round. If Alexey says he tells "our generator's patterns" even on good panels, a second pass condition is needed for diversity: 10 seeds shown in a grid, with no two seeds judged "the same town".
- **Second judge.** Alexey is a single, contaminated judge. Use one or two outside people (the GitHub audience) on a forced-choice sheet before M2 is closed.

## 5. Open uncertainties
- Whether the plot layer's B1 pass is robust: B2 failed, and Alexey doubted that his eye is calibrated to modern or fantasy density. A real historic reference (OS 1850s plans) would settle density.
- Whether an authored skeleton by an agent is as good as a human-drawn one; Claude drawing coordinates from reference images may itself look generic. A first fallback is hand tracing of real skeleton topology (not geometry) for the test.
- Junction-angle and kink statistics are my visual reading; not measured on our graphs. One runner card could compute them for the existing outputs and the 26 real towns, and cost almost nothing. I recommend doing that before or in parallel with A.
- Option B may reproduce F's ladders. I assess about 25% chance of a pass in two cards. A's authored skeletons are the only reference that would show whether the target is reachable.
- Whether Alexey's "patterns regardless" verdict can be satisfied by any generator at all. If not, acceptance has to be redefined (for example by outside judges) rather than the street layer rewritten again.
- ODbL status of statistics or topology derived from OSM; not assessed.
- I did not look at the F3c, O2b and B1/S1 key files in detail; section 1 relies on the lineup images and findings.

## 6. Files read
- /home/alexey/probe/Burgwright/.claude/agents/strategy-reviewer.md
- /home/alexey/probe/Burgwright/docs/roadmap.md (grep of M2 steps 5-9, era text, OQ list)
- Images: spikes/M2/oracle/out/G-era/era.png, S1/lineup.png, B1/lineup.png; spikes/M2/plan-units/out/G-AP1/sheetA.png; spikes/M2/wfc-fabric/out/W2c/sheetW2c.png (5 images; O2b town-s0.png and F3c town-s0.png not viewed, O2b judged from its FINDINGS)
- spikes/M2/oracle/out/{G-era,S1,O2b,C1}/FINDINGS.md (S1 key.json head only); B1 FINDINGS not opened
- docs/design/M2-progress.md lines 1700-1800 (cut to 600 chars per line)
- docs/research/through-streets-and-blocks.md (first 40 lines); organic-town-methods.md and burgage-cycle-density.md headings only; C1 catalogue.json keys only
