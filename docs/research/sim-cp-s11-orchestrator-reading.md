# CP-S11: the orchestrator's own reading (design session, 2026-12-22)

Written before any strategy review. Blind reviewers never read this file.
Evidence: `spikes/M2/society/out/S11/compare.tsv`, `gate_pin.tsv`; FINDINGS `## S10j`, `## S11e`; `src/gate.jl:256`.

## 1. The CP-S11 questions

- No mechanism variant beats `none` on all of G1c, G6a, G6b and G6c.
- `assets` is the only clear gain: G1c 3 → 5/11, seed spread 462 → 331 m. G6 does not move.
- `founder_road` off gives G6a 10/11. That is by construction: S11e restricted the market to existing route cells. It is not evidence.
- Gate v5 fails (SITE_PASS 0/11 in every variant). The doc's rule for a v5 fail is a strategy review with Alexey.

## 2. Pin is not a ceiling for G6

S11e asked whether a correct market fixes G6. It does not.

| Gate | pin | best non-pin |
|---|---|---|
| G6a market seat | 4/11 | 6/11 (8/11 charter off) |
| G6b nuclei | 4/11 | 5/11 |
| G6c density fall-off | 0/11 | 0/10 |

The pin row only fixes G1. Then three G6 failures stay, and each has its own cause.

## 3. Three failures, not one

1. **Market location (G1).** Seeds disagree by 330–650 m. The site inputs do not decide the market, and amendment 60 already took G1a out of the gate. Fixed assets help a little.
2. **Routes ignore the market (G6a under pin).** At the real market position, Tabor, Stein am Rhein and York get a G6a share of 0.0. Routes come from traffic between entries. The market follows routes, but routes never move toward the market. The coupling runs one way. FORCES F-12 (lords divert roads to feed the market) and F-33 (a lord plants streets in one act) describe the missing direction. Neither is in the sim.
3. **Density fall-off (G6c).** It is 0 everywhere, pin included. S10j already showed the cause: with `[money] bind` on, G6c is 0/8; with the cap it is 6/9. S_ALLON sets `money.bind` on. The market's position is not the cause.

G6b under pin is invalid as measured. The founder's own market choice still places the manor and the church (S11e note), 500–900 m from the pinned core at six sites.

## 4. Measurement defects (must be fixed before more tables)

- The switch-state line in the gate tables is computed at merge time (`gate.jl:256` reads the merging process's ENV and params). All seven S11 tables carry the same line: default params, `env: none`. The runs used S_ALLON=1 and their variant env. So the tables do not say which model they judged, which was S11a's goal.
- `switch_state()` does not list S_ASSETS or S_RANKFULL (S11e note).
- G6b under pin needs manor and church pinned too, or no G6b column for pin.

## 5. What this means for the next step

- The wave-outline note (d) assumed "the seat fix fails but the pin passes". Pin does not pass. Making the market an input fixes G1 only.
- G6a and G6c have their own causes: the routes↔market coupling and the rent model. Neither is a market-position problem.
- The planned-town act (F-33, wave outline) lays the market street itself, so it would make routes meet the market by construction. That is a hypothesis to test, not a result.
- My recommendation: a blind strategy review with a neutral evidence pack. In scope: G1 (inputs vs emergence), G6a (route↔market coupling), G6c (rent binding vs density). The options list includes (d), the planned-town act, and route realignment, each without ranking.
- Q2.1: defer B. Spur shape is render quality, not a gate input. Card A would be the third fix card and trip the stop rule.
