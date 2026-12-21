# S0b: route tracks first. Grid least-cost tree over entries and crossings, smoothed, simplified, then
# the planar graph (routes + box) is cut into faces; the cadastre is laid out inside those faces.
gcen(i) = -HALF + (i - 0.5) * GC
cid(ix, iy) = (ix - 1) * GN + iy
cix(c) = (c - 1) ÷ GN + 1
ciy(c) = (c - 1) % GN + 1
cpos(c) = (gcen(cix(c)), gcen(ciy(c)))
ptcell(p) = cid(clamp(floor(Int, (p[1] + HALF) / GC) + 1, 1, GN), clamp(floor(Int, (p[2] + HALF) / GC) + 1, 1, GN))

function heap_push!(H, x)
    push!(H, x); i = length(H)
    while i > 1 && H[i] < H[i÷2]; H[i], H[i÷2] = H[i÷2], H[i]; i ÷= 2; end
end
function heap_pop!(H)
    top = H[1]; last = pop!(H)
    if !isempty(H)
        H[1] = last; i = 1; m = length(H)
        while true
            l = 2i; r = l + 1; sm = i
            l <= m && H[l] < H[sm] && (sm = l); r <= m && H[r] < H[sm] && (sm = r)
            sm == i && break; H[i], H[sm] = H[sm], H[i]; i = sm
        end
    end
    top
end

function grid_fields(M)
    blocked = falses(GN * GN); near = falses(GN * GN)
    for ix in 1:GN, iy in 1:GN
        c = gcen(ix); d = gcen(iy)
        blocked[cid(ix, iy)] = wetat(M, c - 2, d - 2) | wetat(M, c + 2, d - 2) | wetat(M, c - 2, d + 2) | wetat(M, c + 2, d + 2)
    end
    for ix in 1:GN, iy in 1:GN
        blocked[cid(ix, iy)] && continue
        for dx in -1:1, dy in -1:1
            jx = ix + dx; jy = iy + dy
            (1 <= jx <= GN && 1 <= jy <= GN) && blocked[cid(jx, jy)] && (near[cid(ix, iy)] = true)
        end
    end
    blocked, near
end

const NB8 = [(dx, dy) for dx in -1:1 for dy in -1:1 if (dx, dy) != (0, 0)]
function gdijkstra(sources, blocked, near, cm=nothing)
    dist = fill(Inf, GN * GN); prev = zeros(Int, GN * GN); H = Tuple{Float64,Int}[]
    for c in sources; dist[c] = 0.0; heap_push!(H, (0.0, c)); end
    while !isempty(H)
        d, u = heap_pop!(H); d > dist[u] && continue
        ix = cix(u); iy = ciy(u)
        for (dx, dy) in NB8
            jx = ix + dx; jy = iy + dy
            (1 <= jx <= GN && 1 <= jy <= GN) || continue
            v = cid(jx, jy); blocked[v] && continue
            nd = d + (dx == 0 || dy == 0 ? GC : 1.4142 * GC) * (near[v] ? 1.6 : 1.0) * (cm === nothing ? 1.0 : cm[v])
            if nd < dist[v]; dist[v] = nd; prev[v] = u; heap_push!(H, (nd, v)); end
        end
    end
    dist, prev
end

function nearest_free(p, blocked)
    c0 = ptcell(p); ix0 = cix(c0); iy0 = ciy(c0)
    for r in 0:12, dx in -r:r, dy in -r:r
        max(abs(dx), abs(dy)) == r || continue
        jx = ix0 + dx; jy = iy0 + dy
        (1 <= jx <= GN && 1 <= jy <= GN) && !blocked[cid(jx, jy)] && return cid(jx, jy)
    end
    0
end

function wetrun(M, p, d)
    t1 = 0.0; while t1 < 400 && wetat(M, p[1] + d[1]*t1, p[2] + d[2]*t1); t1 += 2; end
    t2 = 0.0; while t2 < 400 && wetat(M, p[1] - d[1]*t2, p[2] - d[2]*t2); t2 += 2; end
    (t1, t2)
end

function proj_box(p, d)    # first hit of ray p + t d (t>0) with the box
    best = Inf
    for (o, dd) in ((p[1], d[1]), (p[2], d[2]))
        if abs(dd) > 1e-9; for b in (-HALF, HALF); t = (b - o) / dd; t > 0 && (best = min(best, t)); end; end
    end
    (clamp(p[1] + best*d[1], -HALF, HALF), clamp(p[2] + best*d[2], -HALF, HALF))
end
function nearest_box_pt(p)
    ds = [(HALF - p[1], (HALF, p[2])), (p[1] + HALF, (-HALF, p[2])), (HALF - p[2], (p[1], HALF)), (p[2] + HALF, (p[1], -HALF))]
    ds[argmin([x[1] for x in ds])][2]
end

mutable struct Net
    polys::Vector{Vector{Pt}}; isbridge::Vector{Bool}      # route polylines (smoothed, simplified)
    faces::Vector{Tuple{Poly,UInt64}}
    entry_ok::Vector{Bool}; cross_ok::Vector{Bool}
    nodes::Vector{Pt}; edges::Vector{Tuple{Int,Int}}     # route-only graph (no box boundary)
    cross_n::Int; xing::Int
end

function dp_simplify(P::Vector{Pt}, tol)
    n = length(P); n <= 2 && return P
    keep = falses(n); keep[1] = keep[n] = true
    stack = [(1, n)]
    while !isempty(stack)
        i, j = pop!(stack); j <= i + 1 && continue
        a = P[i]; b = P[j]; L = hypot(b[1]-a[1], b[2]-a[2]); bd = -1.0; bk = 0
        for k in i+1:j-1
            d = L < 1e-9 ? hypot(P[k][1]-a[1], P[k][2]-a[2]) : abs((b[1]-a[1])*(P[k][2]-a[2]) - (b[2]-a[2])*(P[k][1]-a[1])) / L
            d > bd && (bd = d; bk = k)
        end
        bd > tol && (keep[bk] = true; push!(stack, (i, bk), (bk, j)))
    end
    P[keep]
end

function build_net(s::Site, M, seed)
    blocked, near = grid_fields(M)
    NG = GN * GN
    extra = Pt[]                       # extra node positions, id = NG + k
    nodepos(i) = i <= NG ? cpos(i) : extra[i - NG]
    addx!(p) = (push!(extra, p); NG + length(extra))
    tedges = Dict{Tuple{Int,Int},Bool}()     # edge -> is bridge
    ek(u, v) = u < v ? (u, v) : (v, u)
    treec = Set{Int}()
    function addpath!(prev, t)
        v = t; push!(treec, v)
        while prev[v] != 0; u = prev[v]; tedges[ek(u, v)] = false; push!(treec, u); v = u; end
    end
    # entries
    ne = length(s.entries); ecell = [nearest_free(e[1], blocked) for e in s.entries]
    # crossings: merge within 20 m, direction, landings
    reps = Int[]
    for (i, c) in enumerate(s.crossings)
        any(hypot(c[1][1]-s.crossings[j][1][1], c[1][2]-s.crossings[j][1][2]) < 20 for j in reps) || push!(reps, i)
    end
    bridges = Tuple{Int,Int}[]
    for i in reps
        p, kind, br = s.crossings[i]
        if !isnan(br); d = dirv((90 - br) * pi / 180)
        else
            bl = Inf; d = (1.0, 0.0)
            for a in 0:15:165
                dd = dirv(a * pi / 180); t1, t2 = wetrun(M, p, dd)
                t1 + t2 < bl && (bl = t1 + t2; d = dd)
            end
        end
        t1, t2 = wetrun(M, p, d)
        A = nearest_free((p[1] + d[1]*(t1 + 14), p[2] + d[2]*(t1 + 14)), blocked)
        B = nearest_free((p[1] - d[1]*(t2 + 14), p[2] - d[2]*(t2 + 14)), blocked)
        (A == 0 || B == 0 || A == B) && continue
        push!(bridges, (A, B))
    end
    # Prim-like attachment
    start = ecell[1]; push!(treec, start)
    ent_done = falses(ne); ent_done[1] = true
    br_done = falses(length(bridges))
    while true
        dist, prev = gdijkstra(sort!(collect(treec)), blocked, near)
        best = Inf; kind = 0; idx = 0
        for i in 1:ne; (!ent_done[i] && dist[ecell[i]] < best) && (best = dist[ecell[i]]; kind = 1; idx = i); end
        for (i, (A, B)) in enumerate(bridges)
            br_done[i] && continue
            m = min(dist[A], dist[B]); m < best && (best = m; kind = 2; idx = i)
        end
        best == Inf && break
        if kind == 1
            addpath!(prev, ecell[idx]); ent_done[idx] = true
        else
            A, B = bridges[idx]; br_done[idx] = true
            if dist[A] <= dist[B]; near_end, far_end = A, B; else near_end, far_end = B, A; end
            addpath!(prev, near_end)
            # the far end joins by land if reachable at moderate cost (loop), else the bridge carries the tree over
            tedges[ek(A, B)] = true; push!(treec, A, B)
            dist[far_end] < 700 && addpath!(prev, far_end)
        end
    end
    # entries not reached stay unconnected (flagged)
    # leaf bookkeeping
    deg = Dict{Int,Int}()
    for (u, v) in keys(tedges); deg[u] = get(deg, u, 0) + 1; deg[v] = get(deg, v, 0) + 1; end
    entnode = zeros(Int, ne); fixed = Set{Int}()
    for i in 1:ne
        ecell[i] == 0 && continue
        haskey(deg, ecell[i]) || (ent_done[i] || continue)
        e = cpos(ecell[i]); x = ecell[i]; entnode[i] = x; push!(fixed, x)
        r = hypot(e[1], e[2]); d = r < 1 ? (1.0, 0.0) : (e[1]/r, e[2]/r)
        q = proj_box(e, d)
        if hypot(q[1]-e[1], q[2]-e[2]) > 0.5; y = addx!(q); tedges[ek(x, y)] = false; end
    end
    for (A, B) in bridges; (haskey(tedges, ek(A, B))) && push!(fixed, A, B); end
    # dangling leaves (not entry chains) run to the box
    deg = Dict{Int,Int}()
    for (u, v) in keys(tedges); deg[u] = get(deg, u, 0) + 1; deg[v] = get(deg, v, 0) + 1; end
    for v in sort!([k for (k, d) in deg if d == 1 && k <= NG])
        dd, prv = gdijkstra([v], blocked, near)
        bestc = 0; bc = Inf
        for ix in (1, GN), iy in 1:GN, c in (cid(ix, iy), cid(iy, ix))
            dd[c] < bc && (bc = dd[c]; bestc = c)
        end
        bestc == 0 && continue
        addpath!(prv, bestc)
        q = nearest_box_pt(cpos(bestc)); y = addx!(q); tedges[ek(bestc, y)] = false
    end
    # chains
    adj = Dict{Int,Vector{Int}}()
    for ((u, v), _) in tedges; push!(get!(adj, u, Int[]), v); push!(get!(adj, v, Int[]), u); end
    for v in keys(adj); sort!(adj[v]); end
    isbr(u, v) = tedges[ek(u, v)]
    isbreak(v) = length(adj[v]) != 2 || v in fixed
    polys = Vector{Pt}[]; pbr = Bool[]; seen = Set{Tuple{Int,Int}}()
    for v in sort!(collect(keys(adj)))
        isbreak(v) || continue
        for w in adj[v]
            ek(v, w) in seen && continue
            chain = [v, w]; push!(seen, ek(v, w)); cur = w; prevn = v
            br = isbr(v, w)
            while !isbreak(cur) && !(br != isbr(cur, adj[cur][1] == prevn ? adj[cur][2] : adj[cur][1]))
                nx = adj[cur][1] == prevn ? adj[cur][2] : adj[cur][1]
                push!(seen, ek(cur, nx)); push!(chain, nx); prevn = cur; cur = nx
            end
            pts = Pt[nodepos(c) for c in chain]
            push!(polys, pts); push!(pbr, br)
        end
    end
    finish_net(s, M, polys, pbr, [entnode[i] == 0 ? nothing : nodepos(entnode[i]) for i in 1:ne])
end

"S6a2: shared tail of net construction (smoothing, planar graph, faces) for any chain set; entpos[i] = entry i's route end or nothing"
function finish_net(s::Site, M, polys, pbr, entpos)
    ne = length(s.entries)
    ek(u, v) = u < v ? (u, v) : (v, u)
    segx(p, q, r, s2) = (o(a, b, c) = sign((b[1]-a[1])*(c[2]-a[2]) - (b[2]-a[2])*(c[1]-a[1])); o(p, q, r) * o(p, q, s2) < 0 && o(r, s2, p) * o(r, s2, q) < 0)
    function crosses_other(P, idx)
        for (j, Q) in enumerate(polys)
            j == idx && continue
            for i in 1:length(P)-1, k in 1:length(Q)-1
                segx(P[i], P[i+1], Q[k], Q[k+1]) && return true
            end
        end
        false
    end
    for idx in 1:length(polys)
        pbr[idx] && continue
        pts = polys[idx]
        for _ in 1:20
            q = copy(pts)
            for i in 2:length(pts)-1
                c = ((pts[i-1][1] + 2pts[i][1] + pts[i+1][1])/4, (pts[i-1][2] + 2pts[i][2] + pts[i+1][2])/4)
                wetat(M, c[1], c[2]) || (q[i] = c)
            end
            pts = q
        end
        pts = dp_simplify(pts, 5.0)
        crosses_other(pts, idx) || (polys[idx] = pts)
    end
    # planar graph with box ring
    vid = Dict{Tuple{Int,Int},Int}(); vx = Pt[]
    function gv(p)
        k = (round(Int, p[1]*100), round(Int, p[2]*100))
        get!(vid, k) do; push!(vx, (k[1]/100, k[2]/100)); length(vx); end
    end
    redges = Set{Tuple{Int,Int}}()
    for P in polys, i in 1:length(P)-1
        a = gv(P[i]); b = gv(P[i+1]); a != b && push!(redges, ek(a, b))
    end
    # crossing count (planarity)
    redl = sort!(collect(redges)); xing = 0
    for i in 1:length(redl), j in i+1:length(redl)
        a, b = redl[i]; c, d = redl[j]
        (a == c || a == d || b == c || b == d) && continue
        pa = vx[a]; pb = vx[b]; pc = vx[c]; pd = vx[d]
        o(p, q, r) = sign((q[1]-p[1])*(r[2]-p[2]) - (q[2]-p[2])*(r[1]-p[1]))
        o(pa, pb, pc) * o(pa, pb, pd) < 0 && o(pc, pd, pa) * o(pc, pd, pb) < 0 && (xing += 1)
    end
    # connectivity over route edges only
    par = collect(1:length(vx)); fnd(x) = (while par[x] != x; par[x] = par[par[x]]; x = par[x]; end; x)
    for (a, b) in redl; par[fnd(a)] = fnd(b); end
    entv = [entpos[i] === nothing ? 0 : gv(entpos[i]) for i in 1:ne]
    ecomp = [e == 0 ? 0 : fnd(e) for e in entv]
    main = ne > 0 ? ecomp[1] : 0
    entry_ok = [ecomp[i] != 0 && ecomp[i] == main for i in 1:ne]
    brpts = [(P, fnd(gv(P[1]))) for (P, b) in zip(polys, pbr) if b]
    cross_ok = Bool[]
    for (p, _, _) in s.crossings
        ok = false
        for (P, cm) in brpts
            cm == main || continue
            a = P[1]; b = P[end]; dx = b[1]-a[1]; dy = b[2]-a[2]; L2 = dx*dx + dy*dy
            t = L2 == 0 ? 0.0 : clamp(((p[1]-a[1])*dx + (p[2]-a[2])*dy)/L2, 0.0, 1.0)
            hypot(p[1]-a[1]-t*dx, p[2]-a[2]-t*dy) <= 25 && (ok = true; break)
        end
        push!(cross_ok, ok)
    end
    # box ring
    bnd = Tuple{Float64,Int}[]
    per(p) = abs(p[2] + HALF) < 1e-6 ? p[1] + HALF : abs(p[1] - HALF) < 1e-6 ? 2HALF + (p[2] + HALF) : abs(p[2] - HALF) < 1e-6 ? 4HALF + (HALF - p[1]) : 6HALF + (HALF - p[2])
    for (i, p) in enumerate(vx); (abs(abs(p[1]) - HALF) < 1e-6 || abs(abs(p[2]) - HALF) < 1e-6) && push!(bnd, (per(p), i)); end
    for c in ((-HALF, -HALF), (HALF, -HALF), (HALF, HALF), (-HALF, HALF)); push!(bnd, (per(c), gv(c))); end
    sort!(bnd); ring = unique([b[2] for b in bnd])
    allE = copy(redges)
    for i in 1:length(ring); a = ring[i]; b = ring[i % length(ring) + 1]; a != b && push!(allE, ek(a, b)); end
    # faces
    nbr = [Int[] for _ in vx]
    for (a, b) in allE; push!(nbr[a], b); push!(nbr[b], a); end
    for v in 1:length(vx); sort!(nbr[v], by=w -> atan(vx[w][2]-vx[v][2], vx[w][1]-vx[v][1])); end
    used = Set{Tuple{Int,Int}}(); faces = Tuple{Poly,UInt64}[]
    dh(a, b) = mix64(UInt64(reinterpret(UInt64, Int64(round(Int, vx[a][1]*100)))) * 0x9e3779b97f4a7c15 ⊻ mix64(UInt64(reinterpret(UInt64, Int64(round(Int, vx[a][2]*100)))) ⊻ mix64(UInt64(reinterpret(UInt64, Int64(round(Int, vx[b][1]*100)))) ⊻ mix64(UInt64(reinterpret(UInt64, Int64(round(Int, vx[b][2]*100)))) + 77))))
    for u in 1:length(vx), v in nbr[u]
        (u, v) in used && continue
        loop = Int[]; a = u; b = v; ok = true
        while !((a, b) in used)
            push!(used, (a, b)); push!(loop, a)
            ns = nbr[b]; k = findfirst(==(a), ns); k === nothing && (ok = false; break)
            c = ns[k == 1 ? length(ns) : k - 1]; a, b = b, c
        end
        ok && length(loop) >= 3 || continue
        P = Pt[vx[i] for i in loop]
        parea(P) > 1.0 || continue
        fk = minimum(dh(loop[i], loop[i % length(loop) + 1]) for i in 1:length(loop))
        push!(faces, (P, fk))
    end
    sort!(faces, by=f -> f[2])
    nodes = vx; edges = redl
    Net(polys, pbr, faces, entry_ok, cross_ok, nodes, edges, length(s.crossings), xing)
end

"Tangent angle (mod pi) of the nearest non-bridge route segment to p."
function route_tangent(net::Net, p)
    best = Inf; th = 0.0
    for (P, br) in zip(net.polys, net.isbridge)
        br && continue
        for i in 1:length(P)-1
            a = P[i]; b = P[i+1]; dx = b[1]-a[1]; dy = b[2]-a[2]; L2 = dx*dx + dy*dy; L2 == 0 && continue
            t = clamp(((p[1]-a[1])*dx + (p[2]-a[2])*dy)/L2, 0.0, 1.0)
            d = hypot(p[1]-a[1]-t*dx, p[2]-a[2]-t*dy)
            d < best && (best = d; th = atan(dy, dx))
        end
    end
    mod(th, pi)
end

"max summed |turn| (deg) within any 100 m of arc length on non-bridge chains"
function max_turn100(net::Net)
    mx = 0.0
    for (P, br) in zip(net.polys, net.isbridge)
        br && continue
        n = length(P); n < 3 && continue
        s = zeros(n); for i in 2:n; s[i] = s[i-1] + hypot(P[i][1]-P[i-1][1], P[i][2]-P[i-1][2]); end
        tn = zeros(n)
        for i in 2:n-1
            a1 = atan(P[i][2]-P[i-1][2], P[i][1]-P[i-1][1]); a2 = atan(P[i+1][2]-P[i][2], P[i+1][1]-P[i][1])
            tn[i] = abs(mod(a2 - a1 + pi, 2pi) - pi) * 180/pi
        end
        for i in 2:n-1; mx = max(mx, sum(tn[j] for j in i:n-1 if s[j] - s[i] <= 100)); end
    end
    mx
end

function route_len(net::Net)
    sum(hypot(net.nodes[b][1]-net.nodes[a][1], net.nodes[b][2]-net.nodes[a][2]) for (a, b) in net.edges; init=0.0)
end

"junctions of degree>=3 inside the box, ranked by degree then closeness to the entry centroid, 80 m apart, max 6"
function market_cands(net::Net, s::Site)
    deg = Dict{Int,Int}()
    for (a, b) in net.edges; deg[a] = get(deg, a, 0) + 1; deg[b] = get(deg, b, 0) + 1; end
    ecx = sum(e[1][1] for e in s.entries)/length(s.entries); ecy = sum(e[1][2] for e in s.entries)/length(s.entries)
    cs = sort([(v, d) for (v, d) in deg if d >= 3 && abs(net.nodes[v][1]) < HALF - 1 && abs(net.nodes[v][2]) < HALF - 1], by=x -> (-x[2], hypot(net.nodes[x[1]][1]-ecx, net.nodes[x[1]][2]-ecy), x[1]))
    ch = Int[]
    for (v, _) in cs
        all(hypot(net.nodes[v][1]-net.nodes[c][1], net.nodes[v][2]-net.nodes[c][2]) > 80 for c in ch) && push!(ch, v)
        length(ch) >= 6 && break
    end
    ch
end

"S6a2: Net from a thinned one-cell route raster R[ix,iy] (GN x GN, same grid as the traffic layer). entcells = entry cells (ix,iy). Spurs < 3 cells are pruned; wet edges are bridges."
const SPURLOG = Any[]   # S11d2 diagnostics: (entry, outward bearing, raw chain)
function net_from_cells(s::Site, M, R0::AbstractMatrix{Bool}, entcells)
    R = copy(R0); N = GN
    snap(c) = (for r in 0:3, dx in -r:r, dy in -r:r
        max(abs(dx), abs(dy)) == r || continue
        i = c[1]+dx; j = c[2]+dy; (1 <= i <= N && 1 <= j <= N && R[i, j]) && return (i, j)
    end; nothing)
    ents = [snap(c) for c in entcells]; keep = Set(e for e in ents if e !== nothing)
    nb(c) = [(c[1]+dx, c[2]+dy) for (dx, dy) in NB8 if 1 <= c[1]+dx <= N && 1 <= c[2]+dy <= N && R[c[1]+dx, c[2]+dy] &&
             !(dx != 0 && dy != 0 && (R[c[1]+dx, c[2]] || R[c[1], c[2]+dy]))]
    for _ in 1:3
        for i in 1:N, j in 1:N
            (R[i, j] && !((i, j) in keep) && length(nb((i, j))) <= 1) && (R[i, j] = false)
        end
    end
    adj = Dict{Tuple{Int,Int},Vector{Tuple{Int,Int}}}()
    for i in 1:N, j in 1:N; R[i, j] && (adj[(i, j)] = sort(nb((i, j)))); end
    wetc(c) = wetat(M, gcen(c[1]), gcen(c[2]))
    isbr(u, v) = wetc(u) | wetc(v)
    isbreak(v) = length(adj[v]) != 2 || v in keep || isbr(v, adj[v][1]) != isbr(v, adj[v][2])
    seen = Set{Tuple{Tuple{Int,Int},Tuple{Int,Int}}}(); ek2(a, b) = a < b ? (a, b) : (b, a)
    polys = Vector{Pt}[]; pbr = Bool[]; pos(c) = (gcen(c[1]), gcen(c[2]))
    for v in sort(collect(keys(adj)))
        isbreak(v) || continue
        for w in adj[v]
            ek2(v, w) in seen && continue
            chain = [v, w]; push!(seen, ek2(v, w)); cur = w; prevn = v; br = isbr(v, w)
            while !isbreak(cur)
                nx = adj[cur][1] == prevn ? adj[cur][2] : adj[cur][1]
                isbr(cur, nx) == br || break
                push!(seen, ek2(cur, nx)); push!(chain, nx); prevn = cur; cur = nx
            end
            push!(polys, Pt[pos(c) for c in chain]); push!(pbr, br)
        end
    end
    entpos = Union{Nothing,Pt}[]; blk = nothing; nr = nothing; cm = nothing; sjson = nothing
    for (ei, e) in enumerate(ents)
        if e === nothing; push!(entpos, nothing); continue; end
        p = pos(e); push!(entpos, p)
        # S11d2: an entry inside the box leaves along its own bearing: target = box-edge point hit by the outward ray
        # (site bearing_deg is the inbound travel direction, compass; outward = +180), path = least cost on slope (traffic.jl cost) + water.
        if p[1] > -HALF + GC && p[1] < HALF - GC && p[2] > -HALF + GC && p[2] < HALF - GC
            if blk === nothing
                blk, nr = grid_fields(M); dem = load_dem(s.name); cm = ones(GN * GN)
                dem === nothing || for ix in 1:GN, iy in 1:GN; cm[cid(ix, iy)] = 1 + min(20.0, (slope(dem, gcen(ix), gcen(iy)) / 0.10)^2); end
                sjson = JSON3.read(read(joinpath(SITEDIR, s.name * ".json"), String))
            end
            brg = Float64(sjson.entries[ei].bearing_deg) + 180; d0 = (sin(brg*pi/180), cos(brg*pi/180))
            tgt = proj_box(p, d0)
            cm2 = copy(cm)   # corridor: lateral distance from the bearing ray adds cost, so the path keeps heading for its destination
            for ix in 1:GN, iy in 1:GN
                lat = abs((gcen(ix)-p[1]) * d0[2] - (gcen(iy)-p[2]) * d0[1]); cm2[cid(ix, iy)] *= 1 + (lat / 40)^2
            end
            dist, prev = gdijkstra([cid(e[1], e[2])], blk, nr, cm2)
            best = 0; bd = Inf
            for k in 1:GN, c in (cid(k, 1), cid(k, GN), cid(1, k), cid(GN, k))
                dist[c] < Inf || continue
                q = cpos(c); h = hypot(q[1]-tgt[1], q[2]-tgt[2])
                h < bd && (bd = h; best = c)
            end
            if best != 0
                chain = Int[]; c = best
                while c != 0; push!(chain, c); c = prev[c]; end
                reverse!(chain)
                pl = Pt[cpos(c) for c in chain]; push!(SPURLOG, (p, brg, copy(pl)))
                length(pl) > 1 && (push!(pl, proj_box(pl[end], abs(pl[end][1]) > abs(pl[end][2]) ? (sign(pl[end][1]), 0.0) : (0.0, sign(pl[end][2])))); push!(polys, pl); push!(pbr, false))
            end
        end
    end
    finish_net(s, M, polys, pbr, entpos)
end
