using Pkg; Pkg.activate(@__DIR__)
include(joinpath(@__DIR__, "src", "Society.jl"))
Society.run_s0(joinpath(@__DIR__, "out", "S0"))
