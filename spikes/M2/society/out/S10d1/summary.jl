using Serialization, Statistics
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
sites = ["Ludlow","Prachatice","SteinamRhein"]; rd(f) = deserialize(joinpath(@__DIR__, f))
io = open(joinpath(@__DIR__, "summary.tsv"), "w")
println(io, "site\tseed\tyear\tnuc_hh_by_band\tnuc_hh\tnuc_persons\tspend_share\ttown_hh\tmkt_off_m\tmkt_on_m\tmkt_dist_off_on_m\tG6b_dm_off\tG6b_dm_on\tnucparc_g6b_1850")
for nm in sites, s in 1:3
    on = rd("res-$nm-$s-on-A.jls"); off = rd("res-$nm-$s-off-A.jls")
    for y in (1350, 1850)
        r = on.nrec[y]; mo = on.mkt; mf = off.mkt; bc = load_site(joinpath(SITEDIR, nm * ".json")).bc
        f(x) = (g = x.snap[y].g6; g.dm)
        println(io, join((nm, s, y, string(Int.(r.hh)), Int(sum(r.hh)), round(r.persons, digits=1), round(r.spend_share, digits=4), r.townhh,
            round(hypot(mf[1]+bc[1], mf[2]+bc[2]), digits=0), round(hypot(mo[1]+bc[1], mo[2]+bc[2]), digits=0), round(hypot(mo[1]-mf[1], mo[2]-mf[2]), digits=0), round(f(off), digits=0), round(f(on), digits=0), on.snap[y].g6.nucparc), "\t"))
    end
end
close(io); println(read(joinpath(@__DIR__, "summary.tsv"), String))
