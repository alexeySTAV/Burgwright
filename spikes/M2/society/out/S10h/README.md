# S10h1: fit driver (amendments 54, 58, 59). The fit itself is S10h (CI, 3 passes).

Code: `fit.jl` (subcommands plan / run / score / finish). One 8-line change in `targets.jl`: `ov` may hold several overrides
(`a.b*f;c.d#j*f`, `#j` = band j of every row of a nested table, for q_b); old single `id*f` jobs unchanged (Ludlow s1 base 102.58 = S10m2b).

## Fit
- Start point = committed params.toml; centre of pass 1 = out/S10m2/on/targets.tsv (11 sites x 3 seeds, charter on, safety off).
- Loss = sum over scored rows of (distance outside [lo,hi]) / (hi - lo), 0 inside, info rows excluded, 11 sites x seeds 1-3 (33 runs/candidate).
  No gate measure. Start loss is printed by `score 1` (row `c000`).
- Dims (36): free.tsv rows that move a target and are not world/sourced (out: build_frac, n_seats, bands.size, floor_pp, hinterland.commercial,
  trade.spend, [safety], world tables), q_b as 4 band multipliers (b1,b2,b3,b5 relative to b4), plus founding.w_rev, founding.road_cost, charter.rate
  ([I] in S-R5: no source gives relocations per market). Multipliers on the params.toml value, clamped to x0.5..x1.5; steps 0.25 / 0.125 / 0.0625 by pass;
  revert_steps (integer) pass 1 only (x0.5, x1.5).
- Pass k: candidates = centre (pass >= 2, if not yet measured) + each dim at -step and +step around the centre, all independent. `score k` picks per group
  (group = the target a dim moves most, normalised by range width) the single move with the largest loss drop, combines the group winners into the next
  centre (`pK/centre.txt`). If the centre of a pass is worse than the best point so far (a failed combination), the next centre is the best point, no combination.
  `finish` uses the lowest-loss point measured in any pass. <= 3 passes.

## Estimate (measured locally, 4 workers, this machine)
Slice: 4 jobs (Ludlow x3 + York, then York/Ludlow/Stamford/Tabor seed 1) = 5.0 and 5.6 min wall incl. ~1.5 min start-up -> ~3.5 core-min per site-seed
(York taken 1.45x). Unit = (candidate, site) = 3 seeds = ~2.6 wall-min on 4 cores (York 3.8). CI runner (4 vCPU) assumed the same speed; if slower, the 90-min job cap is the risk (timeout_minutes 100).
| pass | candidates | units | shards (jobs, <= 75 min wall each) | CI hours (sum of job wall) |
|---|---|---|---|---|
| 1 | 70 (36 dims x 2 minus clamped; centre = baseline file) | 770 | 29 | ~35 (+ ~4 set-up) |
| 2, 3 | ~69 (centre + ~68 singles, revert_steps dropped) | ~760 | ~29 | ~35 each |
Total ~105 CI hours, ~39 job-hours incl. set-up per pass; with 20 concurrent jobs a pass is ~2-3 h wall. Deadline per pass: 1.5 x = 4 h wall.
Cost lever if the owner wants it smaller (not applied): seeds 1-2 only (-33 %), or drop dims that moved <= 1 target (-30 %).

## Command sequence per pass K (K = 1, 2, 3); ci-runner, cwd repo root, branch society-sim
1. (K >= 2) `cd spikes/M2/society && julia --project=. fit.jl plan K` (done by the previous score step; commit the plan files).
2. `git push origin society-sim`; note `git rev-parse HEAD`.
3. `gh workflow run society.yml --ref society-sim -f script='julia --project=. fit.jl run K $SHARD_IDX' -f shards="$(cat spikes/M2/society/out/S10h/pK/shards.json)" -f out=out/S10h/work/pK -f timeout_minutes=100`
4. `gh run list --workflow society.yml --limit 1` (check headSha = step 2's SHA); `gh run watch <id> --exit-status`.
5. `gh run download <id> -n society-merged -D spikes/M2/society/out/S10h/work/pK` (fresh path, gitignored via out/S10h/.gitignore `work/`; score skips merged.tsv).
6. `cd spikes/M2/society && timeout 120 julia --project=. fit.jl score K` -> out/S10h/pK/{score.tsv,targets.tsv,centre.txt}, out/S10h/state.tsv.
   Any "incomplete candidate" warning = a failed shard: report, do not rerun silently.
7. (K < 3) `timeout 120 julia --project=. fit.jl plan K+1`.
8. Commit by path, never work/: `git add spikes/M2/society/out/S10h/state.tsv spikes/M2/society/out/S10h/pK/{score.tsv,targets.tsv,centre.txt}` (+ `p(K+1)/{cands.tsv,shards.tsv,shards.json,plan.txt}`); subject `M2: spike society S10h passK`; push.
After pass 3: `julia --project=. fit.jl finish` (tags params.toml `[cal-S10h]`, writes out/S10h/{before_after.tsv,count.txt,constants_moved.tsv}, appends `## S10h` to FINDINGS.md); commit those.

## Checked locally
`plan 1` (70 candidates, 29 shards; deterministic), `score` on a fake 2-candidate x 1-site table (picks the winner, centre.txt, same md5 on rerun), `plan 2`, `finish dry`, `run` command expansion (FIT_DRY=1).
Not checked: a CI shard end to end; `finish` on real data; test hooks FIT_H / FIT_SITES / FIT_SEEDS exist for the fake check only.
