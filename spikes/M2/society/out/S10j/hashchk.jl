# S10j local check: switch-off changes output. one site, one seed. usage: S_ALLON=1 [S_OFF=..] julia --project=. out/S10j/hashchk.jl Site seed
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"));
t = @elapsed r = s6b2_job(ARGS[1], parse(Int, ARGS[2]))
println("HASH off=", get(ENV,"S_OFF","(none)"), " allon=", get(ENV,"S_ALLON","0"), " ", string(hash(repr((r.c, r.mkt, r.bc, r.moff))), base=16), " mkt=", round.(r.mkt, digits=1), " ", round(t, digits=1), " s")
