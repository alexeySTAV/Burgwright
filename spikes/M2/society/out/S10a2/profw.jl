# profile with a watchdog: dumps the profile after DEADLINE s even if the run is unfinished. julia -t 2,1 --project=. out/S10a2/profw.jl SITE DEADLINE
using Profile
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm = ARGS[1]; dl = parse(Float64, ARGS[2]); out = joinpath(@__DIR__, "prof-$nm-$(ARGS[3]).txt")
Profile.init(n=10^7, delay=0.05)
function dump()
    open(out, "w") do io; Profile.print(io; format=:flat, sortedby=:count, mincount=20, noisefloor=0); end
end
Threads.@spawn :interactive (sleep(dl); Profile.stop_timer(); dump(); println("watchdog dump"); flush(stdout); exit(0))
t0 = time(); @profile run_site(nm, "", seed=1, quiet=true)
println("min ", (time()-t0)/60); dump()
