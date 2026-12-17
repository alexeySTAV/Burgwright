# usage: run.sh MODES...   (runs trio x seeds 1-3)
cd "$(dirname "$0")/../.."
for m in "$@"; do for s in Ludlow Prachatice SteinamRhein; do for sd in 1 2 3; do julia --project=. out/S10e2/job.jl $s $sd $m 2>&1 | tail -1; done; done; done
