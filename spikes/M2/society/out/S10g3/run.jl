include(joinpath(@__DIR__, "..", "..", "run_s7.jl"))
@everywhere using Main.Society
jobs = [("Ludlow",1),("CeskyKrumlov",1),("Salisbury",1),("Prachatice",1),("Prachatice",2)]
res = pmap(j -> (r = run_site(j[1], "", seed=j[2], quiet=true); (j, hypot(r.mkt[1]-r.manor[1], r.mkt[2]-r.manor[2]), join([o for o in r.ops if occursin("founder",o)], " ## "), [o for o in r.ops if !occursin("founder",o) && occursin("mark",lowercase(o))])), jobs; retry_delays=[])
for (j, d, tl, c) in res
    println(j, " castle_market=", round(d), " | ", tl)
end
println("--- moves")
for (j,d,tl,mv) in res; println(j); for o in mv; println("   ", first(o,230)); end; end
