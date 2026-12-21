# M2 progress

Format: docs/design/PROGRESS-TEMPLATE.md. Steps 1–11 were done by the former milestone agent (pre-AGD-revision).

Older entries: `archive/M2-progress-to-2026-12-19.md` (history).

## STATUS 2026-12-19 early (branch society-sim) - at CP-A-sim1 v4 | last: S10i c298ece | next: Alexey's verdict; proposed S10j (ablation) → strategy review
- S10h fit done (b84df22, faeb081): loss 46.15 → 10.13 (out of range 121 → 31 / 612); occupancy clamped at 1.0; castle_market_m 2/9 unmoved. fit.jl combine fix 2c7225e.
- S10i (c298ece, CI d8e8079, dev A = dev B byte-identical): dev G1a 1, G1b 1, G1c 3, G2 11, G3 2/4, G4 9, G5 1/4, G6a 6, G6b 6, G6c 5 (of 11); whole-site 0/11. Pool 0/4 (G1c fails all 4).
- vs S10b (v4, pre-calibration): G1c 5 → 3, G4 7 → 9, G5 2 → 1, G6a 10 → 6, G6b 4 → 6, G6c 8 → 5. Calibration on targets moved the gate down on market/core placement.
- Gate v4 FAILS. Card S10j (ablation, diagnostic) is the doc's next step on fail; stop-rule count 3 → a 4th fix is a strategy review (blind reviewers first).
- Renders (not judged): spikes/M2/society/out/S10i/render/{Ludlow,Prachatice,SteinamRhein}/1850.svg.
- Open for Alexey: CP-A-sim1 v4 verdict; S10j then strategy review (recommended) vs straight to strategy review.

### S10j (prep) — ablation commands, no CI run yet
- Added `S_ALLON` / `S_OFF` env overrides (src/drivers.jl), out/S10j/{run.jl,shard.sh,merge.jl,hashchk.jl,shards.json,README.md}. 27 shards (9 variants x seeds 1-3, 1 seed x 11 sites each): none, nuclei_lv, nuclei_hh, hinterland, money, old_core, founding, flood, ALLOFF.
- FINDING: S10i (out/S10b/run.jl) ran with params.toml defaults, where nuclei_lv/nuclei_hh/hinterland/old_core are off and money.bind false; only targets.jl (S10h fit) switched them on. So S10i's gate was NOT the calibrated model; no S10i .jls in repo, so the baseline `none` (all on) is rerun, plus ALLOFF (= S10i config) as a cross-check.
- Local: Ludlow s1 hash differs for nuclei_lv off, money off and ALLOFF vs all-on (734e785f / 355085fe / bbbb33cb / 2448a1c1); 4-site shard 2.7 min, merge OK. Full 11-site shard not completed locally (> 590 s timeout); expect 10-15 min on CI.

## STATUS 2026-12-21 night (branch society-sim) - wave 3 S11a2/S11c/S11d2 done; no dispatch (Alexey) | last: S11c 54005c0 | next: S11e (CI prep) after Alexey's go
- Recovery: the weekly limit (2026-12-20 03:24) killed S11c and S11a2 mid-card; restarted on their diffs. Restarts don't count to the stop rule (Alexey; CLAUDE.md). Stop-rule count this wave: 2 (S11a2, S11d2).
- S11a2 (639384b): G4/G5 nulls (20 keyed draws, p95 per site); local Ludlow G4 10.0 vs null 1.43 pass, G5 0.43 vs 0.14 fail (< 0.6); Prachatice G4/G5 pass. Old .jls: null columns blank.
- S11d2 (bed7410): spurs along entry bearing (bearing_deg is inbound; outward = +180), corridor term; departure 0.7-11.5 deg. Done-check PARTLY MET: Ludlow 3/6 spurs have axis runs 112/136/112 m > 100 m (octile stair-steps). Leftover SPURLOG constant in routes.jl. OPEN (Alexey): A fix card S11d3 (line-of-sight straightening, drop SPURLOG; 3rd fix card) or B defer to planned-town wave.
- S11c (54005c0): `[assets] on` / `[founding] rank_full` switches; switches off byte-identical. Ludlow assets: seat (73,-438) → (98,68) (castle asset at (116,36)), market (96,64) ≈ 200 m from the real market vs ~560 m before; founder road 1389 → 598 m. rank_full changes only Prachatice's runner-ups (seat same). Dated bridge (York, Ouse 1154) untested. No FINDINGS entry (card didn't list it).
- Next: S11e (CI prep, depends S11a2+S11c+S11d2: satisfied) → orchestrator CI trigger + background watch → S11f (Haiku) → CP-S11.
- Open (Alexey): push society-sim to origin (for the cloud brainstorm on docs/skill-revision-notes.md); S11d2 A/B.

## STATUS 2026-12-22 (design session) - Q1 closed, M2 amendment 61 folded
- M1, M2 and M3a are split into component files of 12–37 KB. Section numbers are unchanged; each core doc has a `## File map`.
- Done cards, old progress entries and amendment lists are in `docs/design/archive/`. Agents never read it.
- doc_lint is green on all 12 live files. Progress files and `archive/` are exempt (AGENTS.md AGD:RULES).
- Contracts are reworded to short sentences. M3a Section 0 copies match the M2 originals.
- OPTIONS.md is seeded (132 rows; 103 have "rests on" unstated). FORCES.md is seeded (61 forces, gaps listed).
- `thirdparty/SOURCES.md` is local only, with no URLs (Alexey).
- Dispatch is still on HOLD until Alexey says go. Next on his go: S11e (CI prep) → CI → S11f → CP-S11.
- Open for Alexey: S11d2 fix card A vs defer B; push society-sim for the cloud session.

## S11e — the S11 batch (CI prep) — done — a48128a
- done-check: `bash out/S11/shard.sh "pin@Ludlow:1,Prachatice:1"` → market offset 0.0 m at 1300, 1500, 1850; 0 moves. `founder_road@Ludlow:1` runs.
- reports: 21 shards (7 variants x seeds 1-3 x 11 sites); `S_OFF=charter|founder_road`, `S_PIN=1`; trigger in out/S11/README.md.
- check: see the follow-up run of agd_check handback.
- deviations / DECISIONS.md entries: none. `founder_road` off = market restricted to existing route cells (my reading of "no founder road").
- stubs added: none
- notes for the next card: `switch_state()` in src/gate.jl does not list S_ASSETS or S_RANKFULL in its env header (variants are told apart by file name only). Under `pin` the manor and church are still chosen by the founder's own market choice; only the market is pinned.
- open questions: none

## S11f — S11 tables (post-processing) — CI run 50874095644
- CI: head SHA 30e447d, conclusion success, 21 of 21 shards present.
- Merge: `julia --project=. out/S11/merge.jl out/S11/res` exit 0. Tables: gate_{none,rank_full,assets,rank_assets,pin,charter,founder_road}.tsv and compare.tsv.
- Reports: compare.tsv as-is (see out/S11/compare.tsv). SITE_PASS 0/11 in every variant.
- Raw shards (dl/, res/) not committed.
- deviations / DECISIONS.md entries: none. stubs added: none. open questions: none.

## STATUS 2026-12-22 (dispatch) - S11e/S11f done; stop at CP-S11 | last: S11f 699d7e3 | next: design session for CP-S11
- S11e a48128a/30e447d, CI run 50874095644 (success, sha matches), S11f 699d7e3. Pushed to origin up to 30e447d; 699d7e3 and this note not yet pushed.
- compare.tsv (3 seeds x 11 sites): pin is the ceiling (G1a/b/c 11/11, G4 11/11). All mechanism variants stay far below it: G1c none 3, rank_full 2, assets 5, rank_assets 4, charter 2, founder_road 3. SITE_PASS 0/11 everywhere, G6c 0/10 everywhere.
- Best non-pin by G1c: assets (5/11, median 331 m). G6a best: founder_road 10/11 (G6b 2/11); pin's G6a is 4/11.
- Open for Alexey: Q2 in DESIGN-QUEUE.md. Stop rule: checkpoint. Open `claude --model opus`.

## STATUS 2026-12-22 (design session) - CP-S11 in progress | next for dispatch: S11g, S11h
- Design session's reading: docs/research/society-s11-strategy-designer.md. Blind strategy review being prepared there.
- Dispatch: run S11g and S11h (spikes/M2/society/SPIKE.md, parallel-ok), check each hand-back, then STOP at CP-S11.
- Write only the cards' files. The design session writes under docs/research/ at the same time; name paths in every commit.
- No new CI run. No push needed.

## S11h — CP-S11 review page — done — 9dbf44c
- done-check: out/S11h/index.html offline, 4 inline SVGs + compare.tsv table; same viewBox per site in both columns → ok
- reports (seed 1, 1850, S_ALLON=1 + S_ASSETS=1 / S_PIN=1; m):
  - Ludlow assets: market-origin 197, manor-market 4, church-market 130
  - Ludlow pin: market-origin 0, manor-market 549, church-market 600
  - Salisbury assets: market-origin 166, manor-market 835, church-market 8
  - Salisbury pin: market-origin 0, manor-market 886, church-market 162
- visual: all 4 renders viewed, none empty or broken. Frame = whole 1600 m box (clamped); town sits at the lower right.
- deviations: none. stubs added: none. open questions: none.
- notes: out/S11h/assets and out/S11h/pin are untracked run dirs.

## S11g — the switch-state line comes from the run — done — 73f4f9c
- done-check: rescore out/S11/res (21 files) with out/S11/merge.jl → pass counts equal S11f; Ludlow s1 twice → identical except field t
- reports, first lines (all `derived`, all env S_ALLON=1 plus):
  - none: no extra env
  - rank_full: founding.rank_full=true, S_RANKFULL=1
  - assets: assets.on=true, S_ASSETS=1
  - rank_assets: both
  - pin: S_PIN=1
  - charter: charter.on=false, S_OFF=charter
  - founder_road: S_OFF=founder_road (not in the state line, env only)
- money.bind: true in all 7 variants (S_ALLON=1 sets it).
- raw .jls bytes differ between runs only in the wall-time field t.
- deviations: none. stubs added: none. open questions: none.

## STATUS 2026-12-22 (dispatch) - S11g, S11h done; stop at CP-S11 | last: 6c855e3 | next: design session
- S11g 73f4f9c/6c855e3: switch state stored per result; 7 tables have distinct first lines (all `derived`); pass counts equal S11f; money.bind on in all 7. Raw .jls differ only in wall-time `t`. `founder_road` differs from `none` by env key only.
- S11h 9dbf44c/6f94379: review page spikes/M2/society/out/S11h/index.html. Frame is the whole 1600 m box, so the town is small; Salisbury assets market label overlaps the church. Small re-frame card suggested.
- Distances (m) market-origin / manor-market / church-market: Ludlow assets 197/4/130; Ludlow pin 0/549/600; Salisbury assets 166/835/8; Salisbury pin 0/886/162.
- Stop rule: checkpoint. Q2 open (S11d2 A vs B; next after review). Not pushed.

## STATUS 2026-12-22 (design session) - CP-S11 decided | next for dispatch: S11i → CI → S11j
- Strategy review: docs/research/society-s11-strategy-review.md. Alexey: test first, then option 2 (stage 2, market as site input).
- Dispatch: S11i (spikes/M2/society/SPIKE.md), push and trigger its CI run, S11j. Then STOP: amendment 62 needs a design session.
- Q2.1 decided: B (no S11d2 fix card).

## S11i — full pin and G6c on a grid — done — 97461db
- `S_PIN=full` hook (src/actors.jl `pin_full!`, src/society.jl): manor at the dated castle asset, church at the dated minster/abbey/cathedral/priory/church asset, else nearest eligible parcels to the market (origin). `S_PIN=1` unchanged (reruns equal stored results field by field).
- Local check, seed 1: Ludlow manor on castle asset, Salisbury church on the 1220 cathedral asset, Prachatice both nearest to the market; market offset 0.
- Reports: stored pin rescore out/S11i/gate_pin_grid.tsv. G6c passes 0/11 (0.49-1.33); G6c_grid passes 2/11 (Prachatice 1.87, Totnes 2.28), range 0.67-2.28.
- CI variant pinfull (11 sites x seeds 1-3, 3 shards): not run; trigger in spikes/M2/society/out/S11i/README.md.
- deviations: grid uses square footprints (stored runs have no polygons). stubs: none. open questions: none.
