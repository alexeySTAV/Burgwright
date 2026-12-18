# usage: timeout 600 bash out/S10f/run.sh MODES...   (5 old-town sites + Ludlow control x seeds 1-3; then: cmp res-*-off vs -on for Ludlow)
cd "$(dirname "$0")/../.."
for m in "$@"; do for s in SteinamRhein Totnes Stamford Ludlow; do for sd in 1 2 3; do timeout 170 julia --project=. out/S10f/job.jl $s $sd $m 2>&1 | tail -1; done; done; done
