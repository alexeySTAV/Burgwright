# SPDX-License-Identifier: GPL-3.0-or-later
# S11: merge res_S11_<abl>_s<seed>.jls files of a dir into one gate table per ablation + compare.tsv (pass / evaluable per gate, per ablation).
# usage (cwd spikes/M2/society): julia --project=. out/S11/merge.jl out/S11/res      -> out/S11/gate_<abl>.tsv, out/S11/compare.tsv
include(joinpath(@__DIR__, "..", "..", "run_s7.jl")); using Serialization
dir = ARGS[1]; files = sort(filter(f -> endswith(f, ".jls"), readdir(dir, join = true)))
abls = String[]; states = Dict{String,Vector{String}}(); byabl = Dict{String,Vector}()
for f in files
    m = match(r"res_S11_(.+)_s(\d+)\.jls$", basename(f)); m === nothing && continue
    a = String(m.captures[1]); haskey(byabl, a) || (byabl[a] = []; push!(abls, a)); r = deserialize(f); append!(byabl[a], r)
    haskey(states, a) || (states[a] = String[]); for x in r; push!(states[a], hasproperty(x, :sw) ? x.sw : string(derive_switch_state(a), " derived")); end
end
order = ["none", "rank_full", "assets", "rank_assets", "pin", "charter", "founder_road"]; sort!(abls, by = a -> something(findfirst(==(a), order), 99))
cols = ["G1a", "G1b", "G1c", "G2", "G3", "G4", "G5", "G6a", "G6b", "G6c", "SITE_PASS"]; tabs = Dict{String,Vector{Vector{String}}}()
for a in abls
    res = byabl[a]; sites = sort(unique(x.nm for x in res)); rows = []
    for nm in sites; push!(rows, gate2_site(nm, [x.c for x in sort(filter(x -> x.nm == nm, res), by = x -> x.seed)], site_nulls(nm))); end
    p = joinpath(@__DIR__, "gate_$(a).tsv"); open(p, "w") do io; gate2_table(io, rows; states = states[a]); end
    L = [split(l, "\t") for l in readlines(p) if !startswith(l, "#")]; tabs[a] = L   # line 1 = switch state
    println(a, ": ", length(res), " rows (seeds ", join(sort(unique(x.seed for x in res)), ","), "), ", length(sites), " sites")
end
open(joinpath(@__DIR__, "compare.tsv"), "w") do io
    for a in abls; println(io, "# ", a, ": ", replace(join(unique(states[a]), " || "), "# switch state: " => "")); end; println(io, "ablation\tseeds\t", join(cols, "\t"), "\tmedian_G1c_dist_m\tmedian_off_m")
    for a in abls
        L = tabs[a]; h = L[1]; body = [r for r in L[2:end] if !startswith(r[1], "pass/")]
        cnt = map(cols) do c; j = findfirst(==(c), h); v = [r[j] for r in body]; string(count(==("pass"), v), "/", count(!=("n/e"), v)); end
        med(c) = (j = findfirst(==(c), h); x = sort([parse(Float64, r[j]) for r in body if tryparse(Float64, r[j]) !== nothing]); isempty(x) ? "NaN" : string(round(x[cld(length(x), 2)], digits = 1)))
        println(io, a, "\t", length(unique(x.seed for x in byabl[a])), "\t", join(cnt, "\t"), "\t", med("med_seed_dist_m"), "\t", med("med_off_m"))
    end
end
println(read(joinpath(@__DIR__, "compare.tsv"), String))
