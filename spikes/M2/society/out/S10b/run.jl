# S10b: batch of (site, seeds) -> serialized per-seed results. env S_SITES, S_SEEDS (e.g. 1:10 or 3), S_TAG
include(joinpath(@__DIR__, "..", "..", "run_s7.jl"))
using Serialization
function main()
    root = normpath(joinpath(@__DIR__, "..", "..")); out = @__DIR__; t0 = time()
    sites = String.(split(get(ENV, "S_SITES", ""), ",")); sd = eval(Meta.parse(get(ENV, "S_SEEDS", "1:1"))); sd = collect(sd isa Integer ? (sd:sd) : sd)
    jobs = haskey(ENV, "S_JOBS") ? [(String(split(j, ":")[1]), parse(Int, split(j, ":")[2])) for j in split(ENV["S_JOBS"], ",")] : [(nm, s) for nm in sites for s in sd]
    res = pmap(j -> s6b2_job(j[1], j[2]), jobs; retry_delays=[])
    serialize(joinpath(out, "res_" * ENV["S_TAG"] * ".jls"), res)
    println("done ", round((time()-t0)/60, digits=2), " min")
end
main()
