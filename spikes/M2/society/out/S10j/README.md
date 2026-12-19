# S10j: ablation (CI commands)

IMPORTANT (found while preparing): `out/S10b/run.jl` (S10i) ran with params.toml defaults, where `[nuclei_lv]`, `[nuclei_hh]`, `[hinterland]`,
`[old_core]` are `on = false` and `[money] bind = false`. Only `targets.jl` (the S10h fit) switches them on (tjob). So S10i's dev gate was run with these five OFF,
and no S10i .jls files are in the repo. Therefore the baseline here is rerun, not reused: shards `none` (all five on = the calibrated model as fitted) and `ALLOFF`
(params.toml defaults = what S10i ran; cross-check against out/S10i/gate_A.tsv). `[safety]` stays off (S10k2). `[flood]`, `[founding]`, `[charter]`, `[trade]` are on in params.toml.

Switch: env `S_ALLON=1` (the five on) and `S_OFF=a,b` (nuclei_lv nuclei_hh hinterland money old_core founding flood; `money` = bind and instrument false = back to the cap), src/drivers.jl.
Shard string `ABL@Site:seed,...` (out/S10j/shards.json: 9 ablations x seeds 1-3 = 27 shards, one seed x 11 sites each). `out/S10j/shard.sh` maps ABL to env, runs `out/S10j/run.jl`
(S10b/run.jl + MLOG cleared per job) and copies `res_S10j_<ABL>_s<seed>.jls` into the uploaded dir. Ablations: none (baseline), nuclei_lv, nuclei_hh, hinterland, money, old_core, founding, flood, ALLOFF.

## Trigger (orchestrator; push society-sim first, note the SHA)
    cd /home/alexey/probe/Burgwright && git push origin society-sim && git rev-parse HEAD
    gh workflow run society.yml --ref society-sim -f script='bash out/S10j/shard.sh "$SHARD" out/S10j/runs' -f shards="$(cat spikes/M2/society/out/S10j/shards.json)" -f out=out/S10j/runs -f timeout_minutes=60
    gh run list --workflow society.yml --branch society-sim --json databaseId,headSha,status -L 3     # headSha must equal the pushed SHA

## Post-processing (ci-runner; after the run completes, success or not; no silent re-runs)
    cd /home/alexey/probe/Burgwright/spikes/M2/society
    gh run download <RUN_ID> -p 'society-shard-*' -D out/S10j/dl
    mkdir -p out/S10j/res && find out/S10j/dl -name 'res_S10j_*.jls' -exec cp {} out/S10j/res/ \;
    ls out/S10j/res | wc -l          # expect 27; fewer = failed shard, report which
    timeout 590 julia --project=. out/S10j/merge.jl out/S10j/res     # gate_<abl>.tsv per ablation + compare.tsv (pass/evaluable per gate), printed
Report out/S10j/compare.tsv (rows none vs each ablation; ALLOFF vs out/S10i/gate_A.tsv as sanity: seeds 1-3 only, so counts differ from the 10-seed table).
Commit only gate_*.tsv and compare.tsv from out/S10j (not dl/, res/, runs/, *.jls).
