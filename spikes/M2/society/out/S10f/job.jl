# timeout 590 julia --project=. out/S10f/job.jl SITE SEED off|on  -> res-SITE-SEED-MODE.txt (core outputs, same format as S10e2) + info line
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm, seed, sw = ARGS[1], parse(Int, ARGS[2]), ARGS[3]
for k in ("nuclei_lv","nuclei_hh","hinterland"); haskey(Society.PARAMS, k) && (Society.PARAMS[k]["on"]["v"] = true); end
Society.PARAMS["money"]["bind"]["v"] = true; Society.empty_mlog!()   # the S10e2 default stack
Society.PARAMS["old_core"]["on"]["v"] = sw == "on"
r = run_site(nm, "", seed=seed, quiet=true)
open(joinpath(@__DIR__, "res-$nm-$seed-$sw.txt"), "w") do io
    for k in (:nrec, :hist, :mkt, :manor, :csite, :ops, :vshare); println(io, k, " ", repr(getfield(r, k))); end
    for y in sort(collect(keys(r.snapd))); println(io, y, " ", repr((g6=r.snapd[y].g6, c=r.snapd[y].c))); end
    println(io, "devmax ", r.devmax, " ok ", r.ok)
end
nch = count(o -> occursin("church ", o) && occursin(" of ", o), r.ops); h0 = r.hist[findfirst(q -> q.year == 1100, r.hist)]
println(nm, " ", seed, " ", sw, " churches_extra=", nch, " hist1100=", h0, " mkt=", round.(r.mkt, digits=0))
