# julia out/S10k/compare.jl OFF.tsv ON.tsv  -> per target: in-range counts off/on, delta, and the S10k2 verdict.
# Reads targets.tsv-format files (site seed target key value lo hi status). "in" counts rows with status in; info rows (lo>hi) are not counted.
# Verdict: ON iff planted castle_market_m in-range count rises by >= 2 runs AND no other target's in-range count falls by > 2 runs.
function load(f)
    cnt = Dict{String,Int}(); n = Dict{String,Int}()
    for (i, l) in enumerate(eachline(f)); i == 1 && continue; c = split(l, "\t"); length(c) >= 8 || continue
        t = c[3] == "castle_market_m" ? (c[4] == "planted" ? "castle_market_m[planted]" : "castle_market_m[info]") : c[3]
        c[8] == "info" || (n[t] = get(n, t, 0) + 1; c[8] == "in" && (cnt[t] = get(cnt, t, 0) + 1))
    end
    cnt, n
end
a, na = load(ARGS[1]); b, nb = load(ARGS[2])
ts = sort(collect(union(keys(na), keys(nb)))); ok = true
println(rpad("target", 28), lpad("runs_off", 9), lpad("in_off", 8), lpad("runs_on", 9), lpad("in_on", 7), lpad("delta", 7))
for t in ts
    d = get(b, t, 0) - get(a, t, 0)
    println(rpad(t, 28), lpad(get(na, t, 0), 9), lpad(get(a, t, 0), 8), lpad(get(nb, t, 0), 9), lpad(get(b, t, 0), 7), lpad(d, 7))
    t != "castle_market_m[planted]" && d < -2 && (global ok = false)
end
rise = get(b, "castle_market_m[planted]", 0) - get(a, "castle_market_m[planted]", 0)
println("verdict: ", rise >= 2 && ok ? "ON (castle_market planted +$rise, no other target falls by > 2)" : "OFF (castle_market planted delta $rise; other targets ok: $ok)")
