using Profile
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm = ARGS[1]
Profile.init(n=10^7, delay=0.02)
t0=time()
@profile run_site(nm, "", seed=1, quiet=true)
println("min ", (time()-t0)/60)
open(joinpath(@__DIR__, "prof-$nm.txt"), "w") do io; Profile.print(io; format=:flat, sortedby=:count, mincount=50, noisefloor=0); end
open(joinpath(@__DIR__, "proft-$nm.txt"), "w") do io; Profile.print(io; format=:tree, mincount=200, maxdepth=14); end
