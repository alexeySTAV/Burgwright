# julia --project=. out/S10m/job.jl SITE SEED on|off TAG -> out/S10m/id-SITE-SEED-on|off-TAG.txt and one summary line
using SHA
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
nm, seed, sw, tag = ARGS[1], parse(Int, ARGS[2]), ARGS[3], ARGS[4]
S = Society; P = S.PARAMS
for k in ("nuclei_lv","nuclei_hh","hinterland","old_core"); P[k]["on"]["v"] = true; end
P["money"]["bind"]["v"] = true; S.empty_mlog!()
P["charter"]["on"]["v"] = sw == "on"
t0 = time(); r = run_site(nm, "", seed=seed, quiet=true)
txt = join([repr(r.hist), repr(r.mkt), repr(r.manor), repr(r.nrec), join(r.ops, "\n"), join(S.MLOG.band, "\n")], "\n")
write(joinpath(@__DIR__, "id-$nm-$seed-$sw-$tag.txt"), txt)
d = hypot(r.mkt[1]-r.manor[1], r.mkt[2]-r.manor[2]); seat = haskey(r.snapd, 1850) ? r.snapd[1850].g6.seat : missing
mv = count(o -> occursin("market moved", o), r.ops)
println(nm, " ", seed, " ", sw, " ", tag, " castle_market_m=", round(d, digits=1), " moff1850=", round(get(r.moff, 1850, NaN), digits=1), " seat_on_route=", seat, " gens=", r.charter.gens, " events=", r.charter.events, " charter_moves=", r.charter.moves, " all_moves=", mv, " sha=", bytes2hex(sha1(txt))[1:10], " min ", round((time()-t0)/60, digits=2))
