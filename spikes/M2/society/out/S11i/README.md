# S11i: full pin and G6c on a grid (diagnostic)

Question: does G6 fail because the gate is finer than the 5-12 ha parcels, or because density and nuclei are wrong?
Variant `pinfull` = `S_ALLON=1 S_PIN=full`: market at the site origin from founding on (as S_PIN=1); manor at the first dated castle asset (parcel holding it, else nearest centroid), else the eligible parcel nearest the market; church at the first dated minster/abbey/cathedral/priory/church asset, else the eligible parcel nearest the market that is not the manor's. Each choice is logged (`pin_full manor/church ... source`) in the run's nucleus log. Dev 11 sites x seeds 1-3 = 3 shards (`out/S11i/shards.json`).
`G6c_grid` (reported, not gated): 1850 urban parcel persons spread over a 50 m grid by area (square footprint of the parcel's area at its centroid), ring ratio of occupied-cell medians (<= 200 m / 400-800 m, >= 5 cells each ring).

## Trigger (orchestrator; push society-sim first, note the SHA)
    cd /home/alexey/probe/Burgwright && git push origin society-sim && git rev-parse HEAD
    gh workflow run society.yml --ref society-sim -f script='bash out/S11i/shard.sh "$SHARD" out/S11i/runs' -f shards="$(cat spikes/M2/society/out/S11i/shards.json)" -f out=out/S11i/runs -f timeout_minutes=60
    gh run list --workflow society.yml --branch society-sim --json databaseId,headSha,status -L 3     # headSha must equal the pushed SHA

## Post-processing (ci-runner)
    cd /home/alexey/probe/Burgwright/spikes/M2/society
    gh run download <RUN_ID> -p 'society-shard-*' -D out/S11i/dl
    mkdir -p out/S11i/res && find out/S11i/dl -name 'res_S11i_*.jls' -exec cp {} out/S11i/res/ \;
    ls out/S11i/res | wc -l          # expect 3
    timeout 590 julia --project=. out/S11i/merge.jl out/S11i/res     # gate_pinfull.tsv (with G6c_grid), pinfull_nuclei.tsv
Commit only gate_pinfull.tsv and pinfull_nuclei.tsv (not dl/, res/, runs/, *.jls).
Rescore of stored S11 pin results: `julia --project=. out/S11i/rescore.jl out/S11/res pin out/S11i/gate_pin_grid.tsv`.
