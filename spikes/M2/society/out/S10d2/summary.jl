using Serialization, Statistics
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
sites = ["Ludlow","Prachatice","SteinamRhein"]; rd(f) = deserialize(joinpath(@__DIR__, f))
io = open(joinpath(@__DIR__, "summary.tsv"), "w")
println(io, "site\tseed\trural_share_1100\t1300\t1500\t1700\t1850\tmkt_off_m\tmkt_on_m\tmkt_moved_m")
off_d = Dict(); on_d = Dict()
for nm in sites, s in 1:3
    on = rd("res-$nm-$s-on-A.jls"); off = rd("res-$nm-$s-off-A.jls"); bc = load_site(joinpath(SITEDIR, nm * ".json")).bc
    sh(y) = (c = filter(r -> r[1] <= y, on.rlog); isempty(c) ? NaN : (r = last(c); round(r[2]/(r[2]+r[3]), digits=3)))
    mo = on.mkt; mf = off.mkt
    d(m) = hypot(m[1]+bc[1], m[2]+bc[2]); push!(get!(off_d, nm, Float64[]), d(mf)); push!(get!(on_d, nm, Float64[]), d(mo))
    println(io, join((nm, s, sh(1100), sh(1300), sh(1500), sh(1700), sh(1850), round(d(mf), digits=0), round(d(mo), digits=0), round(hypot(mo[1]-mf[1], mo[2]-mf[2]), digits=0)), "\t"))
end
for nm in sites; println(io, "# $nm offset mean off $(round(mean(off_d[nm]),digits=0)) on $(round(mean(on_d[nm]),digits=0)); seed sd off $(round(std(off_d[nm]),digits=0)) on $(round(std(on_d[nm]),digits=0))"); end
close(io); println(read(joinpath(@__DIR__, "summary.tsv"), String))
