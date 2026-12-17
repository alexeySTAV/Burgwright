# S6a/S6a2: routes that grow from traffic (throwaway spike). Run: julia --project=. src/traffic.jl [Site ...]   (env S6_SEEDS=20, S6_OUT=out/S6a)
# 8 m grid, cost from slope (DEM) + water (blocked except crossing corridors); each 25 y generation, flow from every entry (and nucleus) to the
# nuclei along least-cost paths; traffic T per cell accumulates, decays, and lowers the cost of the cell (active-walker hardening).
# Routes = cells with T >= THR. Nuclei = crossings + traffic hot spots (emergent, no geometry formula). No cadastre coupling in this spike.
using Pkg; Pkg.activate(joinpath(@__DIR__, ".."))
isdefined(Main, :Society) || include(joinpath(@__DIR__, "Society.jl"))
isdefined(Main.Society, :DRIVERS) || Main.Society.include(joinpath(@__DIR__, "drivers.jl"))
using SHA
module Traffic
import ..Society
using ..Society: load_site, build_mask, wetat, load_dem, height, SITES, SITEDIR, DRIVERS, popdrv, rnd, mix64, HALF, heap_push!, heap_pop!
N::Int = 200; CS::Float64 = 8.0   # S10a: N follows the box (set_half!)
function set_half_t!(h); global N = round(Int, 2h / CS); end
push!(Society.HALF_HOOKS, set_half_t!)
cx(i) = -HALF + (i - 0.5) * CS
cell(p) = (clamp(floor(Int, (p[1] + HALF) / CS) + 1, 1, N), clamp(floor(Int, (p[2] + HALF) / CS) + 1, 1, N))
const NB = [(dx, dy) for dx in -1:1 for dy in -1:1 if (dx, dy) != (0, 0)]
const THR = 0.1; const DECAY = 0.85; const TSAT = 6.0; const HARD = 0.65

function setup(nm, seed)
    s = load_site(joinpath(SITEDIR, nm * ".json")); M = build_mask(s); dem = load_dem(nm)
    open_ = trues(N, N); base = ones(N, N)
    for i in 1:N, j in 1:N
        x = cx(i); y = cx(j)
        open_[i, j] = !(wetat(M, x, y) | wetat(M, x+3, y+3) | wetat(M, x-3, y-3))
    end
    for (p, k, _) in s.crossings, i in 1:N, j in 1:N
        hypot(cx(i)-p[1], cx(j)-p[2]) <= 45 && (open_[i, j] = true)
    end
    sl = zeros(N, N); for i in 1:N, j in 1:N; sl[i, j] = Society.slope(dem, cx(i), cx(j)); end
    for i in 1:N, j in 1:N
        base[i, j] = (1 + min(20.0, (sl[i, j] / 0.10)^2)) * (0.85 + 0.3 * rnd(seed, 61, UInt64(i * 1000 + j), 0, 0))
    end
    (s=s, M=M, open_=open_, base=base, sl=sl)
end
function nearest_open(W, p)
    i0, j0 = cell(p)
    for r in 0:20, dx in -r:r, dy in -r:r
        max(abs(dx), abs(dy)) == r || continue
        i = i0 + dx; j = j0 + dy
        (1 <= i <= N && 1 <= j <= N && W.open_[i, j]) && return (i, j)
    end
    (i0, j0)
end
id(i, j) = (i - 1) * N + j
# S10a2: same Dijkstra, same float expressions and the same (dist, id) order; cost matrix built once per T, heap on parallel arrays, no bounds checks.
costmat(W, T) = W.base .* (1 .- HARD .* min.(1.0, T ./ TSAT))
function dijk(W, T, src; C = costmat(W, T))
    n = N; dist = fill(Inf, n*n); prev = zeros(Int, n*n); op = W.open_
    hk = Float64[]; hv = Int[]; d0 = id(src...); dist[d0] = 0.0
    @inline less(k1, v1, k2, v2) = k1 < k2 || (k1 == k2 && v1 < v2)
    push!(hk, 0.0); push!(hv, d0)
    @inbounds while !isempty(hk)
        d = hk[1]; u = hv[1]; lk = pop!(hk); lv = pop!(hv); m = length(hk)
        if m > 0
            hk[1] = lk; hv[1] = lv; i = 1
            while true
                l = 2i; r = l + 1; sm = i
                l <= m && less(hk[l], hv[l], hk[sm], hv[sm]) && (sm = l); r <= m && less(hk[r], hv[r], hk[sm], hv[sm]) && (sm = r)
                sm == i && break; hk[i], hk[sm] = hk[sm], hk[i]; hv[i], hv[sm] = hv[sm], hv[i]; i = sm
            end
        end
        d > dist[u] && continue
        ui = (u - 1) ÷ n + 1; uj = (u - 1) % n + 1
        for (dx, dy) in NB
            vi = ui + dx; vj = uj + dy
            (1 <= vi <= n && 1 <= vj <= n && op[vi, vj]) || continue
            nd = d + (dx == 0 || dy == 0 ? 1.0 : 1.4142) * C[vi, vj]
            v = (vi - 1) * n + vj
            if nd < dist[v]
                dist[v] = nd; prev[v] = u; push!(hk, nd); push!(hv, v); i = length(hk)
                while i > 1 && less(hk[i], hv[i], hk[i÷2], hv[i÷2]); hk[i], hk[i÷2] = hk[i÷2], hk[i]; hv[i], hv[i÷2] = hv[i÷2], hv[i]; i ÷= 2; end
            end
        end
    end
    dist, prev
end
# S10a2: distance field only (no prev) on a padded cost matrix (closed / border cells cost Inf: nd = d + Inf never improves, so relaxations are the same as dijk's).
# `need` = list of padded linear indices that must be final; the search stops when all are popped (their dist is then exact). Same dist values as dijk at those cells.
function padcost(W, C)
    n = N; Cp = fill(Inf, n + 2, n + 2); op = W.open_
    @inbounds for j in 1:n, i in 1:n; op[i, j] && (Cp[i+1, j+1] = C[i, j]); end
    Cp
end
# S10a3: Dial bucket queue. Bucket width w <= every edge cost (Cp finite min * 0.99), so every node in the lowest non-empty bucket is final (any in-bucket order);
# dist values are the same min-over-relaxations as the heap version (order independent), so the same dist at every popped cell.
struct DialWS; w::Float64; K::Int; bn::Vector{Vector{Int}}; bk::Vector{Vector{Float64}}; end
function dialws(Cp)
    mn = Inf; mx = 0.0
    @inbounds for v in Cp; (isfinite(v) && v < mn) && (mn = v); (isfinite(v) && v > mx) && (mx = v); end
    w = mn * 0.99; K = ceil(Int, 1.4143 * mx / w) + 3
    DialWS(w, K, [Int[] for _ in 1:K], [Float64[] for _ in 1:K])
end
function dijk_d(Cp, src, need, ws::DialWS = dialws(Cp))
    s = size(Cp, 1); dist = fill(Inf, s * s); w = ws.w; K = ws.K; bn = ws.bn; bk = ws.bk
    isneed = falses(need === nothing ? 0 : s * s); need === nothing || foreach(l -> isneed[l] = true, need); left = need === nothing ? -1 : length(need)
    d0 = (src[1] + 1) + src[2] * s; dist[d0] = 0.0; push!(bn[1], d0); push!(bk[1], 0.0); live = 1; cur = 0; fin = false
    offs = (-1, 1, -s, s, -s-1, -s+1, s-1, s+1); stp = (1.0, 1.0, 1.0, 1.0, 1.4142, 1.4142, 1.4142, 1.4142)
    @inbounds while live > 0 && !fin
        slot = cur % K + 1; nb = bn[slot]; kb = bk[slot]; i = 1
        while i <= length(nb)
            u = nb[i]; d = kb[i]; i += 1; live -= 1
            d > dist[u] && continue
            if left >= 0 && isneed[u]; isneed[u] = false; left -= 1; left == 0 && (fin = true; break); end
            for q in 1:8
                v = u + offs[q]; nd = d + stp[q] * Cp[v]
                if nd < dist[v]
                    dist[v] = nd; sl = floor(Int, nd / w) % K + 1; push!(bn[sl], v); push!(bk[sl], nd); live += 1
                end
            end
        end
        fin && break
        empty!(nb); empty!(kb); cur += 1
    end
    for sl in 1:K; isempty(bn[sl]) || (empty!(bn[sl]); empty!(bk[sl])); end
    dist
end
# S10a3: tstep! paths from a Dial dist field (full search, no prev array). prev of v in `dijk` = the first-popped neighbour u with dist[u] + step*C[v] == dist[v]
# (strict improvements only; pop order = (dist, id)), so it is recovered here as the neighbour minimising (dist[u], id(u)) among exact-equal relaxations.
const DOFF = [(dx, dy, (dx == 0 || dy == 0) ? 1.0 : 1.4142) for dx in -1:1 for dy in -1:1 if (dx, dy) != (0, 0)]
function addpath_d!(Tn, dist, Cp, src, dst, f)
    s = N + 2; i = dst[1]; j = dst[2]; n = 0; si, sj = src
    while n < 4N
        Tn[i, j] += f; n += 1
        (i == si && j == sj) && break
        dv = dist[(i + 1) + j * s]; isfinite(dv) || break
        bu = Inf; bid = typemax(Int); bi = 0; bj = 0; cv = Cp[(i + 1) + j * s]
        for (dx, dy, st) in DOFF
            a = i + dx; b = j + dy; (1 <= a <= N && 1 <= b <= N) || continue
            du = dist[(a + 1) + b * s]; du + st * cv == dv || continue
            uid = (a - 1) * N + b
            (du < bu || (du == bu && uid < bid)) && (bu = du; bid = uid; bi = a; bj = b)
        end
        bi == 0 && break
        i = bi; j = bj
    end
end
function addpath!(Tn, prev, dst, f)
    u = id(dst...); n = 0
    while u != 0 && n < 4N; i = (u - 1) ÷ N + 1; j = (u - 1) % N + 1; Tn[i, j] += f; u = prev[u]; n += 1; end
end
function blur(T, r)
    S = zeros(N, N)
    for i in 1:N, j in 1:N
        T[i, j] > 0 || continue
        for a in max(1, i-r):min(N, i+r), b in max(1, j-r):min(N, j+r); S[a, b] += T[i, j]; end
    end
    S
end
function hardened(T); T .>= THR; end
function comps_ok(R, pts)   # all pts cells in one 8-connected component of R
    seen = falses(N, N); st = [pts[1]]; R[pts[1]...] || return false; seen[pts[1]...] = true
    while !isempty(st)
        i, j = pop!(st)
        for (dx, dy) in NB; a = i+dx; b = j+dy; (1 <= a <= N && 1 <= b <= N && R[a, b] && !seen[a, b]) && (seen[a, b] = true; push!(st, (a, b))); end
    end
    all(p -> R[p...] && seen[p...], pts)
end
function junctions(R)
    ring = [(-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)]; n = 0
    for i in 2:N-1, j in 2:N-1
        R[i, j] || continue
        v = [R[i+dx, j+dy] for (dx, dy) in ring]; t = count(k -> v[k] && !v[k % 8 + 1], 1:8)
        t >= 3 && (n += 1)
    end
    n
end


# --- S6a2: stateful route layer driven by the society loop -------------------------------------------------------------------
tp(k) = Society.pv("traffic", k)
function dilate(R)
    D = copy(R)
    for i in 1:N, j in 1:N; R[i, j] || continue
        for dx in -1:1, dy in -1:1; a = i+dx; b = j+dy; (1 <= a <= N && 1 <= b <= N) && (D[a, b] = true); end
    end
    D
end
"Zhang-Suen thinning to one-cell lines (8-connected skeleton)"
function thin(R0, prot=Tuple{Int,Int}[])
    R = copy(R0); ch = true; keep = Set(prot)
    P(i, j) = (R[i, j-1], R[i+1, j-1], R[i+1, j], R[i+1, j+1], R[i, j+1], R[i-1, j+1], R[i-1, j], R[i-1, j-1])   # p2..p9 clockwise from north (j-1 = "north")
    while ch
        ch = false
        for step in 1:2
            del = Tuple{Int,Int}[]
            for i in 2:N-1, j in 2:N-1
                R[i, j] || continue
                p = P(i, j); B = count(p); (2 <= B <= 6) || continue
                A = count(k -> !p[k] && p[k % 8 + 1], 1:8); A == 1 || continue
                if step == 1; (p[1] && p[3] && p[5]) && continue; (p[3] && p[5] && p[7]) && continue
                else (p[1] && p[3] && p[7]) && continue; (p[1] && p[5] && p[7]) && continue; end
                (i, j) in keep || push!(del, (i, j))
            end
            isempty(del) || (ch = true); for (i, j) in del; R[i, j] = false; end
        end
    end
    R
end
mutable struct TState
    W; T::Matrix{Float64}; ents::Vector{Tuple{Int,Int}}; ew::Vector{Float64}; crs::Vector{Tuple{Int,Int}}
    R1::BitMatrix; known::BitMatrix; nm::String; seed::Int
    F::Vector{Matrix{Float64}}; FQ::Vector{Matrix{Float64}}; chal::Int   # S6b1b: this generation's / decayed flow by kind (1 through, 2 local, 3 nuclei); consecutive challenger generations
end
function tinit(nm, seed)
    W = setup(nm, seed); s = W.s
    TState(W, zeros(N, N), [nearest_open(W, e) for (e, _) in s.entries], [c == "main" ? 1.5 : 1.0 for (_, c) in s.entries],
           [nearest_open(W, c[1]) for c in s.crossings], falses(N, N), falses(N, N), nm, seed,
           [zeros(N, N) for _ in 1:3], [zeros(N, N) for _ in 1:3], 0)
end
"one generation. locals = [(cell, weight)] local nuclei (market, church, manor); HH[ix,iy] = households whose parcel centroid is in the cell. Returns connected::Bool"
function tstep!(st::TState, P, locals, HH)
    W = st.W; T = st.T; sc = sqrt(max(P, 100.0) / 100)
    for k in 1:3; fill!(st.F[k], 0.0); end; F1, F2, F3 = st.F
    nuclei = vcat(st.crs, [c for (c, _) in locals]); nw = vcat(ones(length(st.crs)), [w for (_, w) in locals]) .* sc
    fr = max.(nw ./ sum(nw), 0.3); Tn = T .* tp("decay"); lph = tp("local_per_hh")
    C = costmat(W, T); Cp = padcost(W, C); ws = dialws(Cp); sd(c) = dijk_d(Cp, c, nothing, ws)
    for (e, we) in zip(st.ents, st.ew)
        dist = sd(e)
        for (k, nc) in enumerate(nuclei); addpath_d!(Tn, dist, Cp, e, nc, 2 * we * fr[k]); addpath_d!(F3, dist, Cp, e, nc, 2 * we * fr[k]); end
        for e2 in st.ents; e2 > e && (addpath_d!(Tn, dist, Cp, e, e2, 0.5 * we); addpath_d!(F1, dist, Cp, e, e2, 0.5 * we)); end
    end
    ncr = length(st.crs); hcells = [(i, j) for i in 1:N, j in 1:N if HH[i, j] > 0]
    for (k, nc) in enumerate(nuclei)
        dist = sd(nc)
        for k2 in k+1:length(nuclei); addpath_d!(Tn, dist, Cp, nc, nuclei[k2], 0.6 * sqrt(nw[k] * nw[k2])); addpath_d!(F3, dist, Cp, nc, nuclei[k2], 0.6 * sqrt(nw[k] * nw[k2])); end
        k > ncr || continue      # local nuclei: every household cell walks to it, weighted by households and the nucleus' share
        share = nw[k] / sum(nw[ncr+1:end])
        for c in hcells; addpath_d!(Tn, dist, Cp, nc, c, lph * HH[c...] * share); addpath_d!(F2, dist, Cp, nc, c, lph * HH[c...] * share); end
    end
    st.T = Tn; R = dilate(Tn .>= tp("thr")) .& W.open_; st.R1 = BitMatrix(thin(R, vcat(st.ents, st.crs)))
    comps_near(st.R1, vcat(st.ents, st.crs))
end
function snapcell(R, c)
    for r in 0:3, dx in -r:r, dy in -r:r
        max(abs(dx), abs(dy)) == r || continue
        i = c[1]+dx; j = c[2]+dy; (1 <= i <= N && 1 <= j <= N && R[i, j]) && return (i, j)
    end
    nothing
end
function comps_near(R, pts)   # each pt snaps to the nearest route cell within 3 cells; all snapped cells in one 8-connected component
    sn = [snapcell(R, c) for c in pts]; any(isnothing, sn) && return false
    comps_ok(R, Tuple{Int,Int}[c for c in sn])
end
function persist(a, b)   # share of a's route cells still route cells in b (exact, within 2 cells)
    na = count(a); na == 0 && return (NaN, NaN); near = 0
    for i in 1:N, j in 1:N; a[i, j] || continue; any(b[x, y] for x in max(1,i-2):min(N,i+2), y in max(1,j-2):min(N,j+2)) && (near += 1); end
    (count(a .& b) / na, near / na)
end
end # module
