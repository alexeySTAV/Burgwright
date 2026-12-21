# SPDX-License-Identifier: GPL-3.0-or-later
# S11i: rescore stored S11 pin results with G6c_grid. usage (cwd spikes/M2/society): julia --project=. out/S11i/rescore.jl out/S11/res pin out/S11i/gate_pin_grid.tsv
include(joinpath(@__DIR__, "..", "..", "run_s7.jl")); using Serialization
dir, abl, outp = ARGS[1], ARGS[2], ARGS[3]; bsz = Float64.(Main.Society.pv("bands", "size"))
res = []; for f in sort(readdir(dir, join = true)); occursin("res_S11_$(abl)_s", basename(f)) && append!(res, deserialize(f)); end
sites = sort(unique(x.nm for x in res))
open(outp, "w") do io
    println(io, "# S11i G6c vs G6c_grid (50 m grid, square-footprint approximation), variant ", abl, ", ", length(res), " runs")
    println(io, "site\tG6c\tG6c_pass\tG6c_grid\tG6c_grid_pass\tper_seed_G6c\tper_seed_G6c_grid")
    for nm in sites
        rs = [x.c for x in sort(filter(x -> x.nm == nm, res), by = x -> x.seed)]
        g = g6_site(rs); gg = g6c_grid_site(rs, bsz)
        ps = [r.snapd[1850].g6.ratio for r in rs if haskey(r.snapd, 1850)]
        pg = [g6grid_ratio(r.snapd[1850].g6.nul, r.snapd[1850].g6.uc, (r.mkt[1]-r.bc[1], r.mkt[2]-r.bc[2]), bsz) for r in rs if haskey(r.snapd, 1850)]
        f(x) = isnan(x) ? "n/e" : string(round(x, digits = 2))
        println(io, join((nm, f(g.ratio6), isnan(g.ratio6) ? "n/e" : g.ratio6 >= 1.5 ? "pass" : "fail", f(gg), isnan(gg) ? "n/e" : gg >= 1.5 ? "pass" : "fail", join(f.(ps), ","), join(f.(pg), ",")), "\t"))
    end
end
println(read(outp, String))
