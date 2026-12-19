# SPDX-License-Identifier: GPL-3.0-or-later
# S10j: like out/S10b/run.jl, plus MLOG cleared per job. env S_JOBS "Site:seed,...", S_TAG, S_ALLON=1, S_OFF=... (src/drivers.jl)
include(joinpath(@__DIR__, "..", "..", "run_s7.jl"))
using Serialization
function main()
    out = @__DIR__; t0 = time()
    jobs = [(String(split(j, ":")[1]), parse(Int, split(j, ":")[2])) for j in split(ENV["S_JOBS"], ",")]
    res = pmap(j -> (Main.Society.empty_mlog!(); s6b2_job(j[1], j[2])), jobs; retry_delays=[])
    serialize(joinpath(out, "res_" * ENV["S_TAG"] * ".jls"), res)
    println("done ", round((time()-t0)/60, digits=2), " min")
end
main()
