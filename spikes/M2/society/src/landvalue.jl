# Route graph, market choice, route classes, per-parcel land value (street-level rent, Hull/London gradient shapes).
segdist(p, a, b) = (dx = b[1]-a[1]; dy = b[2]-a[2]; L2 = dx*dx+dy*dy; t = L2 == 0 ? 0.0 : clamp(((p[1]-a[1])*dx+(p[2]-a[2])*dy)/L2, 0.0, 1.0); hypot(p[1]-a[1]-t*dx, p[2]-a[2]-t*dy))
struct RGraph; V::Vector{Pt}; adj::Vector{Vector{Tuple{Int,Float64}}}; end
function build_graph(net)
    idx = Dict{Tuple{Float64,Float64},Int}(); V = Pt[]
    getv(p) = get!(idx, (round(p[1], digits=1), round(p[2], digits=1))) do; push!(V, p); length(V); end
    E = Set{Tuple{Int,Int}}()
    ends = Pt[]; for P in net.polys; push!(ends, P[1]); push!(ends, P[end]); end
    for P in net.polys
        Q = Pt[]
        for i in 1:length(P)-1
            a = P[i]; b = P[i+1]; push!(Q, a)
            ins = [(((e[1]-a[1])*(b[1]-a[1]) + (e[2]-a[2])*(b[2]-a[2]))/max(hypot(b[1]-a[1], b[2]-a[2])^2, 1e-9), e) for e in ends
                   if hypot(e[1]-a[1], e[2]-a[2]) > 1.5 && hypot(e[1]-b[1], e[2]-b[2]) > 1.5 && segdist(e, a, b) < 1.5]
            for (_, e) in sort(ins, by = first); push!(Q, e); end
        end
        push!(Q, P[end])
        for i in 1:length(Q)-1
            a = getv(Q[i]); b = getv(Q[i+1]); a != b && push!(E, (min(a,b), max(a,b)))
        end
    end
    adj = [Tuple{Int,Float64}[] for _ in V]
    for (a, b) in sort(collect(E)); l = hypot(V[a][1]-V[b][1], V[a][2]-V[b][2]); push!(adj[a], (b, l)); push!(adj[b], (a, l)); end
    RGraph(V, adj)
end
function dijk(g::RGraph, src)
    n = length(g.V); d = fill(Inf, n); pr = zeros(Int, n); done = falses(n); d[src] = 0.0
    for _ in 1:n
        u = 0; best = Inf
        for i in 1:n; if !done[i] && d[i] < best; best = d[i]; u = i; end; end
        u == 0 && break; done[u] = true
        for (v, l) in g.adj[u]; if d[u] + l < d[v]; d[v] = d[u] + l; pr[v] = u; end; end
    end
    d, pr
end
nearestv(g::RGraph, p) = argmin([hypot(v[1]-p[1], v[2]-p[2]) for v in g.V])

"market choice by the sim: betweenness of entry-pair shortest paths + degree + lord's manor + quay; never reads the origin"
function choose_market(g::RGraph, s::Site, net, manor, seed, skey)
    ev = [nearestv(g, e[1]) for e in s.entries]
    betw = zeros(length(g.V))
    for (k, a) in enumerate(ev)
        _, pr = dijk(g, a)
        for b in ev[k+1:end]
            v = b; while v != 0 && v != a; betw[v] += 1; v = pr[v]; end
            betw[a] += 1
        end
    end
    mb = max(maximum(betw), 1.0)
    brid = [((P[1][1]+P[end][1])/2, (P[1][2]+P[end][2])/2) for (P, br) in zip(net.polys, net.isbridge) if br]
    m = pv("market","edge_margin"); best = 0; bs = -Inf; sc = Dict{Int,Float64}()
    for v in eachindex(g.V)
        p = g.V[v]; length(g.adj[v]) >= 3 || continue
        (abs(p[1]) < HALF - m && abs(p[2]) < HALF - m) || continue
        dm = hypot(p[1]-manor[1], p[2]-manor[2]); dc = isempty(brid) ? 1e4 : minimum(hypot(p[1]-b[1], p[2]-b[2]) for b in brid)
        sc[v] = pv("market","w_betw")*betw[v]/mb + pv("market","w_deg")*(length(g.adj[v])-2) + pv("market","w_manor")*exp(-dm/300) +
                pv("market","w_cross")*exp(-dc/150) + pv("market","w_noise")*rnd(seed, 6, skey, 0, v)
    end
    for v in sort(collect(keys(sc))); sc[v] > bs && (bs = sc[v]; best = v); end
    best, ev
end

"edge usage by entry-to-market paths -> route samples (pos, route distance from market, usage weight)"
function route_samples(g::RGraph, s::Site, mkt, ev)
    d, pr = dijk(g, mkt); use = Dict{Tuple{Int,Int},Float64}()
    for (k, v) in enumerate(ev)
        w = s.entries[k][2] == "main" ? 1.5 : 1.0; u = v
        while u != mkt && u != 0; p = pr[u]; p == 0 && break; key = (min(u,p), max(u,p)); use[key] = get(use, key, 0.0) + w; u = p; end
    end
    S = Tuple{Pt,Float64,Float64}[]
    for a in eachindex(g.V), (b, l) in g.adj[a]
        a < b || continue
        (isfinite(d[a]) && isfinite(d[b])) || continue   # S6a3: vertices cut off from the market carry no samples
        n = max(1, ceil(Int, l/10)); u = get(use, (a, b), 0.0)
        for j in 0:n
            t = j/n; push!(S, ((g.V[a][1]+t*(g.V[b][1]-g.V[a][1]), g.V[a][2]+t*(g.V[b][2]-g.V[a][2])), (1-t)*d[a]+t*d[b], u))
        end
    end
    S, d
end

function water_dist(s::Site, p)
    d = Inf
    for (pl, _) in s.rivers, i in 1:length(pl)-1; d = min(d, segdist(p, pl[i], pl[i+1])); end
    for rings in s.wpolys, r in rings, i in eachindex(r); d = min(d, segdist(p, r[i], r[i % length(r) + 1])); end
    d
end

struct PGeo; c::Pt; nd::Float64; fclass::Symbol; dwater::Float64; elig::Bool; end
# S10a2: same values as the brute-force version (min over all samples of rd + of*dist; first nearest sample's use), found through a 30 m hash of the samples:
# nd by rings with a lower bound (rd >= 0 so rd + of*dd >= of*(k-1)*cell for ring k); bd / bu only matter when bd <= tm (< cell), so cells +-1 suffice; ties keep the lowest sample index.
function parcel_geo(s::Site, parcels, S, prev=nothing)
    tm = pv("landvalue","route_touch_m"); of = pv("landvalue","offroute_factor"); out = PGeo[]
    CELL = 30.0; grid = Dict{Tuple{Int,Int},Vector{Int}}(); xlo = Inf; xhi = -Inf; ylo = Inf; yhi = -Inf
    for (k, (q, _, _)) in enumerate(S)
        push!(get!(grid, (floor(Int, q[1]/CELL), floor(Int, q[2]/CELL)), Int[]), k)
        xlo = min(xlo, q[1]); xhi = max(xhi, q[1]); ylo = min(ylo, q[2]); yhi = max(yhi, q[2])
    end
    for (pi, p) in enumerate(parcels)
        c = prev === nothing ? pcent(p.poly) : prev[pi].c; nd = Inf; bu = 0.0; bd = Inf
        cx0 = floor(Int, c[1]/CELL); cy0 = floor(Int, c[2]/CELL)
        kmax = ceil(Int, max(abs(c[1]-xlo), abs(c[1]-xhi), abs(c[2]-ylo), abs(c[2]-yhi))/CELL) + 2
        for k in 0:kmax
            isfinite(nd) && of*(k-1)*CELL*(1 - 1e-9) >= nd && break
            for a in cx0-k:cx0+k, b in cy0-k:cy0+k
                (k == 0 || max(abs(a-cx0), abs(b-cy0)) == k) || continue
                for j in get(grid, (a, b), ())
                    q, rd, _ = S[j]; dd = hypot(q[1]-c[1], q[2]-c[2]); nd = min(nd, rd + of*dd)
                end
            end
        end
        for v in p.poly
            vx = floor(Int, v[1]/CELL); vy = floor(Int, v[2]/CELL); bdv = Inf; bj = 0
            for a in vx-1:vx+1, b in vy-1:vy+1, j in get(grid, (a, b), ())
                q = S[j][1]; dd = hypot(q[1]-v[1], q[2]-v[2])
                (dd < bdv || (dd == bdv && j < bj)) && (bdv = dd; bj = j)
            end
            bdv < bd && (bd = bdv; bu = S[bj][3])
        end
        fc = bd > tm ? :back : (bu >= 2.0 ? :main : (bu >= 1.0 ? :street : :lane))
        push!(out, PGeo(c, nd, fc, prev === nothing ? water_dist(s, c) : prev[pi].dwater, p.role != :water && p.wet < pv("conversion","wet_max")))
    end
    out
end

acc(d) = (max(d, pv("landvalue","dmin")) / pv("landvalue","d0"))^(-pv("landvalue","exponent"))
ffac(fc) = fc == :main ? pv("landvalue","front_main") : fc == :street ? pv("landvalue","front_street") : fc == :lane ? pv("landvalue","front_lane") : pv("landvalue","front_back")
"land value of a parcel: market node (route distance) + node 2 + station (after the railway), times frontage class"
function landvalue(pg::PGeo, node2::Pt, station::Union{Nothing,Pt})
    w2 = pv("landvalue","w_node2"); a = acc(pg.nd) + w2*acc(1.2*hypot(pg.c[1]-node2[1], pg.c[2]-node2[2])); wt = 1 + w2
    if station !== nothing; w3 = pv("landvalue","w_station"); a += w3*acc(1.2*hypot(pg.c[1]-station[1], pg.c[2]-station[2])); wt += w3; end
    a/wt * ffac(pg.fclass)
end
