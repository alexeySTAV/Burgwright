# Pre-urban cadastre (methods A+C, B for Czech sites), water mask, parcel graph, routes.
const Pt = NTuple{2,Float64}
const Poly = Vector{Pt}
const HALF = 800.0           # simulation box half-size (m), same for all sites
const RES = 4.0              # water mask resolution (m)
const NM = Int(2HALF / RES)

struct Site
    name::String; pop::Int
    entries::Vector{Tuple{Pt,String}}
    crossings::Vector{Tuple{Pt,String,Float64}}   # point, kind, bearing (NaN if none)
    rivers::Vector{Tuple{Vector{Pt},Float64}}
    wpolys::Vector{Vector{Vector{Pt}}}            # per polygon: [ring, holes...]
end
tp(a) = (Float64(a[1]), Float64(a[2]))
function load_site(path)
    d = JSON3.read(read(path, String))
    ent = [(tp(e.point), String(e.class)) for e in d.entries]
    cr = [(tp(c.point), String(c.kind), c.bearing_deg === nothing ? NaN : Float64(c.bearing_deg)) for c in d.crossings]
    riv = [([tp(p) for p in r.pl], Float64(r.width)) for r in d.water.rivers]
    wp = [vcat([[tp(p) for p in w.ring]], [[tp(p) for p in h] for h in w.holes]) for w in d.water.polygons]
    Site(String(d.name), Int(d.population), ent, cr, riv, wp)
end

# ---------- geometry ----------
function parea(P::Poly)
    s = 0.0; n = length(P)
    for i in 1:n; a = P[i]; b = P[i%n+1]; s += a[1]*b[2] - b[1]*a[2]; end
    s / 2
end
function pcent(P::Poly)
    n = length(P); sx = 0.0; sy = 0.0; A = 0.0
    for i in 1:n
        a = P[i]; b = P[i%n+1]; c = a[1]*b[2] - b[1]*a[2]
        A += c; sx += (a[1]+b[1])*c; sy += (a[2]+b[2])*c
    end
    (sx/(3A), sy/(3A))
end
proj(P::Poly, n::Pt) = (lo = Inf; hi = -Inf; for p in P; v = n[1]*p[1]+n[2]*p[2]; lo = min(lo, v); hi = max(hi, v); end; (lo, hi))
"Split convex P by n.x = c into (lo: n.x<=c, hi: n.x>=c); intersections computed once and shared."
function splitline(P::Poly, n::Pt, c::Float64)
    lo = Pt[]; hi = Pt[]; m = length(P)
    for i in 1:m
        a = P[i]; b = P[i%m+1]
        da = n[1]*a[1]+n[2]*a[2]-c; db = n[1]*b[1]+n[2]*b[2]-c
        da <= 0 && push!(lo, a); da >= 0 && push!(hi, a)
        if (da < 0 && db > 0) || (da > 0 && db < 0)
            t = da/(da-db); q = (a[1]+t*(b[1]-a[1]), a[2]+t*(b[2]-a[2]))
            push!(lo, q); push!(hi, q)
        end
    end
    (lo, hi)
end
inconvex(P::Poly, x, y) = (m = length(P); for i in 1:m; a = P[i]; b = P[i%m+1]; ((b[1]-a[1])*(y-a[2]) - (b[2]-a[2])*(x-a[1])) < 0 && return false; end; true)
function inring(R::Vector{Pt}, x, y)
    c = false; j = length(R)
    for i in 1:length(R)
        a = R[i]; b = R[j]
        if (a[2] > y) != (b[2] > y) && x < (b[1]-a[1])*(y-a[2])/(b[2]-a[2]) + a[1]; c = !c; end
        j = i
    end
    c
end
dirv(th) = (cos(th), sin(th))

# ---------- water mask ----------
cellc(i) = -HALF + (i - 0.5) * RES
function build_mask(s::Site)
    M = falses(NM, NM)    # M[ix,iy]
    ci(x) = clamp(floor(Int, (x + HALF)/RES) + 1, 1, NM)
    for rings in s.wpolys
        xs = [p[1] for r in rings for p in r]; ys = [p[2] for r in rings for p in r]
        for ix in ci(minimum(xs)):ci(maximum(xs)), iy in ci(minimum(ys)):ci(maximum(ys))
            x = cellc(ix); y = cellc(iy); c = false
            for r in rings; inring(r, x, y) && (c = !c); end
            c && (M[ix, iy] = true)
        end
    end
    for (pl, w) in s.rivers
        hw = max(w/2, 3.0)
        for k in 1:length(pl)-1
            a = pl[k]; b = pl[k+1]
            for ix in ci(min(a[1],b[1])-hw):ci(max(a[1],b[1])+hw), iy in ci(min(a[2],b[2])-hw):ci(max(a[2],b[2])+hw)
                x = cellc(ix); y = cellc(iy); dx = b[1]-a[1]; dy = b[2]-a[2]; L2 = dx*dx+dy*dy
                t = L2 == 0 ? 0.0 : clamp(((x-a[1])*dx + (y-a[2])*dy)/L2, 0.0, 1.0)
                (x-a[1]-t*dx)^2 + (y-a[2]-t*dy)^2 <= hw*hw && (M[ix, iy] = true)
            end
        end
    end
    M
end
wetat(M, x, y) = (ix = floor(Int, (x+HALF)/RES)+1; iy = floor(Int, (y+HALF)/RES)+1; (1 <= ix <= NM && 1 <= iy <= NM) && M[ix, iy])
function wetfrac(M, P::Poly)
    xs = [p[1] for p in P]; ys = [p[2] for p in P]
    i0 = max(1, floor(Int, (minimum(xs)+HALF)/RES)+1); i1 = min(NM, floor(Int, (maximum(xs)+HALF)/RES)+1)
    j0 = max(1, floor(Int, (minimum(ys)+HALF)/RES)+1); j1 = min(NM, floor(Int, (maximum(ys)+HALF)/RES)+1)
    n = 0; w = 0
    for ix in i0:i1, iy in j0:j1
        inconvex(P, cellc(ix), cellc(iy)) && (n += 1; M[ix, iy] && (w += 1))
    end
    n == 0 ? (wetat(M, pcent(P)...) ? 1.0 : 0.0) : w / n
end

# ---------- cadastre ----------
struct Unit; poly::Poly; key::UInt64; kind::Symbol; theta::Float64; gf::Int; end   # kind :block or :strip
mutable struct Parcel
    key::UInt64; id::Int; poly::Poly; area::Float64; role::Symbol; owner::Int; kind::Symbol; wet::Float64
end

function carve!(out::Vector{Unit}, P::Poly, key, th, gf, target, seed)
    A = parea(P)
    if A <= target; push!(out, Unit(P, key, :block, th, gf)); return; end
    u = dirv(th); v = (-u[2], u[1])
    lu = proj(P, u); lv = proj(P, v)
    ax = (lu[2]-lu[1]) >= (lv[2]-lv[1]) ? u : v
    j = (rnd(seed, 2, key, 0, 1) - 0.5) * 0.24
    n = (ax[1]*cos(j) - ax[2]*sin(j), ax[1]*sin(j) + ax[2]*cos(j))
    lo, hi = proj(P, n)
    c = lo + (0.38 + 0.24*rnd(seed, 2, key, 0, 2)) * (hi - lo)
    a, b = splitline(P, n, c)
    (length(a) < 3 || length(b) < 3) && (push!(out, Unit(P, key, :block, th, gf)); return)
    carve!(out, a, child(key, 0), th, gf, target, seed); carve!(out, b, child(key, 1), th, gf, target, seed)
end

function slice(P::Poly, n::Pt, w::Float64, key, seed; minw=0.5)
    lo, hi = proj(P, n); res = Poly[]; rest = P; c = lo; k = 0
    while true
        wk = w * (0.8 + 0.4*rnd(seed, 3, key, 0, k)); c += wk; k += 1
        if hi - c < minw*w; push!(res, rest); break; end
        a, b = splitline(rest, n, c); push!(res, a); rest = b
    end
    res
end

function axis_of(s::Site)
    best = -1.0; pr = (1, 1)
    for i in 1:length(s.entries), j in i+1:length(s.entries)
        d = hypot((s.entries[i][1] .- s.entries[j][1])...) * (s.entries[i][2] == "main" ? 1.3 : 1.0) * (s.entries[j][2] == "main" ? 1.3 : 1.0)
        d > best && (best = d; pr = (i, j))
    end
    a = s.entries[pr[1]][1]; b = s.entries[pr[2]][1]
    mid = ((a[1]+b[1])/2, (a[2]+b[2])/2); th = atan(b[2]-a[2], b[1]-a[1])
    (mid, th)
end

const BOX = Poly[[(-HALF,-HALF),(HALF,-HALF),(HALF,HALF),(-HALF,HALF)]][1]

function synth(s::Site, M, seed::Int, bohemian::Bool)
    skey = UInt64(0xcbf29ce484222325)
    for ch in codeunits(s.name); skey = mix64(skey ⊻ UInt64(ch)); end
    units = Unit[]
    regions = Tuple{Poly,UInt64}[]
    if bohemian
        mid, th = axis_of(s); d = dirv(th); nn = (-d[2], d[1]); D = 300.0
        c0 = nn[1]*mid[1] + nn[2]*mid[2]; t0 = d[1]*mid[1] + d[2]*mid[2]
        r1, rest = splitline(BOX, nn, c0 - D); band, r2 = splitline(rest, nn, c0 + D)
        left, right = splitline(band, nn, c0)
        for (hp, sk) in ((left, 0x11), (right, 0x22))
            ps = slice(hp, d, 95.0, skey ⊻ sk, seed; minw=0.4)
            for (i, p) in enumerate(ps); length(p) >= 3 && parea(p) > 50 && push!(units, Unit(p, child(skey ⊻ sk, i), :lan, th, 0)); end
        end
        push!(regions, (r1, child(skey, 91))); push!(regions, (r2, child(skey, 92)))
    else
        n1 = dirv(6.283*rnd(seed, 1, skey, 0, 1)); l1, h1 = proj(BOX, n1)
        a, rest = splitline(BOX, n1, l1 + (0.3 + 0.15*rnd(seed, 1, skey, 0, 2))*(h1-l1))
        n2 = dirv(6.283*rnd(seed, 1, skey, 0, 3)); l2, h2 = proj(rest, n2)
        b, c = splitline(rest, n2, l2 + (0.4 + 0.2*rnd(seed, 1, skey, 0, 4))*(h2-l2))
        regions = [(a, child(skey, 81)), (b, child(skey, 82)), (c, child(skey, 83))]
    end
    for (gi, (P, k)) in enumerate(regions)
        length(P) < 3 && continue
        th = 3.1416*rnd(seed, 1, k, 0, 5); target = 50000 + 70000*rnd(seed, 1, k, 0, 6)
        carve!(units, P, k, th, gi, target, seed)
    end
    # unit measures
    cen = [pcent(u.poly) for u in units]; wet = [wetfrac(M, u.poly) for u in units]
    ecx = sum(e[1][1] for e in s.entries)/length(s.entries); ecy = sum(e[1][2] for e in s.entries)/length(s.entries)
    wsamp = [(x, y) for x in -HALF:RES*5:HALF for y in -HALF:RES*5:HALF if wetat(M, x, y)]
    function wdist(p)
        isempty(wsamp) && return 1e4
        minimum(hypot(p[1]-q[1], p[2]-q[2]) for q in wsamp)
    end
    dry = [i for i in 1:length(units) if wet[i] < 0.15]
    score(i) = hypot(cen[i][1]-ecx, cen[i][2]-ecy) + (wdist(cen[i]) > 200 ? 300 : 0) + 0.3*wdist(cen[i])
    manor = dry[argmin([score(i) for i in dry])]
    order = sort(dry, by=i -> (hypot(cen[i][1]-cen[manor][1], cen[i][2]-cen[manor][2]), i))
    dryA = sum(parea(units[i].poly) for i in dry)
    role = Dict{Int,Symbol}(); acc = 0.0; nl = 0; nc = 0
    for i in order
        a = parea(units[i].poly)
        if acc < 0.10*dryA || nl < 2; role[i] = :lord; acc += a; nl += 1
        elseif acc < 0.14*dryA || nc < 1; role[i] = :church; acc += a; nc += 1
        else role[i] = :peasant; end
    end
    parcels = Parcel[]
    function addp(P, key, r, owner, kind)
        length(P) < 3 && return
        A = parea(P); A < 1.0 && return
        w = wetfrac(M, P)
        if w >= 0.6; r = :water; owner = 0
        elseif w >= 0.15; r = :commons; owner = 0; end
        push!(parcels, Parcel(key, 0, P, A, r, owner, kind, w))
    end
    for (i, u) in enumerate(units)
        r = wet[i] >= 0.6 ? :water : wet[i] >= 0.15 ? :commons : role[i]
        if u.kind == :lan
            r == :peasant ? addp(u.poly, u.key, :peasant, 1 + Int(hkey(seed, 4, u.key, 0) % 97), :lan) : addp(u.poly, u.key, r, 0, :lan)
        elseif r == :lord
            lo, hi = proj(u.poly, dirv(u.theta)); n = dirv(u.theta + 1.5708)
            k2 = 1 + Int(hkey(seed, 5, u.key, 0) % 3)
            ps = k2 == 1 ? [u.poly] : slice(u.poly, n, (proj(u.poly, n)[2]-proj(u.poly, n)[1])/k2, u.key, seed)
            for (j, p) in enumerate(ps); addp(p, child(u.key, 100+j), :lord, 0, :bulk); end
        elseif r == :peasant
            u1 = dirv(u.theta); v1 = (-u1[2], u1[1]); lu = proj(u.poly, u1); lv = proj(u.poly, v1)
            nrm = (lu[2]-lu[1]) >= (lv[2]-lv[1]) ? v1 : u1      # strips run along the long axis
            w = 18 + 18*rnd(seed, 3, u.key, 0, 99)
            for (j, p) in enumerate(slice(u.poly, nrm, w, u.key, seed))
                addp(p, child(u.key, 200+j), :peasant, u.gf*1000 + 1 + Int(hkey(seed, 4, child(u.key, 200+j), 0) % 60), :strip)
            end
        else
            addp(u.poly, u.key, r, 0, :block)
        end
    end
    sort!(parcels, by=p -> p.key)
    for (i, p) in enumerate(parcels); p.id = i; end
    parcels, (ecx, ecy), cen[manor]
end

function coverage_check(parcels)
    cs = 2.0; n = Int(2HALF/cs); cnt = zeros(UInt8, n, n)
    for p in parcels
        xs = [q[1] for q in p.poly]; ys = [q[2] for q in p.poly]
        for ix in max(1, floor(Int, (minimum(xs)+HALF)/cs)):min(n, ceil(Int, (maximum(xs)+HALF)/cs)+1),
            iy in max(1, floor(Int, (minimum(ys)+HALF)/cs)):min(n, ceil(Int, (maximum(ys)+HALF)/cs)+1)
            x = -HALF + (ix-1+0.5)*cs + 0.013; y = -HALF + (iy-1+0.5)*cs + 0.007
            inconvex(p.poly, x, y) && (cnt[ix, iy] = min(0xfe, cnt[ix, iy] + 1))
        end
    end
    gap = count(==(0x00), cnt) * cs*cs; ov = count(>(0x01), cnt) * cs*cs
    asum = sum(p.area for p in parcels)
    (gap, ov, asum - (2HALF)^2)
end

# ---------- graph and routes ----------
struct Graph
    vx::Vector{Pt}; adj::Vector{Vector{Tuple{Int,Float64,Bool}}}  # nbr, cost, is_bridge
    elist::Vector{Tuple{Int,Int}}
end
function build_graph(parcels, M, s::Site)
    vid = Dict{Tuple{Int,Int},Int}(); vx = Pt[]
    key(p) = (round(Int, p[1]*100), round(Int, p[2]*100))
    function gv(p); k = key(p); get!(vid, k) do; push!(vx, p); length(vx); end; end
    for p in parcels, q in p.poly; gv(q); end
    cellsz = 25.0; bucket = Dict{Tuple{Int,Int},Vector{Int}}()
    for (i, q) in enumerate(vx); push!(get!(bucket, (floor(Int, q[1]/cellsz), floor(Int, q[2]/cellsz)), Int[]), i); end
    E = Set{Tuple{Int,Int}}()
    for p in parcels
        m = length(p.poly)
        for i in 1:m
            a = p.poly[i]; b = p.poly[i%m+1]; ia = gv(a); ib = gv(b); ia == ib && continue
            L = hypot(b[1]-a[1], b[2]-a[2]); mids = Tuple{Float64,Int}[]
            for cx in floor(Int, (min(a[1],b[1])-0.05)/cellsz):floor(Int, (max(a[1],b[1])+0.05)/cellsz),
                cy in floor(Int, (min(a[2],b[2])-0.05)/cellsz):floor(Int, (max(a[2],b[2])+0.05)/cellsz)
                for j in get(bucket, (cx, cy), Int[])
                    (j == ia || j == ib) && continue
                    q = vx[j]; t = ((q[1]-a[1])*(b[1]-a[1]) + (q[2]-a[2])*(b[2]-a[2])) / (L*L)
                    (t <= 1e-9 || t >= 1-1e-9) && continue
                    abs((b[1]-a[1])*(q[2]-a[2]) - (b[2]-a[2])*(q[1]-a[1])) / L < 0.03 && push!(mids, (t, j))
                end
            end
            sort!(mids); chain = [ia; [m[2] for m in mids]; ib]
            for k in 1:length(chain)-1; u, v = chain[k], chain[k+1]; u != v && push!(E, u < v ? (u, v) : (v, u)); end
        end
    end
    elist = sort!(collect(E))
    cr = [c[1] for c in s.crossings]
    adj = [Tuple{Int,Float64,Bool}[] for _ in vx]
    keep = Tuple{Int,Int}[]
    for (u, v) in elist
        a = vx[u]; b = vx[v]; L = hypot(b[1]-a[1], b[2]-a[2]); wet = false
        for k in 0:max(1, ceil(Int, L/3)); t = k/max(1, ceil(Int, L/3)); wetat(M, a[1]+t*(b[1]-a[1]), a[2]+t*(b[2]-a[2])) && (wet = true; break); end
        if wet
            mx = (a[1]+b[1])/2; my = (a[2]+b[2])/2
            any(hypot(mx-c[1], my-c[2]) < 25 for c in cr) || continue
        end
        push!(adj[u], (v, L*1.0, wet)); push!(adj[v], (u, L*1.0, wet)); push!(keep, (u, v))
    end
    Graph(vx, adj, keep)
end

# minimal binary heap Dijkstra
function dijkstra(g::Graph, src::Int)
    n = length(g.vx); dist = fill(Inf, n); prev = zeros(Int, n); dist[src] = 0.0
    H = Tuple{Float64,Int}[(0.0, src)]
    while !isempty(H)
        # pop min
        top = H[1]; last = pop!(H)
        if !isempty(H)
            H[1] = last; i = 1; m = length(H)
            while true
                l = 2i; r = l+1; sm = i
                l <= m && H[l] < H[sm] && (sm = l); r <= m && H[r] < H[sm] && (sm = r)
                sm == i && break; H[i], H[sm] = H[sm], H[i]; i = sm
            end
        end
        d, u = top; d > dist[u] && continue
        for (v, c, _) in g.adj[u]
            nd = d + c
            if nd < dist[v] || (nd == dist[v] && u < prev[v])
                if nd < dist[v]
                    dist[v] = nd; prev[v] = u; push!(H, (nd, v)); i = length(H)
                    while i > 1 && H[i] < H[i÷2]; H[i], H[i÷2] = H[i÷2], H[i]; i ÷= 2; end
                else prev[v] = u; end
            end
        end
    end
    dist, prev
end

function nearest_v(g::Graph, p::Pt; need_edge=true)
    best = 0; bd = Inf
    for (i, q) in enumerate(g.vx)
        (need_edge && isempty(g.adj[i])) && continue
        d = (q[1]-p[1])^2 + (q[2]-p[2])^2; d < bd && (bd = d; best = i)
    end
    best
end

function routes(g::Graph, s::Site)
    # virtual bridge edges for crossings with a bearing
    terms = Int[]; kinds = Symbol[]
    for (p, kind, br) in s.crossings
        if !isnan(br)
            th = (90 - br) * pi/180; d = dirv(th); h = 40.0
            u = nearest_v(g, (p[1]+d[1]*h, p[2]+d[2]*h)); v = nearest_v(g, (p[1]-d[1]*h, p[2]-d[2]*h))
            if u != v && hypot((g.vx[u].-g.vx[v])...) < 140 && all(x -> x[1] != v, g.adj[u])
                L = hypot((g.vx[u].-g.vx[v])...); push!(g.adj[u], (v, L, true)); push!(g.adj[v], (u, L, true))
            end
            push!(terms, u, v); push!(kinds, :cross, :cross)
        else
            push!(terms, nearest_v(g, p)); push!(kinds, :cross)
        end
    end
    ent = Int[nearest_v(g, e[1]) for e in s.entries]
    terms = vcat(ent, terms); kinds = vcat(fill(:entry, length(ent)), kinds)
    nt = length(terms); D = Vector{Vector{Float64}}(undef, nt); PV = Vector{Vector{Int}}(undef, nt)
    for i in 1:nt; D[i], PV[i] = dijkstra(g, terms[i]); end
    comp0 = [D[1][terms[j]] < Inf for j in 1:nt]
    inT = falses(nt); inT[1] = true; used = Set{Tuple{Int,Int}}(); load = Dict{Int,Int}()
    mstedges = Tuple{Int,Int}[]
    best = fill(Inf, nt); from = zeros(Int, nt)
    for j in 1:nt; best[j] = D[1][terms[j]]; from[j] = 1; end
    for _ in 1:nt-1
        cand = [j for j in 1:nt if !inT[j] && best[j] < Inf]; isempty(cand) && break
        j = cand[argmin([best[c] for c in cand])]; inT[j] = true; push!(mstedges, (from[j], j))
        for k in 1:nt; !inT[k] && D[j][terms[k]] < best[k] && (best[k] = D[j][terms[k]]; from[k] = j); end
    end
    # ring links: consecutive entries (by angle, as given) when path stays under 1.6x the straight chord
    ne = length(ent)
    for i in 1:ne
        j = i % ne + 1; ent[i] == ent[j] && continue
        ch = hypot((g.vx[ent[i]] .- g.vx[ent[j]])...)
        D[i][terms[j]] < 1.35*ch && push!(mstedges, (i, j))
    end
    for (i, j) in mstedges
        v = terms[j]
        while v != terms[i] && v != 0
            u = PV[i][v]; u == 0 && break
            push!(used, u < v ? (u, v) : (v, u)); load[v] = get(load, v, 0) + 1; load[u] = get(load, u, 0) + 1; v = u
        end
    end
    ue = sort!(collect(used)); deg = Dict{Int,Int}()
    for (u, v) in ue; deg[u] = get(deg, u, 0) + 1; deg[v] = get(deg, v, 0) + 1; end
    len = sum(hypot((g.vx[u].-g.vx[v])...) for (u, v) in ue; init=0.0)
    cands = sort([(v, d) for (v, d) in deg if d >= 3], by=x -> (-(x[2] + load[x[1]]/10), x[1]))
    chosen = Int[]
    for (v, d) in cands
        all(hypot((g.vx[v].-g.vx[c])...) > 80 for c in chosen) && push!(chosen, v)
        length(chosen) >= 6 && break
    end
    (ue, len, chosen, ent, count(c -> c, comp0))
end
