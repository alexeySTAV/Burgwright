# S8a: the market follows trade (amendment 52). Trade at a route cell c = S(c) x D(c) (gravity, one market):
#   S(c) = sum over entries/crossings e of w_e exp(-d(e,c)/Ls)        traders' goods arriving
#   D(c) = sum over household blocks h of spend_h exp(-d(h,c)/Ld)      households' spending by wealth band
# d = least route cost on the current surface (Traffic.dijk, hardened routes are cheap). The market's own trips and the manor/church trips are not inputs.
module Trade
import Main.Society, Main.Traffic
using Main.Society: pv, HALF, water_dist
N::Int = Traffic.N   # S10a
function set_half_tr!(h); global N = Traffic.N; end
push!(Society.HALF_HOOKS, set_half_tr!)
tp(k) = pv("trade", k)
# S9c (amendment 53): [flood] switch. FL[nm] = flood measure per route-grid cell (1 - height above nearest water within 300 m / dry_m, as society.jl flood).
const FL = Dict{String,Matrix{Float64}}()
fon() = pv("flood", "on") == true
dry(ts, c) = fon() ? 1 - pv("flood", "c_trade") * FL[ts.nm][c...] : 1.0
function prep!(ts)   # call once after tinit: builds FL, raises route movement cost base *= 1 + c_route*flood
    fon() || return
    W = ts.W; dem = Society.load_dem(ts.nm)
    if !haskey(FL, ts.nm)
        F = zeros(N, N)
        if dem !== nothing
            for i in 1:N, j in 1:N
                x = Traffic.cx(i); y = Traffic.cx(j); h = Society.height(dem, x, y); wl = NaN
                for r in 30.0:30.0:300.0, k in 0:11; a = k*pi/6; q = (x+r*cos(a), y+r*sin(a)); Society.wetat(W.M, q[1], q[2]) && (wl = Society.height(dem, q[1], q[2]); break); end
                F[i, j] = isnan(wl) ? 0.0 : 1 - clamp((h - wl)/pv("actors","dry_m"), 0.0, 1.0)
            end
        end
        FL[ts.nm] = F
    end
    W.base .*= 1 .+ pv("flood", "c_route") .* FL[ts.nm]
end

"supply sources: (cell, weight) at entries (road class, water access) and crossings, scaled with population"
function sources(ts, P)
    s = ts.W.s; sc = sqrt(max(P, 100.0) / 100); out = Tuple{Tuple{Int,Int},Float64}[]
    wa(p) = 1 + tp("w_water") * exp(-water_dist(s, p) / tp("water_len"))
    for ((e, _), c, w) in zip(s.entries, ts.ents, ts.ew); push!(out, (c, dry(ts, c) * sc * (w / 1.0) * wa(e))); end   # w = 1.5 main / 1 other (traffic.jl)
    for (cr, c) in zip(s.crossings, ts.crs); push!(out, (c, dry(ts, c) * sc * tp("w_cross") * wa(cr[1]))); end
    out
end
"households' spending on blocks: dem = [(point, hh-per-band vector)]"
function blocks(dem)
    B = tp("block_m"); acc = Dict{Tuple{Int,Int},Vector{Float64}}(); sp = Float64.(tp("spend"))
    for (p, h) in dem
        k = (floor(Int, (p[1] + HALF) / B), floor(Int, (p[2] + HALF) / B)); a = get!(acc, k, zeros(2 + 1))
        t = sum(h .* sp); a[1] += t * p[1]; a[2] += t * p[2]; a[3] += t
    end
    [(Traffic.nearest_open(ts_dummy[].W, (a[1]/a[3], a[2]/a[3])), a[3] * dry(ts_dummy[], Traffic.nearest_open(ts_dummy[].W, (a[1]/a[3], a[2]/a[3])))) for (k, a) in sort(collect(acc), by = first) if a[3] > 0]
end
const ts_dummy = Ref{Any}(nothing)
"decayed sum field over the grid from weighted source cells"
function field(ts, srcs, L; need = nothing)   # need = BitMatrix of cells whose value is used (route cells); others stay 0 (S10a2)
    F = zeros(N, N); C = Traffic.costmat(ts.W, ts.T); Cp = Traffic.padcost(ts.W, C); s = N + 2
    cells = need === nothing ? [(i, j) for i in 1:N, j in 1:N] : [(i, j) for i in 1:N, j in 1:N if need[i, j]]
    lin = [(i + 1) + j * s for (i, j) in cells]; cache = Dict{Tuple{Int,Int},Vector{Float64}}(); ws = Traffic.dialws(Cp)   # one Dijkstra per distinct source cell
    for (c, w) in srcs
        d = get!(() -> Traffic.dijk_d(Cp, c, need === nothing ? nothing : lin, ws), cache, c)
        @inbounds for (k, (i, j)) in enumerate(cells); v = d[lin[k]]; isfinite(v) && (F[i, j] += w * exp(-v / L)); end
    end
    F
end
# S10d2 (amendment 54): [hinterland] rural supply and spending at the entries. YR[] is set by society.jl each generation.
const YR = Ref(0)
const RLOG = Vector{Any}()   # (year, rural spend, urban spend) per review call
hp(k) = pv("hinterland", k)
function lin(xs, ys, x); x <= xs[1] && return Float64(ys[1]); x >= xs[end] && return Float64(ys[end])
    i = findlast(<=(x), xs); ys[i] + (ys[i+1] - ys[i]) * (x - xs[i]) / (xs[i+1] - xs[i]); end
"rural spend units (households x commercial fraction x spend weight) of the market area at year y, total over all entries"
function rural_total(nm, P, y)
    bo = nm in Society.BOHEMIAN; yrs = Float64.(hp("years"))
    dens = lin(yrs, hp("dens_eng"), y) * (bo ? hp("boh_scale") : 1.0)      # persons / km2
    rural = lin(yrs, hp("rural_share"), y); R = clamp(hp("r0") * (max(P, 100.0) / 2000)^0.25 * 1000, 5000.0, 25000.0)  # m
    hh = dens * rural / hp("hh_size") * pi * (R / 1000)^2
    hh * lin(yrs, hp("commercial"), y) * hp("band_w")
end
"rural demand blocks at the entries: (point, hh vector in spend units), split by entry weight (route class, input data)"
function rural_dem(ts, P)
    (hp("on") == true && YR[] > 0) || return Tuple{Tuple{Float64,Float64},Vector{Float64}}[]
    s = ts.W.s; tot = rural_total(ts.nm, P, YR[]); sw = sum(ts.ew)
    [(Tuple{Float64,Float64}(e), [0.0, 0, 0, 0, 0] .+ [0.0, 0, 0, 0, tot * w / sw / Float64(tp("spend")[5])]) for ((e, _), w) in zip(s.entries, ts.ew)]
end
"returns (S, D) fields"
function fields(ts, P, dem; need = nothing)
    ts_dummy[] = ts
    rd = rural_dem(ts, P); src = sources(ts, P)
    if !isempty(rd)   # rural supply at the entry cells: sup_k x rural spend
        for ((e, _), c, w) in zip(ts.W.s.entries, ts.ents, ts.ew); push!(src, (c, dry(ts, c) * hp("sup_k") * rural_total(ts.nm, P, YR[]) * w / sum(ts.ew))); end
    end
    sp = Float64.(tp("spend")); LAST[] = (YR[], sum(sum(h) * sp[5] for (_, h) in rd; init = 0.0), sum(sum(h .* sp) for (_, h) in dem; init = 0.0))
    S = field(ts, src, tp("sup_len"); need = need); D = field(ts, blocks(vcat(dem, rd)), tp("dem_len"); need = need); S, D
end
const LAST = Ref((0, 0.0, 0.0))
function winsum(X, R, i, j, r)
    v = 0.0; for a in max(1,i-r):min(N,i+r), b in max(1,j-r):min(N,j+r); R[a, b] && (v += X[a, b]); end; v
end
"candidate = route cell maximising the windowed trade score; `ok(i,j)` may add a site utility (lord's toll). Returns (score field value, (i,j))."
function peak(Tr, ts, util = (i, j) -> 0.0)
    r = tp("win_cells"); m = pv("actors", "edge_margin"); R = ts.R1; cells = Tuple{Int,Int}[]; vals = Float64[]
    for i in 1:N, j in 1:N
        R[i, j] || continue; (abs(Traffic.cx(i)) < HALF - m && abs(Traffic.cx(j)) < HALF - m) || continue
        push!(cells, (i, j)); push!(vals, winsum(Tr, R, i, j, r) * dry(ts, (i, j)))
    end
    isempty(cells) && return (0.0, (1, 1), 0.0)
    vmax = maximum(vals); best = 0; bs = -Inf
    for (k, c) in enumerate(cells); sc = vals[k] / max(vmax, 1e-12) + util(c...); sc > bs && (bs = sc; best = k); end
    (vals[best], cells[best], vmax)
end
"S9d: all admissible route cells with their windowed trade score / max (the same score peak() ranks)"
function cellvals(Tr, ts)
    r = tp("win_cells"); m = pv("actors", "edge_margin"); R = ts.R1; pts = Tuple{Float64,Float64}[]; vals = Float64[]
    for i in 1:N, j in 1:N
        R[i, j] || continue; (abs(Traffic.cx(i)) < HALF - m && abs(Traffic.cx(j)) < HALF - m) || continue
        push!(pts, (Traffic.cx(i), Traffic.cx(j))); push!(vals, winsum(Tr, R, i, j, r) * dry(ts, (i, j)))
    end
    pts, vals ./ max(maximum(vals), 1e-12)
end
function value_at(Tr, ts, p)
    r = tp("win_cells"); i0, j0 = Traffic.cell(p); R = ts.R1; bv = 0.0
    for i in max(1,i0-3):min(N,i0+3), j in max(1,j0-3):min(N,j0+3); R[i, j] && (bv = max(bv, winsum(Tr, R, i, j, r) * dry(ts, (i, j)))); end
    bv
end
# S10k1 (amendment 58): [safety] protection near the castle. prot = strength x era x exp(-d/L). Walls: not modelled (the sim has no wall object).
sp(k) = pv("safety", k)
safe_on() = sp("on") == true || get(ENV, "BURG_SAFETY", "") == "1"
era_mult(bo, y) = bo ? lin(Float64.(sp("era_years_boh")), Float64.(sp("era_boh")), Float64(y)) : lin(Float64.(sp("era_years_eng")), Float64.(sp("era_eng")), Float64(y))
function protection(castle, G, bo, y, p)
    G > 0 || return 0.0
    G / (G + sp("g0")) * era_mult(bo, y) * exp(-hypot(p[1] - castle[1], p[2] - castle[2]) / sp("L"))
end
"windowed trade score at p / vmax, for the full demand and the demand without the nuclei households (the garrison-demand pull = difference)"
function pull(ts, P, dem_full, dem_non, p)
    Sf, Df = fields(ts, P, dem_full; need = ts.R1); _, _, vmax = peak(Sf .* Df, ts); vf = value_at(Sf .* Df, ts, p)
    Sn, Dn = fields(ts, P, dem_non; need = ts.R1); vn = value_at(Sn .* Dn, ts, p)
    (vf / vmax, vn / vmax)
end
"""Placement at the charter date. The lord adds a toll utility for route cells on his land (onlord(i,j)); log line lists both sites and the utilities."""
function place(ts, P, dem, onlord; F = nothing)
    S, D = F === nothing ? fields(ts, P, dem) : F; Tr = S .* D
    v0, c0, vmax = peak(Tr, ts); v1, c1, _ = peak(Tr, ts, (i, j) -> tp("toll") * (onlord(i, j) ? 1.0 : 0.0))
    chosen = c1; cp = (Traffic.cx(chosen[1]), Traffic.cx(chosen[2]))
    log = "trade peak $(round(v0,sigdigits=3)) at ($(round(Traffic.cx(c0[1]),digits=0)),$(round(Traffic.cx(c0[2]),digits=0))); lord's utility = trade/max + $(tp("toll"))*on-his-land: chose ($(round(cp[1],digits=0)),$(round(cp[2],digits=0))) trade $(round(v1/vmax,digits=2)) of max, on lord land $(onlord(chosen...))"
    cp, log
end
"""Review after tstep!: challenger must beat current x hyst for hyst_gens consecutive generations. Returns (point, peak, current, moved). Appends supply/demand share at the market to out."""
function review(ts, P, dem, mp, outf; safe = nothing, frozen = false, oneshot = false)   # safe = (prot(p), weight) or nothing (S10k1: the market's location score gains weight x protection(p); hysteresis unchanged)
    chal0 = ts.chal
    S, D = fields(ts, P, dem; need = ts.R1); Tr = S .* D; push!(RLOG, LAST[])
    if safe === nothing
        pk, (i, j), _ = peak(Tr, ts); np = (Traffic.cx(i), Traffic.cx(j)); cur = value_at(Tr, ts, mp)
        cnd = pk > tp("hyst") * cur; ts.chal = cnd ? ts.chal + 1 : 0
    else
        pf, w = safe
        pk, (i, j), vmax = peak(Tr, ts, (a, b) -> w * pf((Traffic.cx(a), Traffic.cx(b)))); np = (Traffic.cx(i), Traffic.cx(j)); cur = value_at(Tr, ts, mp); vm = max(vmax, 1e-12)
        cnd = (pk / vm + w * pf(np)) > tp("hyst") * (cur / vm + w * pf(mp)); ts.chal = cnd ? ts.chal + 1 : 0
    end
    oneshot && (ts.chal = chal0)   # S10m1b: event generation decides one-shot: peak > hyst x current, counter untouched
    frozen && (ts.chal = 0)   # S10m1: no charter event this generation: the challenger is logged but not counted, the market stays
    res = if oneshot && cnd; (np, pk, cur, true) elseif oneshot; (mp, pk, cur, false) elseif !frozen && ts.chal >= tp("hyst_gens"); ts.chal = 0; (np, pk, cur, true) else (mp, pk, cur, false) end
    q = res[1]; i0, j0 = Traffic.cell(q); r = tp("win_cells"); R = ts.R1
    sh(X) = (tot = sum(X[R]); tot > 0 ? winsum(X, R, i0, j0, r) / tot : NaN)   # window's share of the route-cell total
    mkpath(dirname(outf)); open(outf, "a") do io; println(io, join((ts.nm, ts.seed, round(sh(S), digits=4), round(sh(D), digits=4), round(sh(Tr), digits=4), Int(res[4])), "\t")); end
    res
end
end # module
