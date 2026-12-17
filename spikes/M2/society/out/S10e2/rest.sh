cd "$(dirname "$0")/../.."
for s in Ludlow Prachatice SteinamRhein; do for sd in 1 2 3; do [ -f out/S10e2/res-$s-$sd-inst.txt ] || julia --project=. out/S10e2/job.jl $s $sd inst 2>&1 | tail -1; done; done
