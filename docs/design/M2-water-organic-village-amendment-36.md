---
doc: M2-water-organic-village
amendment: 36
date: 2026-12-16
kind: wave-expansion
status: approved (Alexey 2026-12-16: "make the amendment, dispatch the agents"), folded
ready-to-apply: true
components: [plot and building layer (spike spikes/M2/oracle), organic core layout (parked)]
trigger: CP-A-M2-2 scored 2026-12-16 (docs/design/M2-progress.md): B1 PASS, B2 FAIL.
evidence:
  - spikes/M2/oracle/out/B1/key.json, out/B2/key.json
  - docs/design/M2-progress.md, CP-A-M2-2 entries (96ed395, ffa27af, 6b71324, 9698a76)
---
# M2 Amendment 36: B1 accepted; streets tested under B1; density follows the burgage cycle

Phase 1b: this is a wave expansion after a passed CP-A (CP-A-M2-2), not a patch, so the strategy
threshold does not apply. The organic core layout stays parked. This amendment re-plans only the
order in which it is tested.

## CP-A-M2-2 result

| Sheet | Generated named | Real named as generated | Result |
|---|---|---|---|
| B1 | A of A, B, D, F, H (1 of 5) | E (Alnwick-1) | PASS, on both criteria |
| B2 | A–E (5 of 5) | none | FAIL. Too sparse: about 240 houses per crop against about 350 real, and 28–38% of frontage left empty |

Alexey ruled panels out by water and channels. All 8 panels sit on real OSM streets with their real
water, so that cue doesn't separate real from generated. B1 H (generated) was ruled real on it.
Alexey also found two real B2 panels "too much unused land". Modern OSM shows the recessive
(cleared) phase of the burgage cycle, not the medieval town or the 19th-century peak.

## Decisions (Alexey, 2026-12-16)
- D1. **B1 is the plot and building approach**: street edges ranked by demand (distance to the
  market), fronted and unfronted runs by rank, burgage strips from the kerb, plot amalgamation,
  one footprint per plot with an optional rear range, footprint areas from exemplar quantiles.
  Constants come from `spikes/M2/oracle/out/B1/FINDINGS.md` and `b1.ts`.
- D2. **Density follows the era, not one fixed target.** Backland fill follows Conzen's burgage
  cycle: institutive (frontage house and long garden), repletive (backland infill), climax (about
  1800–1870, plots full), recessive (clearance, from about 1870). The generator spans the middle
  ages to 1930: a 13th-century request must not get 19th-century infill. Modern-OSM targets
  (targets.json) calibrate the recessive end only. Cover per phase comes from research (card R1).
- D3. **B2 dropped.** No ODbL question arises.
- D4. **Streets next, under B1.** S1 puts B1 on our own generated streets in a blind lineup. If S1
  passes, the existing street generation is kept and the product wave rebuilds plots on B1. If it
  fails, O2 (fragment synthesis) runs with B1 as its plot layer, and if O2 fails, the amendment 34
  exit applies.
- D5. **Product build cards wait for CP-A-M2-3 and R1** (orchestrator, explained to Alexey).
  B1 consumes street class and market distance. S1 shows whether our street graph supplies them and
  in what form. Writing product cards before that would fix a street interface S1 or O2 may
  change. S1 and R1 are each about an hour.

## Patches

P1. **§4b**, row "Plot and building layer": Status `JUDGED: spike running` → `JUDGED: chosen B1
(CP-A-M2-2, 2026-12-16)`. Proof → `spikes/M2/oracle/SPIKE.md (B1 passed the blind lineup; B2
dropped; density per era from R1, amendment 36)`. Checkpoint → `product wave written after
CP-A-M2-3 and R1`.

P2. **§4b**, row "Organic core layout": Proof → `spikes/M2/oracle/SPIKE.md (O1 failed on the plot
layer, amendment 35; S1 tests our streets under B1, amendment 36; O2 only if S1 fails; wfc-fabric
closed by amendment 34)`. Checkpoint → `CP-A-M2-3 (S1 lineup), then O2 if needed`.

P3. **§4b paragraph** "Until CP-A-M2-2, no build card for the organic core layout or the plot and
building layer is dispatched." → "Until CP-A-M2-3 and R1, no build card for the organic core layout
or the plot and building layer is dispatched (amendment 36 D5)."

P4. **§6.6 / §13 built cover** (35–50% core, 20–35% suburb, amendments 21, 23): unchanged text,
with a note appended to the §13 bullet: `[Amendment 36] Under review: cover becomes era-dependent
(burgage cycle, D2). The ranges are replaced at the product wave expansion from R1's table. Until
then, no card tunes to them.`

P5. **Doc header:** append `[36](M2-water-organic-village-amendment-36.md) (2026-12-16, CP-A-M2-2:
B1 accepted, B2 dropped, density follows the burgage cycle by era, S1 streets-under-B1 lineup
and R1 research, CP-A-M2-3; approved, folded in)`.

P6. **spikes/M2/oracle/SPIKE.md:** status line → `Amendment 36 (2026-12-16): CP-A-M2-2 passed on
B1, B2 dropped. Cards S1 and R1 (parallel-ok); CP-A-M2-3. O2 only if S1 fails.` After the
CP-A-M2-2 block, add the result line and the section "Streets under B1 (amendment 36)" below. O2
outline: `Parked until CP-A-M2-3; runs only if S1 fails, with B1 as the plot layer.`

P7. **docs/design/README.md**, M2 row: append `; 36 (2026-12-16): CP-A-M2-2 passed on B1, B2
dropped, density by era (burgage cycle), S1 + R1, CP-A-M2-3`.

### Section for SPIKE.md (P6)

```
Result 2026-12-16 (amendment 36): B1 PASS (1 of 5 generated named; real Alnwick-1 named as
generated), B2 FAIL (5 of 5; too sparse). B1 accepted; B2 dropped.

## Streets under B1 (amendment 36)

Card order: S1 and R1 (parallel-ok), then CP-A-M2-3.

### S1 — B1 on our generated streets: blind lineup

agent: spike-runner · model: sonnet · parallel-ok: yes (with R1)
Goal: tell whether our street generation reads as real once the buildings are B1's.
Read: this file (lineup protocol, B0, B1, this section); `out/B1/FINDINGS.md`; the entry points of
`b1.ts`, `lineup.py` and `oracle.ts` you call; `gen()` in `test/sweep.ts` (only its signature and
result shape).
Do:
- Gen panels (5): 3 from the product generator via `gen()` (`town` s0, `walled-town` s0 or the
  closest walled preset, `river-town` s0), 1 on W2c town-s0 streets (`spikes/M2/wfc-fabric/out/W2c`),
  1 on F3c town-s0 streets (`spikes/M2/frontage-first/out/F3c`). Take 600 × 600 m windows over each
  core. If a town is smaller than the window, use the largest seed or preset whose built area covers
  it, and report the choice.
- Adapter: turn each graph into B1's input. Street kinds map to B1's OSM classes, the market is the
  demand origin, and the generator's own market, church, castle, churchyard, water and wall land
  become reserved land and landmarks, drawn as in B0. Report the class mapping and anything B1 needs
  that the graph lacks. This is the street interface the product wave will consume.
- Run B1 unchanged (same constants; no refit to our streets). Render the S1 sheet: 3 real windows
  not shown on the B1 or B2 sheets if B0's catalogue has them, otherwise B1's real windows
  (reported), plus the 5 gen panels, a new sheet seed, key to `out/S1/key.json`.
Files: code ≤ 4 (`s1_adapter.ts` plus at most 2 helpers; `lineup.py` only if a flag is needed),
plus FINDINGS.md and REPORT.md section S1.
Done-check: lineup.png, key.json, pairs.png exist; two runs give identical md5; hard validity
(amendment 35 D4) 0 violations; time per panel ≤ 30 s.
Reports: per panel, source (product preset / W2c / F3c), B0 measures next to targets (key.json
only); the class mapping; missing inputs.
Hand back ≤ 15 lines. Do NOT say which panel is which. Commit `M2: spike oracle S1`.

### R1 — built cover by burgage-cycle phase (research)

agent: researcher · model: sonnet · parallel-ok: yes (with S1)
Goal: numbers for era-dependent density (amendment 36 D2), from sources, not guesses.
Question: for English medieval market towns (Alnwick, Ludlow and comparable), what do plots and
blocks look like in each phase of Conzen's burgage cycle (institutive, repletive, climax,
recessive)? Per phase, with date ranges: share of frontage built; built depth from the street;
backland cover (built share of plot area behind the frontage range); block built cover; typical
plot widths and whether amalgamation changes with phase. Primary: Conzen 1960 (Alnwick) and later
town-plan analyses (Whitehand, Slater, Lilley, Baker). Secondary: measurements from 1850s–1880s
large-scale town plans (OS 1:500/1:528), and published reconstructions of 13th–14th-century
towns. State where a phase has no data, and the spread between towns.
Output: `docs/research/burgage-cycle-density.md`, with a table per phase (value, range, source,
confidence) and a short note on how the phases map onto the generator's era range (to 1930).
Hand back ≤ 15 lines.

**CP-A-M2-3 (blind lineup S1) — Alexey.** As CP-A-M2-2: show the sheet only, record the picks,
then open the key. Pass: at most 2 of the 5 generated panels named, or a real panel named as
generated. Report per source (product / W2c / F3c).
- Pass → keep the existing street generation. Next: the product wave expansion rebuilds the plot
  and building layer on B1 (D1) with era density from R1 (D2), consuming S1's street interface.
- Product panels named but W2c or F3c not → the passing fabric becomes the street candidate. The
  product wave goes with it.
- All named → O2 (fragment synthesis) with B1 as its plot layer, written in full; the amendment 34
  exit applies if O2 fails. The product plot wave is still written (every route needs it),
  against O2's graph interface.
```

## Impact

| Consumer | Resolution |
|---|---|
| §4b plot and building row | UPDATE: P1 |
| §4b organic core layout row | UPDATE: P2 |
| §4b "Until CP-A-M2-2" paragraph | UPDATE: P3 |
| §4b exit note (amendment 34 D4) | UNAFFECTED: still the exit, reached only through O2 |
| §6.6 / §13 cover ranges (amendments 21, 23) | UPDATE: P4 (note only; replaced at the product wave) |
| §6.5.1 product plot and building contracts (amendments 23–28) | UNAFFECTED for now: replaced at the product wave (D5) |
| §10 parked land-first queue (31a5–33h) | UNAFFECTED: stays parked; the product wave supersedes its plot cards |
| SPIKE.md status, CP-A-M2-2 result, O2 outline, new section | UPDATE: P6 |
| Amendment 35 D2 (reserved land and landmarks as inputs) | UNAFFECTED: S1 takes them from our generator, drawn the same way |
| Amendment 34 D2 (OSM fragments spike-only) | UNAFFECTED: B2 dropped; S1 uses no OSM buildings |
| docs/design/README.md M2 row | UPDATE: P7 |
| Downstream docs (M3a Section 0) | UNAFFECTED: no contract change yet; the product wave may change M3a's consumed plot contract, and lists it then |

## Contradiction check
- D2 (era density) against the §13 cover ranges: P4 suspends tuning to them until the wave
  replaces them, so no card is asked to meet both.
- D5 (product cards wait) against Alexey's "rebuild alongside": product cards wait for S1 (about an
  hour) because B1's street inputs depend on it. The order is explained to Alexey. No product card is
  dropped.
- S1 reuses B1's real windows if B0 has no unused ones. Alexey has seen them once, which biases him
  towards naming them real. That makes S1 stricter, not looser.

## Invariant ledger
| Value | Invariant | Verification |
|---|---|---|
| Lineup pass ≤ 2 of 5 | Unchanged (amendment 34) | Alexey against the key |
| B1 constants in S1 | Fixed from B1, so S1 tests streets and not a refit | S1 reports no constant changes |
| Era cover per phase | From R1's sources, with ranges; no guessed numbers | R1 table, confidence column |

## Re-issue list
- NEW: **S1** (spike-runner, sonnet), parallel-ok with R1.
- NEW: **R1** (researcher, sonnet), parallel-ok with S1.
- Then CP-A-M2-3. No product-code cards yet (D5); the parked queue stays parked.

## Downstream contracts
None.

## Open questions
None blocking S1 or R1.
