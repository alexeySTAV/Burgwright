# S11e: the S11 batch (CI commands)

Question: does the seat fix (rank_full, assets) move the core, and does a correct market (pin) fix G6?
All variants run on S_ALLON=1, dev 11 sites x seeds 1-3 (21 shards, one seed x 11 sites each; `out/S11/shards.json`).
Shard string `VAR@Site:seed,...`; `out/S11/shard.sh` maps VAR to env, runs `out/S11/run.jl`, copies `res_S11_<VAR>_s<seed>.jls`.

| VAR | env |
|---|---|
| none | S_ALLON=1 |
| rank_full | S_RANKFULL=1 |
| assets | S_ASSETS=1 |
| rank_assets | S_RANKFULL=1 S_ASSETS=1 |
| pin | S_PIN=1 (diagnostic: market at the site origin from founding on, never moved; not a model) |
| charter | S_OFF=charter (charter review off) |
| founder_road | S_OFF=founder_road (no founder's road: market chosen among existing route cells; `[founding] founder_road`) |

Local check: pin@Ludlow:1,Prachatice:1 gives market = origin at 1300, 1500, 1850 (offset 0.0 m, 0 moves). founder_road@Ludlow:1 runs.

## Trigger (orchestrator; push society-sim first, note the SHA)
    cd /home/alexey/probe/Burgwright && git push origin society-sim && git rev-parse HEAD
    gh workflow run society.yml --ref society-sim -f script='bash out/S11/shard.sh "$SHARD" out/S11/runs' -f shards="$(cat spikes/M2/society/out/S11/shards.json)" -f out=out/S11/runs -f timeout_minutes=60
    gh run list --workflow society.yml --branch society-sim --json databaseId,headSha,status -L 3     # headSha must equal the pushed SHA

## Post-processing (ci-runner; after the run completes, success or not; no silent re-runs)
    cd /home/alexey/probe/Burgwright/spikes/M2/society
    gh run download <RUN_ID> -p 'society-shard-*' -D out/S11/dl
    mkdir -p out/S11/res && find out/S11/dl -name 'res_S11_*.jls' -exec cp {} out/S11/res/ \;
    ls out/S11/res | wc -l          # expect 21; fewer = failed shard, report which
    timeout 590 julia --project=. out/S11/merge.jl out/S11/res     # gate_<var>.tsv (v5 tables) per variant + compare.tsv
Report out/S11/compare.tsv. Commit only gate_*.tsv and compare.tsv from out/S11 (not dl/, res/, runs/, *.jls).
