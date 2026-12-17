# julia --project=. out/S10d2/job.jl SITE SEED on|off TAG  -> out/S10d2/res-SITE-SEED-on|off-TAG.jls  (switch set on PARAMS, no env)
using Serialization
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm, seed, sw, tag = ARGS[1], parse(Int, ARGS[2]), ARGS[3], ARGS[4]
Society.PARAMS["nuclei_hh"]["on"]["v"] = true; Society.PARAMS["hinterland"]["on"]["v"] = sw == "on"; empty!(Trade.RLOG)
t0 = time(); r = run_site(nm, "", seed=seed, quiet=true)
out = (rlog=copy(Trade.RLOG), nrec=r.nrec, hist=r.hist, mkt=r.mkt, manor=r.manor, csite=r.csite, ops=r.ops, vshare=r.vshare,
       snap=Dict(y => (g6=r.snapd[y].g6, lvd=r.snapd[y].lvd, c=r.snapd[y].c) for y in (1350, 1850)), g6all=[(y, r.snapd[y].g6) for y in sort(collect(keys(r.snapd)))])
f = joinpath(@__DIR__, "res-$nm-$seed-$sw-$tag.jls"); serialize(f, out)
open(joinpath(@__DIR__, "id-$nm-$seed-$sw-$tag.txt"), "w") do io
    for k in (:rlog, :nrec, :hist, :mkt, :manor, :csite, :ops, :vshare); println(io, k, " ", repr(getfield(out, k))); end
    println(io, "g6all ", repr(out.g6all)); for y in (1350, 1850); println(io, y, " ", repr(out.snap[y])); end
end
println(nm, " ", seed, " ", sw, " ", tag, " min ", round((time()-t0)/60, digits=2))
