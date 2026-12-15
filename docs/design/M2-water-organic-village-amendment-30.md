---
doc: M2-water-organic-village
amendment: 30
date: 2026-12-15
kind: strategy-review
status: decided (option 2 revised by docs/research/option2-red-team.md, invented local roads allowed; Alexey 2026-12-15; applied by amendment 31)
ready-to-apply: false
components: [organic core layout (spike spikes/M2/plan-units, §4b row from amendment 29)]
trigger: Phase 1b stop rule. Three cards since G1 (G1b fix, G1b-d discriminator, G1c-split discriminator). Alexey 2026-12-15 on G1c-split: "looks better but more grid-like now. Unnaturally grid-like, almost like some distorted grid."
evidence:
  - spikes/M2/plan-units/REPORT.md (G0, G1, G1b, G1b-d, G1c-split)
  - spikes/M2/plan-units/out/G0/gates.md
  - docs/research/plan-units-diagnosis.md
  - docs/research/through-streets-and-blocks.md
---

# M2 Amendment 30: strategy review, organic core layout (plan-units spike)

This is a Phase 1b stop, so it contains no patches. Alexey chooses an option, and the chosen option
is then applied as an ordinary amendment (31). Amendment 29 option A2 (plan units) is the approach
under review. Its kill criterion ("after G2 plus at most one fix card") was never reached, because
the spike stalled at G1, the street graph alone.

## Strategy review: organic core layout

**Assumed:** the town can be grown and judged as a **street graph first**, with plots added later
(G2). Interior streets come from a generative rule: plan units (G1–G1b-d) or face division
(G1c-split). The rule has to fill the r200–r300 disc up to the reference street density, about
332–420 m/ha.

**Evidence against:**
- **G1:** grows outside-in, with rings at the rim, rungs between them and decorative wiggles.
  Density 155–239 m/ha.
- **G1b (fix):** inside-out works, but the result is sparse pocket loops (a comb) at 142–247 m/ha.
- **G1b-d:** a clearance of ×0.4 roughly doubles acceptance and reaches 231–381 m/ha. The result
  is foam: round bubble cells, no through-streets, and no long blocks.
- **G1c-split:** face division puts through-street length, cell count and density in or above the
  reference range. The result reads as a lattice, "a distorted grid". OBB p75 is in range on only
  1 of 5 seeds.
- **The same pattern since cp7, across four families:**

  | Family | Look |
  |---|---|
  | land-first | "wardy" estate |
  | frontage-first F3–F3c | ladder, then a planned grid |
  | plan units | foam |
  | division | distorted grid |

  Each rule-driven interior filler shows its own rule's signature. Once it is dense enough to
  meet the density target, the signature is a lattice, a ladder or a bubble field.
- **The gates do not catch it.** The density, through-street and cell gates pass on a lattice
  (G1c-split §1, §5). The look is the only reliable judge so far.
- **The density target probably asks for the wrong thing.** G0 measures street m/ha on OSM
  highways, footpaths and service ways included (F1: 130–225 m/ha for streets only, 290–390 with
  paths). In Alnwick much of the interior length is ginnels, yard entries and service ways, which
  exist because of the plots. A graph-only stage that must reach 332–420 m/ha without plots is
  forced to invent a mesh of real streets. Each attempt has done exactly that.
- **Alnwick's look comes from the armature.** Several routes converge on a wedge market and fork
  there. Long burgage strips run back from them, and back lanes follow the plot tails, so they
  curve with the street. Our armature is 1–2 streets plus a loop (G1 report: "1–2 armature streets
  per seed"), and every card since has spent its effort on the interior.

**Cost so far:** since amendment 29 (the same day), five spike cards (G0, G1, G1b, G1b-d,
G1c-split) and two researchers. Since cp7, the frontage-first spike (F1–F3c, three fix cards), a
four-file research pass and amendment 29. There is no product-code change in any of it.

**Options:**

1. **Keep and fix: bent division.** One card: curved chords that follow a direction field from
   the nearest armature street, no exact stem continuations, wedge faces allowed, and the core
   divided too. Stop on a lower, streets-only density (the F1 band 130–225 m/ha). End: one card;
   if the look still reads as a grid, go to option 3.
   *Not recommended.* Tensor-field-guided division is the known recipe for a "warped grid"
   (Chen et al. 2008 produce exactly that look on purpose), and that is what Alexey already
   rejected. It is a fourth rule-driven filler.

2. **Re-cut the spike: armature and plots first, lanes from need ("G-AP").** Stop judging a bare
   street graph. Build what makes Alnwick read as Alnwick, and let the minor network follow from
   the plots:
   - **Strong armature:** every route and gate converges on the F2 market, with forks and a wedge
     or street market where routes meet. That gives 3–6 main streets in r300, reusing G1's
     cost-grid Dijkstra (cost halves on reuse). Any further street needs a reason: a gate,
     a crossing, a church or castle, or a second route.
   - **Plot series straight onto armature frontage** (the G2 machinery: Bereczki chaining,
     burgage 6–10 m wide × 30–60 m deep by rank, back corners jittered, quay row, lot funnel).
   - **Back lanes trace the plot tails**, so they inherit the street's curve and are irregular
     where the depths differ. A back lane is typed as a lane, with no frontage of its own. That
     is the difference from F3, where every back lane was promoted to a street and gave a ladder.
   - **Ginnels and cross-lanes only by need:** where a plot or backland patch is farther than a
     set distance from any access (Conzen's cut-through, the research's step 8). They are not laid
     at a pitch.
   - **Growth:** when the frontage runs out before the lot target, extend along the next route
     out (ribbon) or open one secondary street between two armature streets, in dated phases.
     This gives growth by need rather than by fill.
   - **Gates:** count street length with lanes and ginnels after plots (like for like with OSM).
     Add one lattice gate: the share of block corners with two near-perpendicular, near-parallel
     neighbours, or the longest parallel run from G0. Measure it on F3c and G1c-split, which must
     fail it.
   - **Judge the whole town with plots**, next to Alnwick, Ludlow and Salisbury at the same scale.
   - **Kill criterion:** two cards (G-AP1 armature and plots, G-AP2 lanes and growth), at most one
     fix card after that, then CP-A-M2-1. If the look fails, go to option 3.
   - *Risk:* a ribbon town (plots along a few roads, empty backland) instead of a compact core,
     on the bigger seeds. G-AP2's growth step is the answer to that, and it is untested.

3. **Descope.** Ship M2 on the land-first generator as it stands, with the F2 market grafted in
   (amendment 29 option A3). Defects go to KNOWN-FAILURES.md, and organic-core quality becomes a
   later milestone. M2 ends soonest, but the look is the "wardy" one rejected at cp7.

**Recommendation: option 2.** Every failure so far comes from the same assumption: a rule filling
the interior with streets to meet a density that, in the reference towns, comes largely from
plot access. Option 2 drops that assumption rather than swapping in a fifth filler. It is
grounded in how the reference towns are actually built (the Conzen plot-and-access logic, as
deep-read in organic-town-methods.md §9 and through-streets-and-blocks.md), and it reuses parts
already built (the G1 armature, the G2/f3c plot machinery). Its first card, G-AP1 (armature plus
plots, no growth), is cheap and shows within one card whether the armature carries the look.
Option 3 stays the exit.

**If option 2** (applied by amendment 31):
- **§4b row**: unchanged component and CP-A (`organic core layout | JUDGED | spike
  spikes/M2/plan-units | CP-A-M2-1`), with the spike line changed to "G-AP (armature and plots
  first)".
- **Spike cards** (spike-runner, sonnet, each ≤ 4 files), written into SPIKE.md:
  - **G-AP1, armature and plots.** Multi-route armature converging on the F2 market with forks
    and a wedge market, plot series on all armature frontage, back lanes on the plot tails.
    Town s0–s4. Renders of the whole town with plots next to Alnwick. Measure the lattice gate
    on F3c and G1c-split, which must fail, and on the refs. **The orchestrator and Alexey look
    here.**
  - **G-AP2, need-driven lanes and growth.** Ginnels and cross-lanes by access distance;
    ribbon or secondary-street growth in dated phases up to the lot target; river-town s0.
    Lots within ±5%, town ≤ 4 s, and the like-for-like density gate.
  - **CP-A-M2-1:** as before (accept, one fix card, or option 3).
- **Back to outline:** the old G2 card is absorbed into G-AP1/G-AP2. G1c and G1c-split-v2 are
  dropped. F4 and F5 stay outlined until after CP-A-M2-1. The parked land-first queue stays
  parked.
- **Promote from the spike** (spike code only): the G1 cost-grid armature, metrics.py with
  `extra_metrics` and gates_x.py.

## §8 Open questions: Alexey's decisions

1. **Option**: 1 (bent division), 2 (G-AP, armature and plots first; recommended) or 3 (descope).
   Blocks everything that follows.
2. **If 2, the density gate**: count street length with lanes and ginnels after plots, like for
   like with OSM (recommended), or keep the streets-only F1 band of 130–225 m/ha as a second gate.
3. **If 2, the look checkpoint**: you look at G-AP1 (armature and plots) before G-AP2 is
   dispatched (recommended, as at G1), or let G-AP1 and G-AP2 run back to back.
