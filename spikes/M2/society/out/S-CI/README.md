# S-CI: society runs on GitHub Actions

Workflow `.github/workflows/society.yml` (workflow_dispatch only). Inputs:
- `script`: command run from `spikes/M2/society` via `bash -c`; env `SHARD` (the shard string) and `SHARD_IDX` (0-based). Use
  `$SHARD_IDX` in run tags so shards write different files (targets.jl names output `<tag>_<i0>.tsv`).
- `shards`: JSON list of strings, one matrix job each (default `["all"]`).
- `out`: path under spikes/M2/society uploaded per shard (default `out/S10g/runs`), artifact `society-shard-<i>`.
- `timeout_minutes`: per job (default 120). Matrix `fail-fast: false`.
Final job `merge`: artifact `society-merged` = all shard files + `merged.tsv` (concatenated *.tsv, no dedupe).
Setup: Julia 1.13.5 (setup-julia@v2, julia-actions/cache@v2 depot cache), `Pkg.instantiate()` from the committed Manifest, Python 3.12 + numpy + pillow.
DEM: `ref/dem.py` for the 11 dev sites into `ref/cache/dem`, cache key `dem-<hash of ref/dem_index.json + ref/dem.py>`. Never uploaded or committed.

## S-CI2 command (S10g dev rows, Ludlow and Totnes seed 1; two shards)
    gh workflow run society.yml --ref society-sim -f script='julia --project=. targets.jl run ci$SHARD_IDX jobs "$SHARD"' -f shards='["Ludlow:1:","Totnes:1:"]' -f out=out/S10g/runs

(Single shard variant: `-f shards='["Ludlow:1:,Totnes:1:"]'`, tag `ci0`.) Per-site rows are independent of sharding, so the merged
rows must equal the local rows below at the same SHA (compare sorted, ignoring file order; rows with ov empty). Note `out` must be
a path the script writes to: here out/S10g/runs (only the new ci*_0.tsv files exist in a fresh checkout besides committed ones;
committed files are uploaded too, harmless, so filter on `ci*`).

## Local command at any SHA (same rows)
    cd spikes/M2/society && timeout 590 julia --project=. targets.jl run cilocal jobs "Ludlow:1:,Totnes:1:"
-> out/S10g/runs/cilocal_0.tsv (~1.5 min). Compare `sort cilocal_0.tsv` with `sort cat ci*_0.tsv`; at the S10g SHA both equal the 47
Ludlow/Totnes seed-1 baseline rows of out/S10g/runs/d1_0.tsv (verified locally, diff empty). Delete cilocal_0.tsv afterwards.
