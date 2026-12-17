include(joinpath(@__DIR__, "..", "..", "src", "society.jl")); using Serialization
a = sort(deserialize(joinpath(@__DIR__, "res_A.jls")), by=x->(x.nm,x.seed)); b = sort(deserialize(joinpath(@__DIR__, "res_A2.jls")), by=x->(x.nm,x.seed))
st(x) = (x.nm, x.seed, x.c, x.vshare, x.nmoves, x.moff, x.mkt, x.bc, x.manor, x.csite)   # all fields but wall time t
println("A identical (all fields but t): ", length(a) == length(b) && all(isequal(st(x), st(y)) for (x, y) in zip(a, b)), "  n=", length(a))
