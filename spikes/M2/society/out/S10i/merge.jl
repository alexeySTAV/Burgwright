# SPDX-License-Identifier: GPL-3.0-or-later
# S10i: merge the per-seed results of one CI run into its gate table (same rule as out/S10b/merge.jl; dir and tag are arguments).
# usage (cwd spikes/M2/society; pool: POOL=1 S_SITEDIR=$PWD/../realdata/pool in front):
#   julia --project=. out/S10i/merge.jl out/S10i/resA A     -> out/S10i/gate_A.tsv, out/S10i/mkt_A.tsv
include(joinpath(@__DIR__, "..", "..", "run_s7.jl")); using Serialization   # run_s7 defines DRIVERS (pool_setup! when POOL=1)
dir, tag = ARGS[1], ARGS[2]
res = vcat([deserialize(f) for f in sort(filter(f -> endswith(f, ".jls"), readdir(dir, join = true)))]...)
sites = sort(unique(x.nm for x in res)); rows = []
for nm in sites; push!(rows, gate2_site(nm, [x.c for x in sort(filter(x -> x.nm == nm, res), by = x -> x.seed)], site_nulls(nm))); end
open(joinpath(@__DIR__, "gate_$(tag).tsv"), "w") do io; gate2_table(io, rows); end
open(joinpath(@__DIR__, "mkt_$(tag).tsv"), "w") do io
    println(io, "site\tseed\tx\ty\tbcx\tbcy"); for x in sort(res, by = x -> (x.nm, x.seed)); println(io, join((x.nm, x.seed, round(x.mkt[1], digits = 1), round(x.mkt[2], digits = 1), x.bc[1], x.bc[2]), "\t")); end
end
println("merged ", length(res), " rows, ", length(sites), " sites")
