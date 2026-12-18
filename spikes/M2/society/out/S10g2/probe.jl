include(joinpath(@__DIR__, "..", "run_s7.jl"))
@everywhere begin
using Main.Society: pv
function dbgfound!(parcels, s, M, dem, kind, fixed, cells, vals)
    A = Main.Actors; ap = A.ap; pcent = Main.Society.pcent
    elig = [i for i in eachindex(parcels) if parcels[i].role in (:lord, :church, :peasant) && parcels[i].area >= ap("min_area")]
    cen = Dict(i => pcent(parcels[i].poly) for i in elig)
    pr = Dict(i => A.prominence(dem, cen[i]) for i in elig); dr = Dict(i => A.dryness(dem, M, cen[i]) for i in elig); wc = Dict(i => A.wcnear(s, cen[i]) for i in elig)
    u = kind == :planted_lord ? (i -> ap("lord_def")*pr[i] + ap("lord_dry")*dr[i] + ap("lord_wc")*wc[i]) : (i -> (ap("ch_dry")*dr[i] + ap("ch_def")*pr[i] + ap("ch_wc")*wc[i]) / (ap("ch_dry") + ap("ch_def") + ap("ch_wc")))
    ord = sort(elig, by = i -> (-u(i), i)); cand = ord[1:(fixed ? 1 : pv("founding","n_seats"))]
    wr = pv("founding","w_rev"); rl = pv("founding","reach_len")
    println("DBG kind=$kind fixed=$fixed ncells=$(length(cells)) nelig=$(length(elig)) wr=$wr ns=$(length(cand))  u(top)=$(round(u(ord[1]),digits=3)) u(12th)=$(round(u(ord[min(12,end)]),digits=3)) u(last)=$(round(u(ord[end]),digits=3))")
    for i in cand
        dall = [hypot(c[1]-cen[i][1], c[2]-cen[i][2]) for c in cells]
        revs = [vals[k]*exp(-dall[k]/rl) for k in eachindex(cells)]
        kb = argmax(revs); nn = argmin(dall)
        println("DBG seat $(parcels[i].id) u=$(round(u(i),digits=3)) best mkt d=$(round(dall[kb])) val=$(round(vals[kb],digits=3)) rev=$(round(revs[kb],digits=3)) | nearest route cell d=$(round(dall[nn])) val=$(round(vals[nn],digits=3)) | rev(<=400m max)=$(round(maximum([revs[k] for k in eachindex(cells) if dall[k]<=400]; init=0.0),digits=3))")
    end
    Main.Actors.found_orig!(parcels, s, M, dem, kind, fixed, cells, vals)
end
let src = read(joinpath("/home/alexey/probe/Burgwright/spikes/M2/society", "src", "actors.jl"), String)
    i0 = findfirst("function found!(", src)[1]; i1 = findnext("\nend\n", src, i0)[1] + 4
    body = replace(src[i0:i1], "function found!(" => "function found_orig!(")
    Core.eval(Main.Actors, Meta.parse(body))
end
Core.eval(Main.Actors, :(found!(parcels, s, M, dem, kind, fixed, cells, vals) = Main.dbgfound!(parcels, s, M, dem, kind, fixed, cells, vals)))
end
nm = ARGS[1]; seed = parse(Int, ARGS[2])
S = Main.Society; P = S.PARAMS
for k in ("nuclei_lv","nuclei_hh","hinterland","old_core"); P[k]["on"]["v"] = true; end
P["money"]["bind"]["v"] = true; S.empty_mlog!()
for a in ARGS[3:end]; id, f = split(a, "="); sec, key = split(id, "."); P[sec][key]["v"] = parse(Float64, f) end
r = Main.run_site(nm, "", seed = seed, quiet = true)
println("T bc=", r.bc, " manor=", round.(r.manor), " mkt_final=", round.(r.mkt), " d_final=", round(hypot(r.mkt[1]-r.manor[1], r.mkt[2]-r.manor[2])))
for o in r.ops; occursin("charter", o) && println("CHARTER ", o); end
println("MSEQ"); for (y,x,yy) in r.mseq; println(y,"\t",round(x),"\t",round(yy),"\t",round(hypot(x-r.manor[1], yy-r.manor[2]))); end
println("MLOG(year,from,to,cur,peak,step,off)"); for m in r.mlog; println(m); end
