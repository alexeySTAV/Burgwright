# Pre-urban cadastre (methods A+C, B for Czech sites), water mask, parcel graph, routes.
const Pt = NTuple{2,Float64}
const Poly = Vector{Pt}
# S10a (amendment 54): the box half-size is per site (site JSON `half_m`, default 800). load_site -> set_half! sets the per-process globals below
# (one site at a time per process; workers are processes). Grid cell sizes stay fixed (RES 4 m, route grid 8 m), so the grids grow with the box.
HALF::Float64 = 800.0
const RES = 4.0              # water mask resolution (m)
NM::Int = Int(2HALF / RES)
GN::Int = 200; GC::Float64 = 2HALF / GN   # S10a: route grid (8 m cells), set by set_half!
BOX::Poly = Poly[[(-HALF,-HALF),(HALF,-HALF),(HALF,HALF),(-HALF,HALF)]][1]

struct Site
    name::String; pop::Int
    entries::Vector{Tuple{Pt,String}}
    crossings::Vector{Tuple{Pt,String,Float64}}   # point, kind, bearing (NaN if none)
    rivers::Vector{Tuple{Vector{Pt},Float64}}
    wpolys::Vector{Vector{Vector{Pt}}}            # per polygon: [ring, holes...]
    bc::Pt                                        # S9b2: box centre in the origin frame; the sim frame is origin-frame minus bc
end
tp(a) = (Float64(a[1]), Float64(a[2]))
const HALF_HOOKS = Function[]     # other modules (Traffic, Actors, Trade) register their grid-size setters here
function set_half!(h)
    global HALF = Float64(h); global NM = Int(2HALF / RES); global BOX = Poly[[(-HALF,-HALF),(HALF,-HALF),(HALF,HALF),(-HALF,HALF)]][1]
    global GN = round(Int, 2HALF / 8.0); global GC = 2HALF / GN
    for f in HALF_HOOKS; f(HALF); end
    HALF
end
site_half(d) = haskey(d, :half_m) ? Float64(d.half_m) : 800.0
const ASSETS = Dict{String,Vector{NamedTuple}}()   # S11c (amendment 60): dated fixed assets, sim frame; read only when [assets] on
function load_site(path)
    d = JSON3.read(read(path, String)); set_half!(site_half(d))
    bc = (Float64(d.box_center[1]), Float64(d.box_center[2])); tp(a) = (Float64(a[1]) - bc[1], Float64(a[2]) - bc[2])   # S9b2: sim frame = box-centred
    ent = [(tp(e.point), String(e.class)) for e in d.entries]
    cr = [(tp(c.point), String(c.kind), c.bearing_deg === nothing ? NaN : Float64(c.bearing_deg)) for c in d.crossings]
    riv = [([tp(p) for p in r.pl], Float64(r.width)) for r in d.water.rivers]
    wp = [vcat([[tp(p) for p in w.ring]], [[tp(p) for p in h] for h in w.holes]) for w in d.water.polygons]
    ASSETS[String(d.name)] = haskey(d, :fixed_assets) ? [(kind = String(a.kind), label = String(a.label), year = Int(a.year), point = tp(a.point), radius = Float64(a.radius_m)) for a in d.fixed_assets] : NamedTuple[]
    Site(String(d.name), Int(d.population), ent, cr, riv, wp, bc)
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
"Split simple polygon P by n.x = c into (lo pieces: n.x<=c, hi pieces: n.x>=c). Handles non-convex P."
function splitline(P::Poly, n::Pt, c::Float64)
    A0 = abs(parea(P))
    for dc in (0.0, 0.0137, -0.0231, 0.0713, -0.1117)
        lo, hi = splitline1(P, n, c + dc)
        abs(sum(abs(parea(q)) for q in lo; init=0.0) + sum(abs(parea(q)) for q in hi; init=0.0) - A0) < 1e-6 * max(1.0, A0) && return (lo, hi)
    end
    (Poly[P], Poly[])
end
function splitline1(P::Poly, n::Pt, c::Float64)
    m = length(P); aug = Pt[]; isx = Bool[]; fs = Bool[]
    for i in 1:m
        a = P[i]; b = P[i%m+1]; da = n[1]*a[1]+n[2]*a[2]-c; db = n[1]*b[1]+n[2]*b[2]-c
        push!(aug, a); push!(isx, false); push!(fs, false)
        if (da > 0) != (db > 0)
            t = da/(da-db); push!(aug, (a[1]+t*(b[1]-a[1]), a[2]+t*(b[2]-a[2]))); push!(isx, true); push!(fs, db > 0)
        end
    end
    X = [i for i in eachindex(aug) if isx[i]]
    if isempty(X)
        anyhi = any(p -> n[1]*p[1]+n[2]*p[2]-c > 0, P)
        return anyhi ? (Poly[], Poly[P]) : (Poly[P], Poly[])
    end
    if isodd(length(X))
        cc = pcent(P); return n[1]*cc[1]+n[2]*cc[2] > c ? (Poly[], Poly[P]) : (Poly[P], Poly[])
    end
    ord = sortperm([(-n[2]*aug[i][1] + n[1]*aug[i][2], i) for i in X])
    partner = Dict{Int,Int}()
    for k in 1:2:length(ord); a = X[ord[k]]; b = X[ord[k+1]]; partner[a] = b; partner[b] = a; end
    lo = Poly[]; hi = Poly[]; used = Set{Int}(); L = length(aug)
    for x in X
        x in used && continue
        poly = Pt[]; cur = x; ok = true; guard = 0
        while true
            push!(used, cur); push!(poly, aug[cur]); i = cur % L + 1
            while !isx[i]; push!(poly, aug[i]); i = i % L + 1; end
            push!(poly, aug[i]); cur = partner[i]
            cur == x && break
            (cur in used || (guard += 1) > 1000) && (ok = false; break)
        end
        ok || continue
        q = Pt[]; for p in poly; (isempty(q) || q[end] != p) && push!(q, p); end
        length(q) > 1 && q[1] == q[end] && pop!(q)
        (length(q) >= 3 && abs(parea(q)) > 1e-6) && push!(fs[x] ? hi : lo, q)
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
        inring(P, cellc(ix), cellc(iy)) && (n += 1; M[ix, iy] && (w += 1))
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
    if isempty(a) || isempty(b); push!(out, Unit(P, key, :block, th, gf)); return; end
    for (i, q) in enumerate(a); carve!(out, q, child(key, i - 1), th, gf, target, seed); end
    for (i, q) in enumerate(b); carve!(out, q, child(key, 100 + i - 1), th, gf, target, seed); end
end

function slice(P::Poly, n::Pt, w::Float64, key, seed; minw=0.5)
    lo, hi = proj(P, n); res = Poly[]; rest = Poly[P]; c = lo; k = 0
    while true
        wk = w * (0.8 + 0.4*rnd(seed, 3, key, 0, k)); c += wk; k += 1
        if hi - c < minw*w; append!(res, rest); break; end
        nr = Poly[]
        for R in rest; a, b = splitline(R, n, c); append!(res, a); append!(nr, b); end
        rest = nr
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



"Cadastre inside the route faces: blocks align to the nearest route tangent; B strips run off the route."
function synth(s::Site, M, seed::Int, bohemian::Bool, net)
    skey = UInt64(0xcbf29ce484222325)
    for ch in codeunits(s.name); skey = mix64(skey ⊻ UInt64(ch)); end
    units = Unit[]
    n1 = dirv(6.283*rnd(seed, 1, skey, 0, 1)); l1, h1 = proj(BOX, n1); c1 = l1 + (0.3 + 0.15*rnd(seed, 1, skey, 0, 2))*(h1-l1)
    n2 = dirv(6.283*rnd(seed, 1, skey, 0, 3)); l2, h2 = proj(BOX, n2); c2 = l2 + (0.45 + 0.2*rnd(seed, 1, skey, 0, 4))*(h2-l2)
    gfof(p) = n1[1]*p[1]+n1[2]*p[2] <= c1 ? 1 : (n2[1]*p[1]+n2[2]*p[2] <= c2 ? 2 : 3)
    if bohemian; mid, th0 = axis_of(s); d0 = dirv(th0); nn = (-d0[2], d0[1]); D = 300.0; cc0 = nn[1]*mid[1] + nn[2]*mid[2]; end
    for (P, k) in net.faces
        cen0 = pcent(P); th = route_tangent(net, cen0); rest = Poly[P]
        if bohemian
            band = Poly[]; rest = Poly[]
            lo1, hi1 = splitline(P, nn, cc0 - D); append!(rest, lo1)
            for q in hi1; b2, a2 = splitline(q, nn, cc0 + D); append!(band, b2); append!(rest, a2); end
            for (bi, q) in enumerate(band)
                kk = child(k, 7000 + bi)
                for (i, p) in enumerate(slice(q, dirv(th), 95.0, kk, seed; minw=0.4))
                    parea(p) > 1.0 && push!(units, Unit(p, child(kk, i), :lan, th, 0))
                end
            end
        end
        for (ri, R) in enumerate(rest)
            kk = child(k, 5000 + ri); target = 50000 + 70000*rnd(seed, 1, kk, 0, 6)
            carve!(units, R, kk, th, gfof(pcent(R)), target, seed)
        end
    end
    cen = [pcent(u.poly) for u in units]; wet = [wetfrac(M, u.poly) for u in units]
    ecx = sum(e[1][1] for e in s.entries)/length(s.entries); ecy = sum(e[1][2] for e in s.entries)/length(s.entries)
    wsamp = [(x, y) for x in -HALF:RES*5:HALF for y in -HALF:RES*5:HALF if wetat(M, x, y)]
    function wdist(p)
        isempty(wsamp) && return 1e4
        minimum(hypot(p[1]-q[1], p[2]-q[2]) for q in wsamp)
    end
    dry = [i for i in 1:length(units) if wet[i] < 0.15]
    score(i) = (wdist(cen[i]) > 200 ? 300 : 0) + 0.3*wdist(cen[i])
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
            nrm = (lu[2]-lu[1]) >= (lv[2]-lv[1]) ? v1 : u1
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
            inring(p.poly, x, y) && (cnt[ix, iy] = min(0xfe, cnt[ix, iy] + 1))
        end
    end
    gap = count(==(0x00), cnt) * cs*cs; ov = count(>(0x01), cnt) * cs*cs
    asum = sum(p.area for p in parcels)
    (gap, ov, asum - (2HALF)^2)
end

