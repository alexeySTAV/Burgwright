# SPDX-License-Identifier: GPL-3.0-or-later
# S11h: one variant, Ludlow+Salisbury seed 1, 1850 svg. env set by caller (S_ALLON=1 + S_ASSETS=1 | S_PIN=1). arg1 = variant name
include(joinpath(@__DIR__, "..", "..", "src", "society.jl")); include(joinpath(@__DIR__, "..", "..", "src", "frame.jl"))
using Serialization
Main.Society.PARAMS["time"]["snapshots"]["v"] = [1850]
var = ARGS[1]; meta = Dict{String,Any}()
for nm in ["Ludlow", "Salisbury"]
    d = joinpath(@__DIR__, var, nm); mkpath(d); t0 = time()
    r = run_site(nm, d; seed=1)
    p = joinpath(d, nm, "1850.svg"); isfile(p) || (p = joinpath(d, "1850.svg"))
    meta[nm] = (svg=p, bounds=FRAME_LOG[p], mkt=r.mkt, manor=r.manor, csite=r.csite, bc=r.bc, secs=time()-t0)
    println(nm, " ", round(time()-t0, digits=1), " s")
end
serialize(joinpath(@__DIR__, var, "meta.jls"), meta)
