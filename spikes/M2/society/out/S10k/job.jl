# julia --project=. out/S10k/job.jl SITE SEED on|off W TAG [SRCDIR] -> out/S10k/id-SITE-SEED-on|off-W-TAG.txt (full ops, hist, market, manor) and a hash line
using SHA
src = length(ARGS) >= 6 ? ARGS[6] : joinpath(@__DIR__, "..", "..")
include(joinpath(src, "src", "society.jl"))
nm, seed, sw, w, tag = ARGS[1], parse(Int, ARGS[2]), ARGS[3], parse(Float64, ARGS[4]), ARGS[5]
S = Society; P = S.PARAMS
for k in ("nuclei_lv","nuclei_hh","hinterland","old_core"); P[k]["on"]["v"] = true; end
P["money"]["bind"]["v"] = true; S.empty_mlog!()
haskey(P, "safety") && (P["safety"]["on"]["v"] = sw == "on"; P["safety"]["w_safety"]["v"] = w)
t0 = time(); r = run_site(nm, "", seed=seed, quiet=true)
txt = join([repr(r.hist), repr(r.mkt), repr(r.manor), repr(r.nrec), join(r.ops, "\n"), join(S.MLOG.band, "\n")], "\n")
f = joinpath(@__DIR__, "id-$nm-$seed-$sw-$w-$tag.txt"); write(f, txt)
d = hypot(r.mkt[1]-r.manor[1], r.mkt[2]-r.manor[2]); hz = r.hist[end]
b50 = [split(l, "\t") for l in S.MLOG.band]; hs = [parse(Float64, c[8]) for c in b50 if c[3] == "1850" && c[8] != "NA"]
println(nm, " ", seed, " ", sw, " w=", w, " ", tag, " castle_market_m=", round(d, digits=1), " mkt=", round.(r.mkt, digits=0), " housing1850_mean=", isempty(hs) ? NaN : round(sum(hs)/length(hs), digits=4), " P1930in=", round(hz.inbox, digits=0), " sha=", bytes2hex(sha1(txt))[1:10], " min ", round((time()-t0)/60, digits=2))
for l in r.ops; occursin("safety", l) && println("   ", l); end
