# S10m: `[charter]` switch (amendment 59)
Switch: `[charter] on` in params.toml (default true), or env `BURG_CHARTER=0|1` (overrides; for CI). Local:
    julia --project=. out/S10m/job.jl SITE SEED on|off TAG        # one run, prints castle_market_m, moff1850, seat_on_route (G6a-style), events, moves, sha
    out/S10m/batch.sh on|off TAG                                  # trio x 3 seeds + CeskyKrumlov 1 + Salisbury 1 (about 11 min, run in two halves)

## S10m2 commands (dev 11 sites x 3 seeds, both variants at the same SHA; push the SHA first)
    SH='["CeskyKrumlov:1:,CeskyKrumlov:2:,CeskyKrumlov:3:","KutnaHora:1:,KutnaHora:2:,KutnaHora:3:","Ludlow:1:,Ludlow:2:,Ludlow:3:","Prachatice:1:,Prachatice:2:,Prachatice:3:","Salisbury:1:,Salisbury:2:,Salisbury:3:","Shrewsbury:1:,Shrewsbury:2:,Shrewsbury:3:","Stamford:1:,Stamford:2:,Stamford:3:","SteinamRhein:1:,SteinamRhein:2:,SteinamRhein:3:","Tabor:1:,Tabor:2:,Tabor:3:","Totnes:1:,Totnes:2:,Totnes:3:","York:1:,York:2:,York:3:"]'
    gh workflow run society.yml --ref society-sim -f script='BURG_CHARTER=0 julia --project=. targets.jl run m0_$SHARD_IDX jobs "$SHARD"' -f shards="$SH" -f out=out/S10g/runs
    gh workflow run society.yml --ref society-sim -f script='BURG_CHARTER=1 julia --project=. targets.jl run m1_$SHARD_IDX jobs "$SHARD"' -f shards="$SH" -f out=out/S10g/runs
(Check first that targets.jl's run path honours the env var: the switch is read in society.jl, so it does. Compare with out/S10k/compare.jl.)
