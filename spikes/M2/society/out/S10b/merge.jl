# merge res_*.jls -> gate_all.tsv, mkt_all.tsv, report_all.tsv. usage: julia --project=. out/S10b/merge.jl TAG...
include(joinpath(@__DIR__, "..", "..", "src", "society.jl")); using Serialization
res = vcat([deserialize(joinpath(@__DIR__, "res_$t.jls")) for t in ARGS]...)
sites = sort(unique(x.nm for x in res)); rows = []
for nm in sites; push!(rows, gate2_site(nm, [x.c for x in sort(filter(x -> x.nm == nm, res), by=x->x.seed)], site_nulls(nm))); end
open(joinpath(@__DIR__, "gate_all.tsv"), "w") do io; gate2_table(io, rows); end
open(joinpath(@__DIR__, "mkt_all.tsv"), "w") do io
    println(io, "site\tseed\tx\ty\tbcx\tbcy"); for x in sort(res, by=x->(x.nm,x.seed)); println(io, join((x.nm, x.seed, round(x.mkt[1], digits=1), round(x.mkt[2], digits=1), x.bc[1], x.bc[2]), "\t")); end
end
