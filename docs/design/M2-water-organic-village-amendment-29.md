---
doc: M2-water-organic-village
amendment: 29
date: 2026-12-15
kind: strategy-review
status: decided (A: option 2; B: option 1; Alexey 2026-12-15)
ready-to-apply: false
components: [organic medieval core layout (organic.streets / land-first plots / frontage-first spike)]
trigger: Alexey 2026-12-15, after F3c: "we're going in the wrong direction"
evidence:
  - docs/research/spike-retrospective.md
  - docs/research/organic-town-methods.md (deep read, §9 synthesis)
  - docs/research/rule-based-engines.md (deep read)
  - docs/research/engine-architecture-review.md
---

# M2 Amendment 29: strategy review, organic medieval core layout

Phase 1b stop. This component is over every threshold: ≥ 2 amendments and ≥ 3 fix cards since its
last passed checkpoint, and the owner says the approach is wrong. So no patches here, only the
options. Alexey chooses; the chosen option is then applied as an ordinary amendment (30).

Two questions are reviewed separately: **A**, the layout approach, which blocks M2; and **B**, an
entities-and-rules engine (an outside senior engineer's suggestion), which does not block M2.

## Strategy review A: organic core layout

**Assumed:** frontage-first growth (review generation-approach.md §4). Plot series come first and
streets follow from them, picked by one greedy loop that scores candidates (ribbon, back lane,
later side street and gap fill) on a single global score and takes the best one each time.

**Evidence against:**
- F3: every back lane is promoted to a street, giving a ladder of streets one shallow plot apart
  (an estate look), plus fingers.
- F3b (fix 1): the ladder reappears one block deeper (mirror streets about 76 m apart). Still
  fingers; r90 1.5–2.0 × R0.
- F3c (fix 2): compact (r90/R0 0.98–1.26, refs 1.09–1.32), but it reads as a planned grid:
  straight, parallel side streets at a fixed 40 m spacing, streets running into open country, and
  backland lost.
- The retrospective names three structural mechanisms:
  - a greedy argmax over one score, with no idea of what a street is for (f3c.ts:622-630,
    766-775);
  - side streets that march straight along the parent's normal at fixed spacing (f3c.ts:473-482),
    which makes the lattice geometric;
  - no plan-unit history and no through-street hierarchy, with streets laid before their plots and
    cut by the lot budget.
- The numeric gates (r90, m/ha, gap, parallelism) all pass on a grid, so they could not catch any
  of this.

**Cost so far:** on M2's organic core, three approaches.
- Streets-first: amendments 1–19, rejected at cp7 ("too wardy", estate).
- Land-first: amendments 20–28 and about 60 fix and continuation cards (28e*–33h), with gallery
  cp4c/cp5/cp6/cp7 not pinned and cp7 rejected.
- Frontage-first spike: F1–F3c, two fix cards.

The pattern across all three: each fix traded one artefact for the next, because the loop had no
model of how towns actually grow.

**What held** (keep whatever we choose):
- series-first plots;
- the F2 market unit (97–100% faced);
- corners built in by construction;
- the 32 m spatial grid index;
- the quay row;
- the lot funnel;
- measuring against OSM references (measure-osm.py).

**Options:**

1. **Keep and fix.** One F3d on frontage-first: random spacing, streets that end at their last
   plot, restored burgage depth, a parallel-run check. End: one card. If the lattice or ladder is
   still visible, switch to option 2. *Not recommended:* the retrospective shows the cause is the
   loop itself, so tuning moves the artefact again, as it did twice.

2. **New spike: phased growth of atomic plan units** (organic-town-methods.md §9; "direction A" of
   the retrospective, now grounded in papers).
   - First the main streets: the F2 market, then gate-to-market desire paths whose cost halves on
     reuse (Bulbul 2023), which gives a through-street hierarchy from need.
   - Then 4–6 dated phases, each with its own parameters (Courtat 2011). In each phase, units are
     seeded by seeded Monte Carlo on a potential, with an exclusion tube at a random 1–3 λ0.
   - Each unit is a connector street plus Bereczki-style chained plot series. It is accepted or
     refused whole, so a refused unit takes its street with it.
   - Connectors use Barthelemy's rule (relative neighbourhood, bending, perpendicular meeting).
     Repair uses Weber / Parish & Müller snap and intersect-and-stop.
   - Reference target: Alnwick, Salisbury, Ludlow and the York core at the same scale.
   - Gates are new irregularity metrics measured from OSM, which F3c must fail: share of street
     length within 10° of the dominant bearing, longest parallel run, bearing entropy, junction
     angle spread, form factor, backland fraction, and streets without frontage = 0.
   - **Kill criterion:** after G2 (plus at most one fix card), if Alexey's look test fails, or
     the metrics fall outside the reference range on ≥ 2 of 5 seeds, go to option 3.

3. **Descope.** Ship M2 on the land-first generator as it stands, with the F2 market grafted in
   (the minimal fallback of review §6 row 11). Its known defects go to KNOWN-FAILURES.md, and
   organic-core quality becomes a later milestone. M2 ends soonest, but the look is the one
   rejected at cp7.

**Recommendation: option 2.** The failure is in how growth is decided, not in the parts. The
parts carry over, and option 2 is the first approach backed by a deep-read model of growth over
time rather than our own heuristics. Its first card is cheap: a street graph only, judged before
any plots are laid, so a wrong turn shows up after one card, not three. Option 3 stays the
explicit exit.

**If option 2** (applied by amendment 30):
- **§4b row** (the doc gains §4b with this amendment): `organic core layout | JUDGED | spike
  spikes/M2/plan-units | CP-A-M2-1 | reference: Alnwick, Salisbury, Ludlow, York core`.
- **Spike cards** (spike-runner, sonnet; each ≤ 4 files):
  - **G0, reference metrics.** Extend measure-osm.py with the irregularity metrics above. Measure
    the reference towns (OSM API /map, not Overpass) and run them on F3c and land-first cp7 as
    negative controls. The gate set must separate the refs from F3c. If no metric separates them,
    report that and stop.
  - **G1, armature and units, street graph only.** Desire-path armature plus Courtat seeding plus
    Barthelemy connectors over the existing routes and the F2 market; 3–4 phases; town s0–s4. No
    plots. Renders beside Alnwick and Ludlow at the same scale, and the G0 metrics.
    **Orchestrator look and Alexey look here**, before plots go in.
  - **G2, plot series on accepted units.** Bereczki chaining and back-corner jitter, burgage
    6–10 m × 30–60 m, back lanes typed by width, atomic acceptance, the quay row and lot funnel
    from f3c.ts. Town s0–s4 and river-town s0, with metrics and timing (town ≤ 4 s).
  - **CP-A-M2-1:** Alexey compares G2 with the references and the metrics, and chooses one of:
    accept, which expands into build cards; one fix card; or option 3.
- **Back to outline:** F4 (row builder and burgage stages) and F5 (secondary markets and the city
  core) of the frontage-first spike, re-planned after CP-A-M2-1. Every unbuilt land-first fix
  card in §10 (the parked 31a5…33h queue) stays parked, since only option 3 would revive it.

## Strategy review B: entities-and-rules engine

**Assumed today:** each layer runs one monolithic `strategy.generate(ctx)` behind the runLayer
gate (generate/run.ts:38, 76-160). Only about 3–4% of the 33k lines is declarative, and
planned/strategy.ts has a single function of about 1,250 lines.

**What the research says:**
- The one paper-backed shape that fits is a typed entity store plus CGA-style prioritised rules
  with provenance (layer, rule id, parent), run as one LayerStrategy behind runLayer. CGA handled
  150–190 rules and about 50k polygons in about 1 s.
- ASP and WFC fail as engines: a 21×21 maze took 2 h, and they have trouble with global
  constraints. Graph grammars (Merrell) take 9.5–94 s per output, are random-walk with no edit
  support, and are marked "Patent Pending".
- **No paper solves regeneration after a user edit**, so pin-and-re-derive would be our own
  design.
- In every paper, geometry repair loops stay outside the rules. Rules are for choice, siting and
  scoring.

**Options:**
1. **Not in M2.** Record it as a new roadmap open question, **OQ-6: rule engine**, and decide it
   after CP-A-M2-1.
2. **A small parallel spike now, R1:** move civic and noxious siting (shared/civic.ts, 214 lines)
   onto one generic `Rule` type plus an evaluator, generalising the landvalue attractor registry.
   Acceptance is byte-identical golden output, with no M1 contract change. It touches no layout
   code, so it can run alongside G0–G2.
3. **Build the new layout spike as rules from the start.** That mixes two unknowns in one
   judged spike. *Not recommended.*

**Recommendation: option 1, with one constraint on option A2.** Spike G1/G2 gives every plan unit
and connector a stable id, its phase and its parent, which is exactly the provenance a rule engine
would need. That keeps the door open at no cost. A rule engine does not fix the visual problem,
and M2 is already the most expensive milestone. If you want the engineer's idea tested early, R1
(option 2) is cheap and disjoint; it would be a separate card, `parallel-ok: yes`.

## §8 Open questions: Alexey's decisions

1. **Layout strategy:** option 1, 2 or 3? *Recommended: 2, the plan-units spike, with option 3 as
   its kill exit.*
2. **Rule engine:** OQ-6 later, or the R1 spike in parallel now? *Recommended: OQ-6 later, and
   G1/G2 keep id, phase and parent provenance on every unit.*
3. **Model for G1:** sonnet (the default), or opus chosen at design time? G1 is the novel part,
   much as F2 was when it ran on opus. *Recommended: sonnet. The card is small and judged by eye
   early; mind the Opus weekly budget.*
4. **Reference set:** Ludlow's OSM is under-mapped (the F3c agent excluded it). Keep Ludlow
   visually only and use Alnwick, Salisbury and the York core for the metrics? *Recommended: yes.*

## Decision (Alexey, 2026-12-15)

A: option 2, the plan-units spike (`spikes/M2/plan-units/SPIKE.md`, cards G0–G2, CP-A-M2-1; G1 on
sonnet; Ludlow by eye only, with metrics from Alnwick, Salisbury and the York core). B: option 1,
roadmap OQ-6, decided after CP-A-M2-1; plan units carry id, phase and parent provenance. Doc fix
2026-12-15: §4b added to the M2 doc.
