# S9e renders: julia --project=. -e 'include("render_s9e.jl")' -> out/S9e/<Site>/{1300,1600,1850}.svg (seed 1, flood off, S9b2 model), one frame per site
include(joinpath(@__DIR__, "src", "society.jl")); include(joinpath(@__DIR__, "src", "frame.jl"))
Main.Society.PARAMS["time"]["snapshots"]["v"] = [1300, 1600, 1850]
open(joinpath(@__DIR__, "out", "S9e_frames.tsv"), "w") do io
    println(io, "site\tx0\tx1\ty0\ty1\tside_m\tmin_margin_m\tinside")
    for nm in ["Ludlow", "Prachatice", "SteinamRhein"]
        d = joinpath(@__DIR__, "out", "S9e", nm); mkpath(d)
        run_site(nm, d; seed=1)
        fr, m = reframe([joinpath(d, nm, "$y.svg") for y in (1300, 1600, 1850)])
        println(io, join((nm, round.(fr, digits=0)..., round(fr[2]-fr[1], digits=0), round(m, digits=1), m >= 0), "\t")); flush(io)
    end
end
