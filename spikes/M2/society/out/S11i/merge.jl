# SPDX-License-Identifier: GPL-3.0-or-later
# S11i: merge res_S11i_pinfull_s<seed>.jls of a dir -> out/S11i/gate_pinfull.tsv (v5 table + G6c_grid column).
# usage (cwd spikes/M2/society): julia --project=. out/S11i/merge.jl out/S11i/res
include(joinpath(@__DIR__, "..", "..", "run_s7.jl")); using Serialization
dir = ARGS[1]; bsz = Float64.(Main.Society.pv("bands", "size")); res = []; states = String[]
for f in sort(readdir(dir, join = true)); occursin(r"res_S11i_pinfull_s\d+\.jls$", f) || continue; r = deserialize(f); append!(res, r); for x in r; push!(states, x.sw); end; end
sites = sort(unique(x.nm for x in res)); rows = []; gg = Dict{String,Float64}()
for nm in sites
    rs = [x.c for x in sort(filter(x -> x.nm == nm, res), by = x -> x.seed)]
    push!(rows, gate2_site(nm, rs, site_nulls(nm))); gg[nm] = g6c_grid_site(rs, bsz)
end
tmp = joinpath(@__DIR__, "gate_pinfull_base.tsv"); open(tmp, "w") do io; gate2_table(io, rows; states = states); end
L = readlines(tmp); rm(tmp); hi = findfirst(l -> startswith(l, "site\t"), L)
open(joinpath(@__DIR__, "gate_pinfull.tsv"), "w") do io
    for (k, l) in enumerate(L)
        if k < hi; println(io, l)
        elseif k == hi; println(io, l, "\tG6c_grid")
        else
            nm = split(l, "\t")[1]; println(io, l, "\t", haskey(gg, nm) ? (isnan(gg[nm]) ? "n/e" : string(round(gg[nm], digits = 2))) : "")
        end
    end
end
open(joinpath(@__DIR__, "pinfull_nuclei.tsv"), "w") do io
    println(io, "site\tseed\tmanor_xy_sim\tchurch_xy_sim\tmarket_xy_origin"); for x in res; println(io, join((x.nm, x.seed, x.manor, x.csite, x.mkt), "\t")); end
end
println(read(joinpath(@__DIR__, "gate_pinfull.tsv"), String))
