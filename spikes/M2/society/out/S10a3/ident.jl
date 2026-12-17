# S10a3 identity + timing: julia --project=. out/S10a3/ident.jl SITE TAG   (writes out/S10a3/ident-SITE-TAG.txt, prints md5 + minutes)
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm = ARGS[1]; tag = ARGS[2]; t0 = time()
r = run_site(nm, "", seed=1, quiet=true)
f = joinpath(@__DIR__, "ident-$nm-$tag.txt")
open(f, "w") do io
    for k in (:hist, :mkt, :moff, :ops, :mlog, :choices, :manor, :csite, :vshare, :snapd, :rent, :devmax, :off_ec)
        println(io, k, " ", repr(getfield(r, k)))
    end
    println(io, "tr ", repr(r.tr.hist), repr(r.tr.cuts), repr(r.tr.mp), repr(r.tr.snaps))
end
println(nm, " ", tag, " min ", round((time()-t0)/60, digits=2), " md5 ", read(`md5sum $f`, String)[1:32])
