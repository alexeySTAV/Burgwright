# era-by-era identity trace: julia --project=. out/S10a2/trace.jl SRCDIR SITE OUTFILE   (hash of T, R1 and the review result after every traffic tick; run old and new, diff the files)
srcdir = ARGS[1]; nm = ARGS[2]; tf = ARGS[3]
ENV["S_SITEDIR"] = normpath(joinpath(@__DIR__, "..", "..", "..", "realdata", "sites"))
include(joinpath(srcdir, "society.jl"))
const TRF = open(tf, "w")
function Trade.review(ts::Traffic.TState, P::Float64, dem::Vector, mp::Tuple, outf::String)
    r = invoke(Trade.review, Tuple{Any,Any,Any,Any,Any}, ts, P, dem, mp, outf)
    println(TRF, P, " ", hash(vec(ts.T)), " ", hash(vec(ts.R1)), " ", r); flush(TRF); r
end
t0 = time(); r = run_site(nm, "", seed=1, quiet=true); close(TRF); println(nm, " done min ", round((time()-t0)/60, digits=2))
