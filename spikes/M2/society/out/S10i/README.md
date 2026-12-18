# S10i: CP-A-sim1 v4 run on CI (commands)

Model and params are those of S10h (commit faeb081 and later). Nothing here changes code or params.
Runner for one seed-shard: `out/S10b/run.jl` (env `S_JOBS` = "Site:seed,...", `S_TAG`; POOL=1 + `S_SITEDIR` for pool). It writes
`out/S10b/res_<S_TAG>.jls` inside the checkout; the script copies that file into the shard's `out` path, which is the only path uploaded.
Gate table = `out/S10i/merge.jl` (reads a dir of .jls, writes `gate_<tag>.tsv`, last row = pass/evaluable).
Dev shards: `out/S10i/dev_shards.json` (10 shards, one per seed 1-10, 11 sites each). Pool: `out/S10i/pool_shards.json` (10 shards, 4 sites each).

## Run A and run B (dev 11 x 10, each run once; same commands, different tag and out)
    cd /home/alexey/probe/Burgwright && git push origin society-sim && git rev-parse HEAD
    gh workflow run society.yml --ref society-sim -f script='S_JOBS="$SHARD" S_TAG=S10iA$SHARD_IDX julia --project=. out/S10b/run.jl && mkdir -p out/S10i/runA && cp out/S10b/res_S10iA$SHARD_IDX.jls out/S10i/runA/' -f shards="$(cat spikes/M2/society/out/S10i/dev_shards.json)" -f out=out/S10i/runA -f timeout_minutes=60
    gh workflow run society.yml --ref society-sim -f script='S_JOBS="$SHARD" S_TAG=S10iB$SHARD_IDX julia --project=. out/S10b/run.jl && mkdir -p out/S10i/runB && cp out/S10b/res_S10iB$SHARD_IDX.jls out/S10i/runB/' -f shards="$(cat spikes/M2/society/out/S10i/dev_shards.json)" -f out=out/S10i/runB -f timeout_minutes=60
Run B: replace `runA`/`S10iA` by `runB`/`S10iB` (the second command above is already B). Check each run's headSha = the pushed SHA:
    gh run list --workflow society.yml --branch society-sim --json databaseId,headSha,status -L 5

## Pool (once; 4 sites x 10 seeds)
    gh workflow run society.yml --ref society-sim -f script='POOL=1 S_SITEDIR=$PWD/../realdata/pool S_JOBS="$SHARD" S_TAG=S10iP$SHARD_IDX julia --project=. out/S10b/run.jl && mkdir -p out/S10i/poolP && cp out/S10b/res_S10iP$SHARD_IDX.jls out/S10i/poolP/' -f shards="$(cat spikes/M2/society/out/S10i/pool_shards.json)" -f out=out/S10i/poolP -f timeout_minutes=60

## Post-processing (after each run completes, success or not; no re-runs on a partial result)
Download into fresh dirs, then gather the .jls files (one dir per run; never reuse the upload path):
    cd /home/alexey/probe/Burgwright/spikes/M2/society
    gh run download <RUN_ID> -p 'society-shard-*' -D out/S10i/dlA      # use dlB / dlP for the other runs
    mkdir -p out/S10i/resA && find out/S10i/dlA -name 'res_*.jls' -exec cp {} out/S10i/resA/ \;
    ls out/S10i/resA | wc -l          # expect 110 (dev), 40 (pool); fewer = failed shard: report, do not rerun silently
Gate tables (cwd spikes/M2/society):
    timeout 590 julia --project=. out/S10i/merge.jl out/S10i/resA A
    timeout 590 julia --project=. out/S10i/merge.jl out/S10i/resB B
    POOL=1 S_SITEDIR=$PWD/../realdata/pool timeout 590 julia --project=. out/S10i/merge.jl out/S10i/resP P
    tail -1 out/S10i/gate_A.tsv     # dev pass/evaluable row, run A
Identity check (dev twice, gate tables must be byte-identical; .jls differ in the wall-time field, so they are not compared):
    cmp out/S10i/gate_A.tsv out/S10i/gate_B.tsv && echo identical
Pool table: `cat out/S10i/gate_P.tsv`.

## Notes
- Not yet run: the S10b path (run.jl, merge.jl) ran locally only; the first CI shard is the check. A shard with an exception
  serialises the exception into res (merge then fails): report the shard, do not patch silently.
- Local render (3 sites, 1850, render_s9e.jl) is a later step, not part of this commit.
