# profile a run that cannot finish: it throws after DEADLINE s at the next traffic review, then dumps the flat profile.  julia --project=. out/S10a2/profi.jl SITE TAG DEADLINE
using Profile
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm = ARGS[1]; out = joinpath(@__DIR__, "prof-$nm-$(ARGS[2]).txt"); dl = parse(Float64, ARGS[3]); T0 = time()
function Trade.review(ts::Traffic.TState, P::Float64, dem::Vector, mp::Tuple, outf::String)
    time() - T0 > dl && error("deadline")
    invoke(Trade.review, Tuple{Any,Any,Any,Any,Any}, ts, P, dem, mp, outf)
end
Profile.init(n=10^7, delay=0.05)
try; @profile run_site(nm, "", seed=1, quiet=true); catch e; println("stopped: ", e); end
open(out, "w") do io; Profile.print(io; format=:flat, sortedby=:count, mincount=20, noisefloor=0); end
