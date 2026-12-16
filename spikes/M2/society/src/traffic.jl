# S6a: routes that grow from traffic (throwaway spike). Run: julia --project=. src/traffic.jl [Site ...]   (env S6_SEEDS=20, S6_OUT=out/S6a)
# 8 m grid, cost from slope (DEM) + water (blocked except crossing corridors); each 25 y generation, flow from every entry (and nucleus) to the
# nuclei along least-cost paths; traffic T per cell accumulates, decays, and lowers the cost of the cell (active-walker hardening).
# Routes = cells with T >= THR. Nuclei = crossings + traffic hot spots (emergent, no geometry formula). No cadastre coupling in this spike.
using Pkg; Pkg.activate(joinpath(@__DIR__, ".."))
isdefined(Main, :Society) || include(joinpath(@__DIR__, "Society.jl"))
Main.Society.include(joinpath(@__DIR__, "drivers.jl"))
using SHA
module Traffic
import ..Society
using ..Society: load_site, build_mask, wetat, load_dem, height, SITES, SITEDIR, DRIVERS, popdrv, rnd, mix64, HALF, heap_push!, heap_pop!
const N = 200; const CS = 8.0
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
function dijk(W, T, src)
    dist = fill(Inf, N*N); prev = zeros(Int, N*N); H = Tuple{Float64,Int}[]
    d0 = id(src...); dist[d0] = 0.0; heap_push!(H, (0.0, d0))
    while !isempty(H)
        d, u = heap_pop!(H); d > dist[u] && continue
        ui = (u - 1) ÷ N + 1; uj = (u - 1) % N + 1
        for (dx, dy) in NB
            vi = ui + dx; vj = uj + dy
            (1 <= vi <= N && 1 <= vj <= N && W.open_[vi, vj]) || continue
            c = W.base[vi, vj] * (1 - HARD * min(1.0, T[vi, vj] / TSAT))
            nd = d + (dx == 0 || dy == 0 ? 1.0 : 1.4142) * c
            v = id(vi, vj); nd < dist[v] && (dist[v] = nd; prev[v] = u; heap_push!(H, (nd, v)))
        end
    end
    dist, prev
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

function run(nm, seed; outdir=nothing, snapyears=(1300, 1850))
    W = setup(nm, seed); s = W.s; d = DRIVERS[nm]
    ents = [nearest_open(W, e) for (e, _) in s.entries]; ew = [c == "main" ? 1.5 : 1.0 for (_, c) in s.entries]
    crs = [nearest_open(W, c[1]) for c in s.crossings]
    must = vcat(ents, crs)
    T = zeros(N, N); nuclei = copy(crs); nw = ones(length(crs))
    hist = NamedTuple[]; snaps = Dict{Int,Any}(); allok = true
    for y in 1100:25:1850
        P = popdrv(d, y); sc = sqrt(max(P, 100.0) / 100)
        # emergent nuclei: hottest smoothed-traffic cell away from existing nuclei, as population allows
        tgt = clamp(floor(Int, log2(max(P, 1.0) / 150)), 0, 4)
        if length(nuclei) - length(crs) < tgt
            S = blur(T, 6); bs = 0.0; bc = (0, 0)
            for i in 1:N, j in 1:N
                (W.open_[i, j] && S[i, j] > bs && all(q -> hypot(q[1]-i, q[2]-j) * CS >= 150, nuclei)) && (bs = S[i, j]; bc = (i, j))
            end
            bc != (0, 0) && (push!(nuclei, bc); push!(nw, 1.0))
        end
        wts = [k <= length(crs) ? 1.0 : 1.5 for k in eachindex(nuclei)] .* sc
        ew_ = ew; Tn = T .* DECAY
        fr = max.(wts ./ sum(wts), 0.3)
        for (e, we) in zip(ents, ew_)
            _, prev = dijk(W, T, e)
            for (k, nc) in enumerate(nuclei); addpath!(Tn, prev, nc, 2 * we * fr[k]); end
            for e2 in ents; e2 > e && addpath!(Tn, prev, e2, 0.5 * we); end
        end
        for (k, nc) in enumerate(nuclei)
            _, prev = dijk(W, T, nc)
            for k2 in k+1:length(nuclei); addpath!(Tn, prev, nuclei[k2], 0.6 * sqrt(wts[k] * wts[k2])); end
        end
        T = Tn; R = hardened(T)
        ok = comps_ok(R, must); allok &= ok
        push!(hist, (year=y, P=P, len=count(R) * CS, junc=junctions(R), ok=ok, nn=length(nuclei)))
        y in snapyears && (snaps[y] = (R=copy(R), T=copy(T), nuclei=copy(nuclei)))
    end
    (nm=nm, seed=seed, hist=hist, snaps=snaps, allok=allok, W=W, ents=ents, crs=crs)
end
function persist(r)
    a = r.snaps[1300].R; b = r.snaps[1850].R; na = count(a); na == 0 && return (NaN, NaN)
    ex = count(a .& b) / na
    near = 0
    for i in 1:N, j in 1:N; a[i, j] || continue; any(b[x, y] for x in max(1,i-2):min(N,i+2), y in max(1,j-2):min(N,j+2)) && (near += 1); end
    (ex, near / na)
end
sx(x) = round((x + HALF) * 0.6, digits=1); sy(y) = round((HALF - y) * 0.6, digits=1)
function render(path, r, yr)
    W = round(Int, 2HALF * 0.6); io = IOBuffer(); sn = r.snaps[yr]; R = sn.R; T = sn.T; s = r.W.s
    println(io, """<svg xmlns="http://www.w3.org/2000/svg" width="$W" height="$W" viewBox="0 0 $W $W"><rect width="$W" height="$W" fill="#fff"/>""")
    for i in 1:N, j in 1:N; r.W.open_[i, j] || continue; end
    for i in 1:N, j in 1:N
        wetat(r.W.M, cx(i), cx(j)) && println(io, """<rect x="$(sx(cx(i)-4))" y="$(sy(cx(j)+4))" width="4.9" height="4.9" fill="#8fb8de"/>""")
    end
    for i in 1:N, j in 1:N
        R[i, j] || continue
        for (dx, dy) in ((1,0),(0,1),(1,1),(1,-1))
            a = i+dx; b = j+dy; (1 <= a <= N && 1 <= b <= N && R[a, b]) || continue
            w = 1.2 + 2.5 * min(1.0, T[i, j] / 12)
            println(io, """<line x1="$(sx(cx(i)))" y1="$(sy(cx(j)))" x2="$(sx(cx(a)))" y2="$(sy(cx(b)))" stroke="#222" stroke-width="$(round(w, digits=1))" stroke-linecap="round"/>""")
        end
    end
    for (p, _, _) in s.crossings; println(io, """<rect x="$(sx(p[1])-3)" y="$(sy(p[2])-3)" width="6" height="6" fill="#fff" stroke="#d00" stroke-width="1.2"/>"""); end
    for (e, _) in s.entries; println(io, """<polygon points="$(sx(e[1])),$(sy(e[2])-7) $(sx(e[1])-6),$(sy(e[2])+5) $(sx(e[1])+6),$(sy(e[2])+5)" fill="#000"/>"""); end
    for (k, (i, j)) in enumerate(sn.nuclei); println(io, """<circle cx="$(sx(cx(i)))" cy="$(sy(cx(j)))" r="6" fill="$(k <= length(r.crs) ? "none" : "#f90")" stroke="#f90" stroke-width="2"/>"""); end
    println(io, """<text x="8" y="16" font-family="sans-serif" font-size="13">$(r.nm) $(yr) seed $(r.seed)</text></svg>""")
    write(path, take!(io))
end

function main(sites)
    out = get(ENV, "S6_OUT", joinpath(@__DIR__, "..", "out", "S6a")); mkpath(out); ns = parse(Int, get(ENV, "S6_SEEDS", "20")); t0 = time()
    open(joinpath(out, "gens.tsv"), "w") do g; open(joinpath(out, "summary.tsv"), "w") do sm
        println(g, "site\tseed\tyear\tpop\troute_m\tjunctions\tnuclei\tconnected")
        println(sm, "site\tseed\tall_connected\tlen1300\tlen1850\tjunc1300\tjunc1850\tpersist_exact\tpersist_2cells")
        for nm in sites, seed in 1:ns
            r = run(nm, seed)
            for h in r.hist; println(g, join((nm, seed, h.year, round(Int, h.P), round(Int, h.len), h.junc, h.nn, h.ok), "\t")); end
            h(y) = r.hist[findfirst(q -> q.year == y, r.hist)]; pe = persist(r)
            println(sm, join((nm, seed, r.allok, h(1300).len, h(1850).len, h(1300).junc, h(1850).junc, round(pe[1], digits=3), round(pe[2], digits=3)), "\t"))
            if seed <= 2; for yr in (1300, 1850); render(joinpath(out, "$(nm)-s$(seed)-$(yr).svg"), r, yr); end; end
        end
    end; end
    println("done in ", round(time() - t0, digits=1), " s")
end
end # module
if abspath(PROGRAM_FILE) == (@__FILE__); Traffic.main(isempty(ARGS) ? ["Ludlow", "Prachatice"] : ARGS); end
