# julia --project=. out/S10e2/job.jl SITE SEED off|inst|bind  -> res-SITE-SEED-MODE.txt (core outputs) + money-par/band-MODE-SITE-SEED.tsv
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm, seed, sw = ARGS[1], parse(Int, ARGS[2]), ARGS[3]
for k in ("nuclei_lv","nuclei_hh","hinterland"); haskey(Society.PARAMS, k) && (Society.PARAMS[k]["on"]["v"] = true); end
Society.PARAMS["money"]["instrument"]["v"] = sw == "inst"; Society.PARAMS["money"]["bind"]["v"] = sw == "bind"; Society.empty_mlog!()
r = run_site(nm, "", seed=seed, quiet=true)
open(joinpath(@__DIR__, "res-$nm-$seed-$sw.txt"), "w") do io
    for k in (:nrec, :hist, :mkt, :manor, :csite, :ops, :vshare); println(io, k, " ", repr(getfield(r, k))); end
    for y in sort(collect(keys(r.snapd))); println(io, y, " ", repr((g6=r.snapd[y].g6, c=r.snapd[y].c))); end
    println(io, "devmax ", r.devmax, " ok ", r.ok)
end
if sw != "off"
    write(joinpath(@__DIR__, "money-par-$sw-$nm-$seed.tsv"), "site\tseed\tyear\tparcel\tuse\thh\trent_per_hh\trent_share\tbinds\tevent\tnew_hh\tbuild_cost\tpersons\tarea_ha\n" * join(Society.MLOG.par, "\n") * "\n")
    write(joinpath(@__DIR__, "money-band-$sw-$nm-$seed.tsv"), "site\tseed\tyear\tband\thh\trent\tincome\tshare\tunplaced\tpriced_out\n" * join(Society.MLOG.band, "\n") * "\n")
end
println(nm, " ", seed, " ", sw)
