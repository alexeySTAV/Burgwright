# S8b renders: julia --project=. -e 'include("render_s8b.jl")' -> out/S8b/render/<Site>/{1300,1600,1850}.svg (seed 1, frozen params)
include(joinpath(@__DIR__, "src", "society.jl"))
Main.Society.PARAMS["time"]["snapshots"]["v"] = [1300, 1600, 1850]
for nm in ["Ludlow", "Prachatice", "SteinamRhein"]
    run_site(nm, joinpath(@__DIR__, "out", "S8b", "render"); seed=1)
end
