# market height above nearest water (sim median over seeds) vs the origin's. usage: julia --project=. out/S9c/height.jl DIR > tsv
include(joinpath(@__DIR__, "..", "..", "src", "Society.jl")); include(joinpath(@__DIR__, "..", "..", "src", "drivers.jl"))
using .Society, Statistics
function hab(M, dem, p)   # height above nearest water, search to 600 m (24 rings)
    h = Society.height(dem, p[1], p[2])
    for r in 15.0:15.0:600.0, k in 0:23; a = k*pi/12; q = (p[1]+r*cos(a), p[2]+r*sin(a)); Society.wetat(M, q[1], q[2]) && return (h - Society.height(dem, q[1], q[2]), r); end
    (NaN, NaN)
end
println("site\tn\torigin_h\torigin_wd\tsim_med_h\tsim_med_wd")
for dir in ARGS, tag in ("A","B","C")
    f = joinpath(dir, "mkt_$tag.tsv"); isfile(f) || continue
    rows = [split(l, "\t") for l in readlines(f)[2:end]]
    for nm in unique(r[1] for r in rows)
        s = Society.load_site(joinpath(Society.SITEDIR, nm * ".json")); M = Society.build_mask(s); dem = Society.load_dem(nm)
        rs = [r for r in rows if r[1] == nm]; bc = (parse(Float64, rs[1][5]), parse(Float64, rs[1][6]))
        o = hab(M, dem, (-bc[1], -bc[2]))
        v = [hab(M, dem, (parse(Float64, r[3]), parse(Float64, r[4]))) for r in rs]
        println(nm, "\t", length(rs), "\t", round(o[1], digits=1), "\t", o[2], "\t", round(median(first.(v)), digits=1), "\t", median(last.(v)))
    end
end
