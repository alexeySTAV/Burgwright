# S10a timing: one site, one seed, committed params, S_FLOOD=1 S_FOUND=1. usage: julia --project=. out/S10a/time1.jl SITE
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm = ARGS[1]; t0 = time()
r = run_site(nm, "", seed=1, quiet=true)
println(nm, " half ", Society.HALF, " N ", Traffic.N, " minutes ", round((time()-t0)/60, digits=2), " urban1930 ", r.hist[end].urban, " P ", r.hist[end].P, " mkt_off ", round(hypot(r.mkt[1]+r.bc[1], r.mkt[2]+r.bc[2])))
