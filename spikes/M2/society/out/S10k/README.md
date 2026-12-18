# S10k: [safety] switch (amendment 58)

Switch: `[safety] on` in params.toml, or env `BURG_SAFETY=1` (for CI runs; the workflow `script` is run by `bash -c`, so the env prefix works).
Weight `w_safety` (params.toml, 0.004) is the single weight of the term in household desire and in the market's location score.

## Local
    out/S10k/batch.sh on|off W TAG        # trio x seeds 1-3, 4 parallel, ~3-5 min; logs sha, castle_market_m, housing share, safety ops lines
    julia --project=. out/S10k/job.jl SITE SEED on|off W TAG

## S10k2 command (dev 11 sites x 3 seeds, BOTH variants at the current code; S10g's targets.tsv predates S10g3, do not reuse it)
Shards are "SITE:SEED:" job specs (targets.jl `jobs` mode). One shard per site x seed would be 33 jobs; 11 shards of three seeds each:

    SH='["CeskyKrumlov:1:,CeskyKrumlov:2:,CeskyKrumlov:3:","KutnaHora:1:,KutnaHora:2:,KutnaHora:3:","Ludlow:1:,Ludlow:2:,Ludlow:3:","Prachatice:1:,Prachatice:2:,Prachatice:3:","Salisbury:1:,Salisbury:2:,Salisbury:3:","Shrewsbury:1:,Shrewsbury:2:,Shrewsbury:3:","Stamford:1:,Stamford:2:,Stamford:3:","SteinamRhein:1:,SteinamRhein:2:,SteinamRhein:3:","Tabor:1:,Tabor:2:,Tabor:3:","Totnes:1:,Totnes:2:,Totnes:3:","York:1:,York:2:,York:3:"]'
    gh workflow run society.yml --ref society-sim -f script='BURG_SAFETY=0 julia --project=. targets.jl run k0_$SHARD_IDX jobs "$SHARD"' -f shards="$SH" -f out=out/S10g/runs
    gh workflow run society.yml --ref society-sim -f script='BURG_SAFETY=1 julia --project=. targets.jl run k1_$SHARD_IDX jobs "$SHARD"' -f shards="$SH" -f out=out/S10g/runs

(targets.jl names its output `<tag>_<i0>.tsv` with i0 = 0 in jobs mode, so the tags k0_<idx>/k1_<idx> keep shards apart.) Run both, push the SHA first.
Then build the two targets.tsv: concatenate the merged `k0_*` and `k1_*` rows (rows have no header, columns site seed ov target key value lo hi) into
OUT-format files with `status` appended (in iff lo <= v <= hi, info iff lo > hi), or run `targets.jl report` twice on a runs/ folder holding only one variant's files,
then:

    julia out/S10k/compare.jl out/S10k/targets-off.tsv out/S10k/targets-on.tsv

Verdict printed: ON iff planted castle_market_m in-range count rises by >= 2 runs and no other target falls by > 2 runs.
Done-check of compare.jl: `julia out/S10k/compare.jl out/S10g/targets.tsv out/S10g/targets.tsv` prints zero deltas (verified).
