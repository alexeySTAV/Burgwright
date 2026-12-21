# S6b1: actors choose nuclei by their own desires (each choice logged with utilities); the market follows simulated through-traffic.
# Terrain enters only as actor desires (defensible, dry, near water or crossing) -- no site score, no origin.
module Actors
import Main.Society, Main.Traffic
using Main.Society: pv, pcent, wetat, HALF, load_dem, height, slope, water_dist
N::Int = Traffic.N; CS::Float64 = Traffic.CS   # S10a
function set_half_a!(h); global N = Traffic.N; global CS = Traffic.CS; end
push!(Society.HALF_HOOKS, set_half_a!)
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
function choose_nuclei!(parcels, s, M, dem; lord::Int = 0, church::Int = 0, prox = nothing)   # S9d: lord/church may be forced (founder's choice); prox(point) replaces the near-lord church term (organic sites: near households)
    elig = [i for i in eachindex(parcels) if parcels[i].role in (:lord, :church, :peasant) && parcels[i].area >= ap("min_area")]
    cen = Dict(i => pcent(parcels[i].poly) for i in elig); log = String[]
    pr = Dict(i => prominence(dem, cen[i]) for i in elig); dr = Dict(i => dryness(dem, M, cen[i]) for i in elig); wc = Dict(i => wcnear(s, cen[i]) for i in elig)
    ul(i) = ap("lord_def")*pr[i] + ap("lord_dry")*dr[i] + ap("lord_wc")*wc[i]
    top3(f) = sort(elig, by = i -> (-f(i), i))[1:3]
    L = top3(ul); li = lord > 0 ? lord : L[1]; manor = cen[li]
    push!(log, "lord\tparcel $(parcels[li].id) at ($(round(manor[1],digits=0)),$(round(manor[2],digits=0)))\tu=$(round(ul(li),digits=3)) = $(ap("lord_def"))*defensible $(round(pr[li],digits=2)) + $(ap("lord_dry"))*dry $(round(dr[li],digits=2)) + $(ap("lord_wc"))*water-or-crossing $(round(wc[li],digits=2)); runners-up " *
        join(("parcel $(parcels[i].id) u=$(round(ul(i),digits=3))" for i in L[2:3]), ", "))
    nl_(i) = prox === nothing ? exp(-hypot(cen[i][1]-manor[1], cen[i][2]-manor[2]) / ap("ch_lord_len")) : prox(cen[i])
    uc(i) = i == li ? -Inf : ap("ch_dry")*dr[i] + ap("ch_def")*pr[i] + ap("ch_wc")*wc[i] + ap("ch_lord")*nl_(i)
    C = top3(uc); ci = church > 0 ? church : C[1]; cp = cen[ci]; dl = hypot(cp[1]-manor[1], cp[2]-manor[2])
    push!(log, "church\tparcel $(parcels[ci].id) at ($(round(cp[1],digits=0)),$(round(cp[2],digits=0)))\tu=$(round(uc(ci),digits=3)) = $(ap("ch_dry"))*dry $(round(dr[ci],digits=2)) + $(ap("ch_def"))*defensible $(round(pr[ci],digits=2)) + $(ap("ch_wc"))*water-or-crossing $(round(wc[ci],digits=2)) + $(ap("ch_lord"))*$(prox === nothing ? "near-lord" : "near-households") $(round(nl_(ci),digits=2)); runners-up " *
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

"""S11i diagnostic (S_PIN=full): manor = parcel at the first dated castle asset (containing it, else nearest centroid), else the eligible parcel nearest the market point mk; church = parcel at the
first dated minster/abbey/cathedral/priory/church asset, else the eligible parcel nearest mk that is not the manor's. Returns (lord parcel index, church parcel index, log lines)."""
function pin_full!(parcels, nm, mk, assets)
    elig = [i for i in eachindex(parcels) if parcels[i].role in (:lord, :church, :peasant) && parcels[i].area >= ap("min_area")]
    cen = Dict(i => pcent(parcels[i].poly) for i in elig)
    near(pt, ex) = sort([i for i in elig if i != ex], by = i -> (Main.Society.inring(parcels[i].poly, pt[1], pt[2]) ? 0.0 : 1.0 + hypot(cen[i][1]-pt[1], cen[i][2]-pt[2]), i))[1]
    ca = [a for a in assets if a.kind == "castle"]; ch = [a for a in assets if a.kind in ("minster", "abbey", "cathedral", "priory", "church")]
    li = isempty(ca) ? near(mk, 0) : near(ca[1].point, 0)
    ci = isempty(ch) ? near(mk, li) : near(ch[1].point, li)
    lg = ["pin_full manor: parcel $(parcels[li].id) at ($(round(cen[li][1],digits=0)),$(round(cen[li][2],digits=0))), source " * (isempty(ca) ? "nearest eligible parcel to the market" : "asset $(ca[1].label) ($(ca[1].year))"),
          "pin_full church: parcel $(parcels[ci].id) at ($(round(cen[ci][1],digits=0)),$(round(cen[ci][2],digits=0))), source " * (isempty(ch) ? "nearest eligible parcel to the market, not the manor's" : "asset $(ch[1].label) ($(ch[1].year))")]
    li, ci, lg
end

"""S10f (amendment 54, [old_core]): further parish churches at a town of 1100, one at a time, each by the organic church rule (the same desires; near-households term =
route-decayed household demand `prox`, discounted by the catchment of the churches already placed). Each takes one parcel (role :church). Returns (parcel ids, log)."""
function extra_churches!(parcels, s, M, dem, n::Int, prox, first_id::Int)
    elig = [i for i in eachindex(parcels) if parcels[i].role == :peasant && parcels[i].area >= ap("min_area")]
    cen = Dict(i => pcent(parcels[i].poly) for i in elig)
    pr = Dict(i => prominence(dem, cen[i]) for i in elig); dr = Dict(i => dryness(dem, M, cen[i]) for i in elig); wc = Dict(i => wcnear(s, cen[i]) for i in elig)
    placed = Tuple{Float64,Float64}[pcent(parcels[j].poly) for j in eachindex(parcels) if parcels[j].id == first_id]; ids = Int[]; lg = String[]
    cl = pv("old_core", "catch_len")
    for k in 2:n
        cover(p) = isempty(placed) ? 0.0 : maximum(exp(-hypot(p[1]-q[1], p[2]-q[2]) / cl) for q in placed)
        uc(i) = ap("ch_dry")*dr[i] + ap("ch_def")*pr[i] + ap("ch_wc")*wc[i] + ap("ch_lord")*prox(cen[i])*(1 - cover(cen[i]))
        cand = [i for i in elig if parcels[i].role == :peasant]; isempty(cand) && break
        i = sort(cand, by = i -> (-uc(i), i))[1]
        parcels[i].role = :church; parcels[i].owner = 0; push!(placed, cen[i]); push!(ids, parcels[i].id)
        push!(lg, "church $(k) of $(n): parcel $(parcels[i].id) at ($(round(cen[i][1],digits=0)),$(round(cen[i][2],digits=0))) u=$(round(uc(i),digits=3)) (old core: sited by households not yet served by an earlier church)")
    end
    ids, lg
end

# S10g3 (amendment 58 doc fix): a founder's road. Multi-source least-cost field from every route cell over the current cost surface (Traffic.costmat); every open cell c gets the
# trade score of the route cell its road would join (lab), the road length (m) and the road's predecessor chain. Revenue of a market at c = score(lab) * exp(-d(gate,c)/reach_len) - road_cost * length(c);
# route cells have length 0, so the S9d choice among route cells is the special case.
function road_field(ts, cells, vals, rcb)
    n = Traffic.N; s = n + 2; W = ts.W; Cp = Traffic.padcost(W, Traffic.costmat(W, ts.T))
    D = fill(Inf, s*s); Len = zeros(s*s); Lab = zeros(Int32, s*s); Prev = zeros(Int32, s*s); H = Tuple{Float64,Int}[]
    for (k, c) in enumerate(cells); i, j = Traffic.cell(c); id = (i + 1) + j*s; k0 = rcb > 0 ? -vals[k] : 0.0; D[id] = k0; Lab[id] = k; Prev[id] = 0; heap_push!(H, (k0, id)); end
    offs = (-1, 1, -s, s, -s-1, -s+1, s-1, s+1); stp = (1.0, 1.0, 1.0, 1.0, 1.4142, 1.4142, 1.4142, 1.4142)
    while !isempty(H)
        d, id = heap_pop!(H); d > D[id] && continue
        for (o, st) in zip(offs, stp)
            u = id + o; cv = Cp[u]; isfinite(cv) || continue; nd = d + (rcb > 0 ? rcb*CS*st*cv : st*cv)
            if nd < D[u]; D[u] = nd; Len[u] = Len[id] + st*CS; Lab[u] = Lab[id]; Prev[u] = id; heap_push!(H, (nd, u)); end
        end
    end
    D, Len, Lab, Prev
end
heap_push!(H, x) = Main.Society.heap_push!(H, x)
heap_pop!(H) = Main.Society.heap_pop!(H)
"""S9d founding (amendment 53): a planted founder chooses seat and market together. Utility(seat i, market cell c) = seat desire u_i (his own desires, weights sum 1)
+ w_rev * trade(c)/max * exp(-d(gate_i, c)/reach_len)  (expected tolls and rents at a market within reach of his gate). `fixed`: the seat predates the town, only the market is chosen.
Returns (lord parcel or 0, church parcel or 0, market point, log)."""
function found!(parcels, s, M, dem, kind, fixed, cells, vals; ts = nothing, seatpt = nothing, rank_full = false)
    elig = [i for i in eachindex(parcels) if parcels[i].role in (:lord, :church, :peasant) && parcels[i].area >= ap("min_area")]
    cen = Dict(i => pcent(parcels[i].poly) for i in elig)
    pr = Dict(i => prominence(dem, cen[i]) for i in elig); dr = Dict(i => dryness(dem, M, cen[i]) for i in elig); wc = Dict(i => wcnear(s, cen[i]) for i in elig)
    u = kind == :planted_lord ? (i -> ap("lord_def")*pr[i] + ap("lord_dry")*dr[i] + ap("lord_wc")*wc[i]) : (i -> (ap("ch_dry")*dr[i] + ap("ch_def")*pr[i] + ap("ch_wc")*wc[i]) / (ap("ch_dry") + ap("ch_def") + ap("ch_wc")))
    cand = sort(elig, by = i -> (-u(i), i))[1:(fixed ? 1 : rank_full ? length(elig) : pv("founding", "n_seats"))]   # S11c: rank_full = every eligible seat parcel is ranked by U (no pre-selection by desire)
    if fixed && seatpt !== nothing   # S11c [assets]: the seat predates the town; it is the castle's position (parcel containing it, else the nearest centroid)
        cand = [sort(elig, by = i -> (Main.Society.inring(parcels[i].poly, seatpt[1], seatpt[2]) ? 0.0 : 1.0 + hypot(cen[i][1]-seatpt[1], cen[i][2]-seatpt[2]), i))[1]]
    end
    wr = pv("founding", "w_rev"); rl = pv("founding", "reach_len"); rc = pv("founding", "road_cost"); best = (-Inf, 0, 0, 0.0, 0.0); alts = Tuple[]
    nn = Traffic.N; sp = nn + 2
    D, Len, Lab, Prev = road_field(ts, cells, vals, pv("founding", "road_best") > 0 ? rc : 0.0)
    ids = [id for id in eachindex(D) if isfinite(D[id])]
    pv("founding", "founder_road") == false && (ids = [id for id in ids if Len[id] == 0])   # S11e ablation: no founder's road, market on an existing route cell
    mpt(id) = (Traffic.cx(id % sp - 1), Traffic.cx(id ÷ sp))
    if haskey(ENV, "S_G3DBG")
        i0 = cand[1]; g = Traffic.cell(cen[i0]); gid = (g[1]+1) + g[2]*sp; println("G3DBG gate cell D=", D[gid], " len=", Len[gid], " vals(lab)=", isfinite(D[gid]) ? vals[Lab[gid]] : NaN, " nroute=", length(cells), " maxvals=", maximum(vals), " nfinite=", length(ids))
    end
    for i in cand
        bu = -Inf; bid = 0; br = 0.0
        for id in ids; c = mpt(id); rev = vals[Lab[id]] * exp(-hypot(c[1]-cen[i][1], c[2]-cen[i][2]) / rl) - rc * Len[id]; v = u(i) + wr*rev; v > bu && (bu = v; bid = id; br = rev); end
        push!(alts, (bu, i, u(i), br)); bu > best[1] && (best = (bu, i, bid, u(i), br))
    end
    sort!(alts, by = a -> (-a[1], a[2]))
    id = best[3]; mk = mpt(id); i = best[2]; rlen = Len[id]; ncell = 0
    if Len[id] > 0
        q = id; while q != 0; ii = q % sp - 1; jj = q ÷ sp; ts.T[ii, jj] = max(ts.T[ii, jj], Traffic.TSAT); ts.R1[ii, jj] = true; ncell += 1; q = Prev[q]; end
    end
    lg = "$(kind) founder$(fixed ? (seatpt !== nothing ? " (seat predates the town: castle asset position)" : " (seat predates the town, kept)") : ""): seat parcel $(parcels[i].id) at ($(round(cen[i][1],digits=0)),$(round(cen[i][2],digits=0))) with market ($(round(mk[1],digits=0)),$(round(mk[2],digits=0))); U = seat desire $(round(best[4],digits=3)) + $(wr)*revenue $(round(best[5],digits=3)) = $(round(best[1],digits=3)); founder's road: $(round(rlen,digits=0)) m, $(ncell) cells hardened, cost $(round(rc*rlen,digits=3)) netted in revenue; " *
        "runners-up (seat, U, desire, revenue): " * join(("parcel $(parcels[a[2]].id) $(round(a[1],digits=3)) $(round(a[3],digits=3)) $(round(a[4],digits=3))" for a in alts[2:min(3,end)]), "; ")
    (kind == :planted_lord ? i : 0, kind == :planted_bishop ? i : 0, mk, lg)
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
    haskey(ENV, "S6_OUT") && open(joinpath(@__DIR__, "..", ENV["S6_OUT"], "shares.tsv"), "a") do io
        println(io, join((ts.nm, ts.seed, ts.chal, round.(w ./ t, digits=3)...), "\t"), "\t", Int(res[4]))
    end
    res
end
end # module
