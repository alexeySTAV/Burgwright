# S10m: `[charter]` switch (amendment 59)
Switch: `[charter] on` in params.toml (default true), or env `BURG_CHARTER=0|1` (overrides; for CI). Local:
    julia --project=. out/S10m/job.jl SITE SEED on|off TAG        # one run, prints castle_market_m, moff1850, seat_on_route (G6a-style), events, moves, sha
    out/S10m/batch.sh on|off TAG                                  # trio x 3 seeds + CeskyKrumlov 1 + Salisbury 1 (about 11 min, run in two halves)

## S10m2 commands (dev 11 sites x 3 seeds, both variants at the same SHA; push the SHA first)
    SH='["CeskyKrumlov:1:,CeskyKrumlov:2:,CeskyKrumlov:3:","KutnaHora:1:,KutnaHora:2:,KutnaHora:3:","Ludlow:1:,Ludlow:2:,Ludlow:3:","Prachatice:1:,Prachatice:2:,Prachatice:3:","Salisbury:1:,Salisbury:2:,Salisbury:3:","Shrewsbury:1:,Shrewsbury:2:,Shrewsbury:3:","Stamford:1:,Stamford:2:,Stamford:3:","SteinamRhein:1:,SteinamRhein:2:,SteinamRhein:3:","Tabor:1:,Tabor:2:,Tabor:3:","Totnes:1:,Totnes:2:,Totnes:3:","York:1:,York:2:,York:3:"]'
    # fresh path out/S10m2, must not exist in git (S10m2b: out/S10g/runs held committed stale rows that shadowed CI results)
    gh workflow run society.yml --ref society-sim -f script='S10G_OUT=out/S10m2 BURG_CHARTER=0 julia --project=. targets.jl run m0_$SHARD_IDX jobs "$SHARD"' -f shards="$SH" -f out=out/S10m2
    gh workflow run society.yml --ref society-sim -f script='S10G_OUT=out/S10m2 BURG_CHARTER=1 julia --project=. targets.jl run m1_$SHARD_IDX jobs "$SHARD"' -f shards="$SH" -f out=out/S10m2
Then, after both runs finish and the artifacts are downloaded into spikes/M2/society/out/S10m2/ (one dir per shard merged into runs/):
    S10G_OUT=out/S10m2 julia --project=. targets.jl report      # writes out/S10m2/targets.tsv and free.tsv
Commit only out/S10m2/targets.tsv and a compare.txt, never the shard dirs or runs/*.tsv.
Local single-run check (S10m2b, Ludlow seed 1 on): `S10G_OUT=out/S10m2b_local BURG_CHARTER=1 julia --project=. targets.jl run m1_0 jobs "Ludlow:1:"` gives castle_market 102.6 m (S10m1b: 103).
(The switch is read in society.jl (line 250) and the env reaches the pmap workers; the stale 1215 m came from report, targets.jl line 117.)
