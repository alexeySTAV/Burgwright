# S6b1: actors choose nuclei by their own desires (each choice logged with utilities); the market follows simulated through-traffic.
# Terrain enters only as actor desires (defensible, dry, near water or crossing) -- no site score, no origin.
module Actors
import Main.Society, Main.Traffic
using Main.Society: pv, pcent, wetat, HALF, load_dem, height, slope, water_dist
const N = Traffic.N; const CS = Traffic.CS
ap(k) = pv("actors", k)

# ---- terrain features at a point, from DEM + water mask (>= 90 m scale: 125/250 m rings) ----
function prominence(dem, p)
    hs = Float64[]; for r in (125.0, 250.0), k in 0:7; a = k*pi/4; push!(hs, height(dem, p[1]+r*cos(a), p[2]+r*sin(a))); end
    clamp((height(dem, p[1], p[2]) - sum(hs)/length(hs)) / ap("prom_m"), 0.0, 1.0)
end
function dryness(dem, M, p)   # height above the nearest water seen within 300 m; 1 if no water near
    h = height(dem, p[1], p[2]); wl = NaN
    for r in 30.0:30.0:300.0
        for k in 0:11
            a = k*pi/6; q = (p[1]+r*cos(a), p[2]+r*sin(a))
            wetat(M, q[1], q[2]) && (wl = height(dem, q[1], q[2]); break)
        end
        isnan(wl) || break
    end
    isnan(wl) ? 1.0 : clamp((h - wl) / ap("dry_m"), 0.0, 1.0) * (1 - clamp(slope(dem, p[1], p[2]) / 0.15, 0.0, 1.0))
end
function wcnear(s, p)
    dw = water_dist(s, p); dc = isempty(s.crossings) ? 1e4 : minimum(hypot(p[1]-c[1][1], p[2]-c[1][2]) for c in s.crossings)
    max(exp(-dw/ap("water_len")), exp(-dc/ap("cross_len")))
end

"""Lord then church choose a parcel by stated desires; roles are re-dealt around the two choices (as the cadastre did around the formula manor).
Returns (manor point, church parcel id, log lines)."""
function choose_nuclei!(parcels, s, M, dem)
    elig = [i for i in eachindex(parcels) if parcels[i].role in (:lord, :church, :peasant) && parcels[i].area >= ap("min_area")]
    cen = Dict(i => pcent(parcels[i].poly) for i in elig); log = String[]
    pr = Dict(i => prominence(dem, cen[i]) for i in elig); dr = Dict(i => dryness(dem, M, cen[i]) for i in elig); wc = Dict(i => wcnear(s, cen[i]) for i in elig)
    ul(i) = ap("lord_def")*pr[i] + ap("lord_dry")*dr[i] + ap("lord_wc")*wc[i]
    top3(f) = sort(elig, by = i -> (-f(i), i))[1:3]
    L = top3(ul); li = L[1]; manor = cen[li]
    push!(log, "lord\tparcel $(parcels[li].id) at ($(round(manor[1],digits=0)),$(round(manor[2],digits=0)))\tu=$(round(ul(li),digits=3)) = $(ap("lord_def"))*defensible $(round(pr[li],digits=2)) + $(ap("lord_dry"))*dry $(round(dr[li],digits=2)) + $(ap("lord_wc"))*water-or-crossing $(round(wc[li],digits=2)); runners-up " *
        join(("parcel $(parcels[i].id) u=$(round(ul(i),digits=3))" for i in L[2:3]), ", "))
    uc(i) = i == li ? -Inf : ap("ch_dry")*dr[i] + ap("ch_def")*pr[i] + ap("ch_wc")*wc[i] + ap("ch_lord")*exp(-hypot(cen[i][1]-manor[1], cen[i][2]-manor[2]) / ap("ch_lord_len"))
    C = top3(uc); ci = C[1]; cp = cen[ci]; dl = hypot(cp[1]-manor[1], cp[2]-manor[2])
    push!(log, "church\tparcel $(parcels[ci].id) at ($(round(cp[1],digits=0)),$(round(cp[2],digits=0)))\tu=$(round(uc(ci),digits=3)) = $(ap("ch_dry"))*dry $(round(dr[ci],digits=2)) + $(ap("ch_def"))*defensible $(round(pr[ci],digits=2)) + $(ap("ch_wc"))*water-or-crossing $(round(wc[ci],digits=2)) + $(ap("ch_lord"))*near-lord $(round(exp(-dl/ap("ch_lord_len")),digits=2)); runners-up " *
        join(("parcel $(parcels[i].id) u=$(round(uc(i),digits=3))" for i in C[2:3]), ", "))
    # re-deal roles on the same area rule as the cadastre: lords ~10 % of dry area around the manor (>= 2 parcels), church ~4 % around the church seat
    dryA = sum(parcels[i].area for i in elig); isl(i) = hypot(cen[i][1]-manor[1], cen[i][2]-manor[2])
    for i in elig; parcels[i].role = :peasant; parcels[i].owner = 1 + parcels[i].id % 97; end
    parcels[li].role = :lord; parcels[li].owner = 0; acc = parcels[li].area; nl = 1
    for i in sort(elig, by = i -> (isl(i), i)); (acc < 0.10*dryA || nl < 2) || break; parcels[i].role == :peasant && i != ci || continue; parcels[i].role = :lord; parcels[i].owner = 0; acc += parcels[i].area; nl += 1; end
    parcels[ci].role = :church; parcels[ci].owner = 0; acc = parcels[ci].area
    for i in sort(elig, by = i -> (hypot(cen[i][1]-cp[1], cen[i][2]-cp[2]), i)); acc < 0.04*dryA || break; parcels[i].role == :peasant || continue; parcels[i].role = :church; parcels[i].owner = 0; acc += parcels[i].area; end
    manor, parcels[ci].id, log
end

# ---- S6b1b: all simulated traffic (through + local household trips + trips to manor/church/market), as Traffic.tstep! routed it; decayed like T ----
function through!(Q, ts)
    for k in 1:3; ts.FQ[k] .= ts.FQ[k] .* Traffic.tp("decay") .+ ts.F[k]; end
    Q .= ts.FQ[1] .+ ts.FQ[2] .+ ts.FQ[3]
end
function window(Q, R, i, j, r)
    v = 0.0; for a in max(1,i-r):min(N,i+r), b in max(1,j-r):min(N,j+r); R[a, b] && (v += Q[a, b]); end; v
end
"through-traffic mass within r cells around each route cell; the market candidate is the maximum (ties: first in (i,j) order)"
function peak(Q, ts)
    r = ap("peak_cells"); m = ap("edge_margin"); best = (-1.0, (0, 0)); R = ts.R1
    for i in 1:N, j in 1:N
        R[i, j] || continue; (abs(Traffic.cx(i)) < HALF - m && abs(Traffic.cx(j)) < HALF - m) || continue
        v = 0.0; for a in max(1,i-r):min(N,i+r), b in max(1,j-r):min(N,j+r); R[a, b] && (v += Q[a, b]); end
        v > best[1] && (best = (v, (i, j)))
    end
    best
end
function value_at(Q, ts, p)   # through-traffic mass around the current market (best route cell within 3 cells; 0 if none)
    r = ap("peak_cells"); i0, j0 = Traffic.cell(p); R = ts.R1; bv = 0.0
    for i in max(1,i0-3):min(N,i0+3), j in max(1,j0-3):min(N,j0+3)
        R[i, j] || continue; v = 0.0
        for a in max(1,i-r):min(N,i+r), b in max(1,j-r):min(N,j+r); R[a, b] && (v += Q[a, b]); end
        bv = max(bv, v)
    end
    bv
end
"returns (point, peak value, current value, moved::Bool). A challenger must beat the current market x hyst for hyst_gens consecutive generations."
function review(Q, ts, mp)
    pv_, (i, j) = peak(Q, ts); np = (Traffic.cx(i), Traffic.cx(j))
    mp === nothing && return (np, pv_, 0.0, true)
    cur = value_at(Q, ts, mp)
    ts.chal = pv_ > ap("hyst") * cur ? ts.chal + 1 : 0
    res = if ts.chal >= ap("hyst_gens"); ts.chal = 0; (np, pv_, cur, true) else (mp, pv_, cur, false) end
    # flow share by kind around the market after this review (report only)
    q = res[1]; i0, j0 = Traffic.cell(q); r = ap("peak_cells"); w = [window(ts.FQ[k], ts.R1, i0, j0, r) for k in 1:3]; t = max(sum(w), 1e-9)
    open(joinpath(@__DIR__, "..", get(ENV, "S6_OUT", "out/S6b1b"), "shares.tsv"), "a") do io
        println(io, join((ts.nm, ts.seed, ts.chal, round.(w ./ t, digits=3)...), "\t"), "\t", Int(res[4]))
    end
    res
end
end # module
