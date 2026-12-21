# CP-A-sim1 automatic gate G1-G5 (amendment 49). The ONLY file that reads the frame origin or built_extent_1930.
const BEXT = Dict{String,Float64}()
gate_bext(nm) = get!(BEXT, nm) do; Float64(JSON3.read(read(joinpath(SITEDIR, nm * ".json"), String)).built_extent_1930.area_m2); end
gate_off(r) = hypot(r.mkt[1] + r.bc[1], r.mkt[2] + r.bc[2])    # frame origin = (0,0): distance of the sim market to the real market point

const GYEARS = [1150, 1250, 1350, 1450, 1550, 1650, 1750, 1850, 1930]
function gate_site(r)
    h(y) = r.hist[findfirst(x -> x.year == y, r.hist)]
    off = gate_off(r)                                  # market is fixed at foundation: same at 1850
    g1 = off <= 150
    ratio = h(1930).urban / gate_bext(r.name); capped = h(1930).over > 0
    g2 = capped || (0.5 <= ratio <= 2.0)
    cs = [haskey(r.snapd, y) ? r.snapd[y].c : (NaN, NaN) for y in GYEARS]
    steps = [(cs[k+1][1]-cs[k][1], cs[k+1][2]-cs[k][2]) for k in 1:length(cs)-1]
    q = [s for s in steps if !isnan(s[1]+s[2]) && hypot(s...) > 50]
    turn = [(q[k][1]*q[k+1][1] + q[k][2]*q[k+1][2]) > 0 for k in 1:length(q)-1]   # angle < 90 deg  <=> dot > 0
    share3 = length(turn) >= 1 ? count(turn)/length(turn) : NaN
    g3 = !isnan(share3) && share3 >= 0.6
    sd = get(r.snapd, 1850, nothing)
    ratio4 = sd === nothing || isnan(sd.top150) || isnan(sd.topall) || sd.topall <= 0 ? NaN : sd.top150 / sd.topall
    g4 = !isnan(ratio4) && ratio4 >= 2
    nn = sd === nothing ? 0 : length(sd.nox); share5 = nn == 0 ? NaN : count(<(50), sd.nox)/nn
    g5 = !r.haswater || (!isnan(share5) && share5 >= 0.6)
    (site=r.name, off=off, g1=g1, ratio=ratio, capped=capped, g2=g2, nstep=length(q), share3=share3, g3=g3, ratio4=ratio4, g4=g4, nnox=nn, share5=share5, g5=g5)
end
function gate_table(io, rows)
    println(io, "site\toff_origin_m\tG1\turban1930/bext\tcapped\tG2\tsteps>50m\tshare_turn<90\tG3\ttop150/town_1850\tG4\tn_nox_1850\tnox_within50m\tG5")
    f(x) = x isa Bool ? (x ? "pass" : "FAIL") : x isa Real ? (isnan(x) ? "NaN" : string(round(x, digits=2))) : string(x)
    for r in rows
        println(io, join((r.site, f(r.off), f(r.g1), f(r.ratio), fmt(r.capped), f(r.g2), r.nstep, f(r.share3), f(r.g3), f(r.ratio4), f(r.g4), r.nnox, f(r.share5), f(r.g5)), "\t"))
    end
    println(io, "pass count (of $(length(rows)))\t\t", count(r -> r.g1, rows), "\t\t\t", count(r -> r.g2, rows), "\t\t\t", count(r -> r.g3, rows), "\t\t", count(r -> r.g4, rows), "\t\t\t", count(r -> r.g5, rows))
end
gate_pass(rows) = (count(r -> r.g1, rows), count(r -> r.g2, rows), count(r -> r.g3, rows), count(r -> r.g4, rows), count(r -> r.g5, rows))

# ---------------------------------------------------------------------------------------------
# Gate v2 (amendment 50): CP-A-sim1 v2, 10 seeds per site, medians and spread. Driver: s4_main().
# Run: julia --project=. -e 'include("src/society.jl"); s4_main()'     (4 worker processes; writes out/S4/)
# ---------------------------------------------------------------------------------------------
using Distributed, Statistics, LinearAlgebra
const G2SEEDS = collect(1:10)
function gmed(v)
    x = sort(filter(!isnan, collect(Float64, v))); isempty(x) ? NaN : (n = length(x); isodd(n) ? x[(n+1)÷2] : (x[n÷2] + x[n÷2+1]) / 2)
end
gquant(x, q) = (s = sort(x); s[clamp(ceil(Int, q*length(s)), 1, length(s))])
fmt(x) = x isa Bool ? (x ? "pass" : "FAIL") : x isa Real ? (isnan(x) ? "NaN" : string(round(x, digits=2))) : string(x)
fmtc(x) = x === nothing ? "n/e" : fmt(x)

# amendment 53 (S9a): the uncapped built extent, read only here. cells_xy = centres of 50 m cells; clip_m = the extract's half-width
const UNC = Dict{String,Any}()
function gate_unc(nm)
    get!(UNC, nm) do
        d = JSON3.read(read(joinpath(SITEDIR, nm * ".json"), String)).built_extent_uncapped
        (cells=[(Float64(c[1]), Float64(c[2])) for c in d.cells_xy], cell=Float64(d.cell_m), area=Float64(d.area_m2), clip=Float64(d.clip_m))
    end
end
# G3 (v3): the largest origin-centred disc inside the box AND the extract (the reference only exists inside the extract)
gate_half(nm) = (d = JSON3.read(read(joinpath(SITEDIR, nm * ".json"), String)); haskey(d, :half_m) ? Float64(d.half_m) : 800.0)   # S10a: per-site box
gate_disc(nm) = min(gate_half(nm), gate_unc(nm).clip)
function ref_vector(nm)
    u = gate_unc(nm); R = gate_disc(nm); c = [p for p in u.cells if hypot(p...) <= R]
    isempty(c) && return (NaN, NaN, 0.0, R)
    v = (sum(p[1] for p in c)/length(c), sum(p[2] for p in c)/length(c)); req = sqrt(length(c) * u.cell^2 / pi)
    (v[1], v[2], req, R)
end
function disc_centroid(uc, R, bc)   # uc in the sim frame; disc and result in the origin frame (S9b2)
    q = [(p[1]+bc[1], p[2]+bc[2], p[3]) for p in uc]; q = [p for p in q if hypot(p[1], p[2]) <= R]; isempty(q) && return (NaN, NaN)
    a = sum(p[3] for p in q); (sum(p[1]*p[3] for p in q)/a, sum(p[2]*p[3] for p in q)/a)
end
function g3v3_seed(r, nm)     # angle (deg) between the sim growth vector and the reference vector; NaN = no vector
    rv = ref_vector(nm); R = rv[4]
    ys = sort(collect(keys(r.snapd))); y0 = findfirst(y -> r.snapd[y].g6.core, ys)
    (y0 === nothing || !haskey(r.snapd, 1930)) && return NaN
    c0 = disc_centroid(r.snapd[ys[y0]].g6.uc, R, r.bc); c1 = disc_centroid(r.snapd[1930].g6.uc, R, r.bc)
    v = (c1[1]-c0[1], c1[2]-c0[2]); (isnan(v[1]+v[2]) || hypot(v...) < 1e-6) && return NaN
    acosd(clamp((v[1]*rv[1] + v[2]*rv[2]) / (hypot(v...) * hypot(rv[1], rv[2])), -1, 1))
end

# null predictors: entries' centroid, crossing nearest to that centroid, least-squares intersection of the entries' bearing lines
function site_nulls(nm)
    d = JSON3.read(read(joinpath(SITEDIR, nm * ".json"), String))
    E = [(Float64(e.point[1]), Float64(e.point[2]), Float64(e.bearing_deg)) for e in d.entries]
    ec = (mean(e[1] for e in E), mean(e[2] for e in E))
    C = [(Float64(c.point[1]), Float64(c.point[2])) for c in d.crossings]
    cx = isempty(C) ? (NaN, NaN) : C[argmin([hypot(c[1]-ec[1], c[2]-ec[2]) for c in C])]
    A = zeros(2, 2); b = zeros(2)          # minimise sum of squared distances to the lines (compass bearing: dir = (sin, cos))
    for (x, y, br) in E
        u = (sin(deg2rad(br)), cos(deg2rad(br))); P = [1-u[1]^2 -u[1]*u[2]; -u[1]*u[2] 1-u[2]^2]
        A += P; b += P * [x, y]
    end
    ray = abs(det(A)) < 1e-6 ? (NaN, NaN) : Tuple(A \ b)
    (site=nm, ne=length(E), nc=length(C), ec=ec, cx=cx, ray=ray, ring=Float64(d.ring_radius_m))
end
noff(p) = isnan(p[1]) ? NaN : hypot(p[1], p[2])

# one run's compact record (what the worker sends back)
compact(r) = (name=r.name, bc=r.bc, mkt=(r.mkt[1] + r.bc[1], r.mkt[2] + r.bc[2]), hist=[(year=h.year, P=h.P, urban=h.urban, over=h.over, hhin=hasproperty(h, :hhsum) ? h.hhsum - h.over : 0) for h in r.hist], haswater=r.haswater,
              snapd=Dict(y => (c=s.c, nox=s.nox, top150=s.top150, topall=s.topall, g6=s.g6) for (y, s) in r.snapd))

function g3_seed(r, nm, seed)     # (nsteps, share, p95, pass) for one run; null = same step lengths, uniformly random bearings
    cs = [haskey(r.snapd, y) ? r.snapd[y].c : (NaN, NaN) for y in GYEARS]
    q = Tuple{Float64,Float64}[]
    for k in 1:length(GYEARS)-1
        dx = cs[k+1][1]-cs[k][1]; dy = cs[k+1][2]-cs[k][2]; isnan(dx+dy) && continue
        u = r.hist[findfirst(x -> x.year == GYEARS[k+1], r.hist)].urban
        hypot(dx, dy) > 0.1 * sqrt(u/pi) && push!(q, (dx, dy))
    end
    n = length(q); n < 2 && return (n, NaN, NaN, nothing)
    share = count(k -> q[k][1]*q[k+1][1] + q[k][2]*q[k+1][2] > 0, 1:n-1) / (n-1)
    L = [hypot(s...) for s in q]; sk = sitekey(nm); sh = Float64[]
    for t in 1:1000
        v = [(L[k]*cos(2pi*rnd(77, sk, UInt64(seed), t, k)), L[k]*sin(2pi*rnd(77, sk, UInt64(seed), t, k))) for k in 1:n]
        push!(sh, count(k -> v[k][1]*v[k+1][1] + v[k][2]*v[k+1][2] > 0, 1:n-1) / (n-1))
    end
    p95 = gquant(sh, 0.95)
    (n, share, p95, share >= 0.6 && share >= p95)       # ">= p95": with 1-3 pairs the null is discrete, a strict ">" could never pass
end


# ---- S7b: G6 inputs, captured in the run at each snapshot (g6cap, called from society.jl) -------------------------------------------
# urban parcel = use in (:urban, :noxious, :industrial) with households. Returns the per-snapshot record G6 scores.
function polydist(poly, x, y)
    inring(poly, x, y) && return 0.0
    minimum(segdist((x, y), poly[j], poly[j % length(poly) + 1]) for j in eachindex(poly))
end
function g6cap(y, parcels, use, hh, bsz, area, pg, mp, ts, manor, csite, nhh = zeros(Int, length(parcels), 5))
    # S10d1: hh holds the town's households only; nuclei households (nhh) are never counted, so a nucleus cannot make itself an "urban core" (G6b would pass by construction)
    n = length(parcels); urb = [i for i in 1:n if use[i] in (:urban, :noxious, :industrial) && sum(hh[i, :]) > 0]
    nucparc = count(i -> sum(hh[i, :]) == 0 && sum(nhh[i, :]) > 0, 1:n)   # parcels G6b would count if nuclei households were included
    core = length(urb) >= 10     # "urban core": at least 10 urban parcels holding households
    dm = core ? minimum(polydist(parcels[i].poly, manor[1], manor[2]) for i in urb) : NaN
    dc = core ? minimum(polydist(parcels[i].poly, csite[1], csite[2]) for i in urb) : NaN
    seat = nothing; ratio = NaN; nin = 0; nout = 0; nul = nothing
    if y == 1850
        # S11a2: what the v5 G4/G5 nulls need, per urban parcel: households by band, dwater, near-market (<=150 m, as top150) flag
        nul = (hh = [Int.(hh[i, :]) for i in urb], dw = [pg[i].dwater for i in urb],
               near = [polydist(parcels[i].poly, mp[1], mp[2]) <= 150 for i in urb],
               c = [(pg[i].c[1], pg[i].c[2]) for i in urb])
        pph(i) = sum(hh[i, b] * bsz[b] for b in 1:5) / (area[i] / 1e4)
        din = [pph(i) for i in urb if hypot(pg[i].c[1]-mp[1], pg[i].c[2]-mp[2]) <= 200]
        dout = [pph(i) for i in urb if 400 <= hypot(pg[i].c[1]-mp[1], pg[i].c[2]-mp[2]) <= 800]
        nin = length(din); nout = length(dout)
        ratio = (nin >= 5 && nout >= 5) ? gmed(din) / gmed(dout) : NaN
        inurb = any(i -> inring(parcels[i].poly, mp[1], mp[2]), urb)
        ok = false
        if ts !== nothing && inurb
            R = ts.R1; Tr = Traffic; N = Tr.N; ring = [(-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)]
            onpath = falses(N, N)     # cells on an 8-connected shortest route path between two entries
            sn = [Tr.snapcell(R, e) for e in ts.ents]; sn = [c for c in sn if c !== nothing]
            for a in eachindex(sn)
                prev = Dict{Tuple{Int,Int},Tuple{Int,Int}}(sn[a] => sn[a]); q = [sn[a]]; h = 1
                while h <= length(q)
                    c = q[h]; h += 1
                    for (dx, dy) in Tr.NB; d = (c[1]+dx, c[2]+dy); (1 <= d[1] <= N && 1 <= d[2] <= N && R[d...] && !haskey(prev, d)) && (prev[d] = c; push!(q, d)); end
                end
                for b in a+1:length(sn); c = sn[b]; haskey(prev, c) || continue; while true; onpath[c...] = true; prev[c] == c && break; c = prev[c]; end; end
            end
            c0 = Tr.cell(mp)
            for i in max(2, c0[1]-3):min(N-1, c0[1]+3), j in max(2, c0[2]-3):min(N-1, c0[2]+3)
                R[i, j] || continue; hypot(Tr.cx(i)-mp[1], Tr.cx(j)-mp[2]) <= 24 || continue
                v = [R[i+dx, j+dy] for (dx, dy) in ring]; jn = count(k -> v[k] && !v[k % 8 + 1], 1:8) >= 3
                (jn || onpath[i, j]) && (ok = true)
            end
        end
        seat = ok
    end
    uc = [(pg[i].c[1], pg[i].c[2], area[i]) for i in urb]     # S9a: urban parcel centroids and areas, for G3's disc-clipped centroids
    (core=core, dm=dm, dc=dc, seat=seat, ratio=ratio, nin=nin, nout=nout, uc=uc, nucparc=nucparc, nul=nul)
end

function g6_site(rs)   # rs = compact runs of one site
    seat = [r.snapd[1850].g6.seat === true for r in rs if haskey(r.snapd, 1850)]
    s6a = isempty(seat) ? NaN : count(seat) / length(seat)
    function first_core(r, f)
        for y in sort(collect(keys(r.snapd))); g = r.snapd[y].g6; g.core && return (y, f(g)); end; (0, NaN)
    end
    fc = [first_core(r, g -> (g.dm, g.dc)) for r in rs]
    dm = gmed([x[2][1] for x in fc if x[1] > 0]); dc = gmed([x[2][2] for x in fc if x[1] > 0]); y0 = gmed([x[1] for x in fc if x[1] > 0])
    rat = [r.snapd[1850].g6.ratio for r in rs if haskey(r.snapd, 1850)]; evr = filter(!isnan, rat)
    ratio = length(evr) * 2 > length(rs) ? gmed(evr) : NaN
    (s6a=s6a, g6a=s6a >= 0.8, y0=y0, dm=dm, dc=dc, g6b=(!isnan(dm) && dm <= 150 && dc <= 150), ratio6=ratio, g6c=isnan(ratio) ? nothing : ratio >= 1.5, nev6=length(evr))
end

# S10a (amendment 54): 1930 gross m2/person by nation x size class (params.toml [gate] m2pp_*); `ov` (scale factor) is for band-edge checks only
function gate_m2pp(nm, ov=1.0)
    d = DRIVERS[nm]; p = d.anchors[end][2]
    k = d.nation == :eng ? (p < 10000 ? "m2pp_eng_s" : p < 30000 ? "m2pp_eng_m" : "m2pp_eng_l") : (p < 8000 ? "m2pp_boh_s" : "m2pp_boh_l")
    pv("gate", k) * ov
end
# S11a2 (amendment 60): G4/G5 nulls. 20 draws per run, keyed (stage 78/79, site key, run index = seed order, draw, slot); never draw order.
const G_NULL_DRAWS = 20
function g4_null(nm, k, nul)   # null ratio4 draws: the household slots of the 1850 urban parcels keep their parcel; the band labels are permuted
    nul === nothing && return Float64[]
    sk = sitekey(nm); H = sum(sum, nul.hh); B1 = sum(h[1] for h in nul.hh); (H == 0 || B1 == 0) && return Float64[]
    par = [i for i in eachindex(nul.hh) for _ in 1:sum(nul.hh[i])]     # slot -> parcel
    nn = sum(sum(nul.hh[i]) for i in eachindex(nul.hh) if nul.near[i]); nn == 0 && return Float64[]
    out = Float64[]
    for t in 1:G_NULL_DRAWS
        ord = sortperm([rnd(78, sk, UInt64(k), t, j) for j in 1:H])[1:B1]
        n1 = count(j -> nul.near[par[j]], ord)
        push!(out, (n1 / nn) / (B1 / H))
    end
    out
end
function g5_null(nm, k, nul, nn)   # null share of nn noxious parcels (drawn without replacement from the urban parcels) within 50 m of water
    (nul === nothing || nn == 0 || nn > length(nul.dw)) && return Float64[]
    sk = sitekey(nm); out = Float64[]
    for t in 1:G_NULL_DRAWS
        ord = sortperm([rnd(79, sk, UInt64(k), t, j) for j in eachindex(nul.dw)])[1:nn]
        push!(out, count(j -> nul.dw[j] < 50, ord) / nn)
    end
    out
end
function gate2_site(nm, rs, nl; m2pp_override=1.0)
    off = [hypot(r.mkt...) for r in rs]; moff = gmed(off)
    prs = [hypot(rs[i].mkt[1]-rs[j].mkt[1], rs[i].mkt[2]-rs[j].mkt[2]) for i in eachindex(rs) for j in i+1:length(rs)]
    nulloff = noff(nl.ec)
    g1a = moff < nulloff; g1b = moff <= 150; mpd = gmed(prs); g1c = mpd <= 150
    gn = pv("gate", "gross_net"); h(r, y) = r.hist[findfirst(x -> x.year == y, r.hist)]
    # G2 v3 (amendment 53): (gross urban area 1930 + overflow households x the site's own gross m2 per household) / (population 1930 x 1930 gross m2 per person, by nation)
    m2pp = gate_m2pp(nm, m2pp_override)
    g2r(r) = (u = h(r, 1930).urban * gn; hin = h(r, 1930).hhin; ov = h(r, 1930).over; (u + (hin > 0 ? ov * u / hin : 0.0)) / (h(r, 1930).P * m2pp))
    ratios = [g2r(r) for r in rs]; ratio = gmed(ratios)
    oshare = gmed([let hh = h(r, 1930); hh.hhin + hh.over > 0 ? hh.over / (hh.hhin + hh.over) : 0.0 end for r in rs]); capped = oshare
    g2 = 0.5 <= ratio <= 2.0
    bxr = gmed([h(r, 1930).urban * gn for r in rs]) / gate_unc(nm).area      # reported: sim gross urban / built_extent_uncapped
    rv = ref_vector(nm); evl = !isnan(rv[1]) && hypot(rv[1], rv[2]) >= 0.1 * rv[3]
    angs = evl ? [g3v3_seed(r, nm) for r in rs] : Float64[]; ang = gmed(angs)
    g3 = !evl ? nothing : (!isnan(ang) && ang < 60)
    ev = angs; share3 = ang; p953 = hypot(rv[1], rv[2]); nstepv = rv[3]
    ratio4 = gmed([let sd = get(r.snapd, 1850, nothing); sd === nothing || isnan(sd.top150) || isnan(sd.topall) || sd.topall <= 0 ? NaN : sd.top150 / sd.topall end for r in rs])
    n4 = Float64[]
    for (k, r) in enumerate(rs); haskey(r.snapd, 1850) || continue; nd = g4_null(nm, k, r.snapd[1850].g6.nul); isempty(nd) || push!(n4, gquant(nd, 0.95)); end
    null4 = gmed(n4)
    g4 = !isnan(ratio4) && ratio4 >= 2 && (isnan(null4) || ratio4 > null4)
    nnox = gmed([length(r.snapd[1850].nox) for r in rs if haskey(r.snapd, 1850)])
    s5 = gmed([let nx = r.snapd[1850].nox; isempty(nx) ? NaN : count(<(50), nx)/length(nx) end for r in rs if haskey(r.snapd, 1850)])
    n5 = Float64[]
    for (k, r) in enumerate(rs); haskey(r.snapd, 1850) || continue; nd = g5_null(nm, k, r.snapd[1850].g6.nul, length(r.snapd[1850].nox)); isempty(nd) || push!(n5, gquant(nd, 0.95)); end
    null5 = gmed(n5)
    g5 = nnox >= 5 && r_haswater(rs) ? (!isnan(s5) && s5 >= 0.6 && (isnan(null5) || s5 > null5)) : nothing
    (site=nm, moff=moff, offmin=minimum(off), offmax=maximum(off), nulloff=nulloff, g1a=g1a, g1b=g1b, mpd=mpd, g1c=g1c, ratio=ratio, rmin=minimum(ratios), rmax=maximum(ratios), capped=capped, g2=g2,
     nev3=count(!isnan, ev), share3=share3, p953=p953, nstep=nstepv, g3=g3, bxr=bxr, ratio4=ratio4, g4=g4, null4=null4, nnox=nnox, share5=s5, null5=null5, g5=g5, g6=g6_site(rs))
end
r_haswater(rs) = rs[1].haswater

# pass rule v5 (amendment 60): G1a is reported, not gated; every evaluable gate of G1c G2 G4 G5 G6a G6b G6c passes (G1b and G3 report-only; nothing = not evaluable = ignored)
sitepass(r) = all(x -> x === nothing || x === true, (r.g1c, r.g2, r.g4, r.g5, r.g6.g6a, r.g6.g6b, r.g6.g6c))
# S11a (amendment 60): the switch state of the run, first line of every gate/compare table
const SWITCH_ENV = ("S_ALLON", "S_OFF", "S_FLOOD", "S_FOUND", "S_PIN", "S_ASSETS", "S_RANKFULL")
function switch_state(P = Society.PARAMS, envd = ENV)
    parts = String[]
    for sec in sort(collect(keys(P))); d = P[sec]
        d isa AbstractDict || continue
        for k in sort(collect(keys(d))); (k in ("on", "bind", "instrument") && d[k] isa AbstractDict && haskey(d[k], "v")) && push!(parts, string(sec, ".", k, "=", d[k]["v"])); end
    end
    haskey(P, "founding") && haskey(P["founding"], "rank_full") && push!(parts, string("founding.rank_full=", P["founding"]["rank_full"]["v"]))
    env = ["$k=$(envd[k])" for k in SWITCH_ENV if haskey(envd, k)]
    string("# switch state: ", join(parts, " "), " | env: ", isempty(env) ? "none" : join(env, " "))
end
# S11g: state of an S11 variant derived from its name (same mapping as out/S11/shard.sh + src/drivers.jl); for old results without a stored state
function derive_switch_state(variant)
    P = deepcopy(Society.PARAMS); e = Dict{String,String}("S_ALLON" => "1")
    for k in ("nuclei_lv","nuclei_hh","hinterland","old_core"); P[k]["on"]["v"] = true; end; P["money"]["bind"]["v"] = true
    variant == "rank_full" && (e["S_RANKFULL"] = "1")
    variant == "assets" && (e["S_ASSETS"] = "1")
    variant == "rank_assets" && (e["S_RANKFULL"] = "1"; e["S_ASSETS"] = "1")
    variant == "pin" && (e["S_PIN"] = "1")
    variant == "pinfull" && (e["S_PIN"] = "full")
    variant == "charter" && (e["S_OFF"] = "charter"; P["charter"]["on"]["v"] = false)
    variant == "founder_road" && (e["S_OFF"] = "founder_road"; P["founding"]["founder_road"]["v"] = false)
    haskey(e, "S_RANKFULL") && (P["founding"]["rank_full"]["v"] = true)
    haskey(e, "S_ASSETS") && (P["assets"]["on"]["v"] = true)
    switch_state(P, e)
end
const GATE2_HDR = split("site\tmed_off_m\toff_min-max\tnull_ec_m\tG1a\tG1b\tmed_seed_dist_m\tG1c\tG2_ratio(gross)\tmin-max\toverflow_share\tG2\tref_equiv_radius_m\tmed_angle_deg\tref_vec_len_m\tG3\tG4_ratio\tG4_null_p95\tG4\tn_nox\tnox<50m\tG5_null_p95\tG5\tG6a_share\tG6a\tcore_year\tmanor_m\tchurch_m\tG6b\tG6c_ratio\tG6c\tsim_urban/uncapped\tSITE_PASS", "\t")
const GATED_COLS = ["G1a", "G1b", "G1c", "G2", "G3", "G4", "G5", "G6a", "G6b", "G6c", "SITE_PASS"]
# states: stored per-run state lines (S11g); one line per distinct state, MIXED flag when >1; none given = this process's state
function gate2_table(io, rows; states = String[])
    if isempty(states); println(io, switch_state())
    else
        u = unique(states); length(u) > 1 && println(io, "# MIXED: ", length(u), " distinct switch states in this table")
        for l in u; println(io, l); end
    end
    println(io, join(GATE2_HDR, "\t"))
    body = Vector{Vector{String}}()
    for r in rows
        v = [r.site, fmt(r.moff), string(round(r.offmin, digits=0), "-", round(r.offmax, digits=0)), fmt(r.nulloff), fmt(r.g1a), fmt(r.g1b), fmt(r.mpd), fmt(r.g1c), fmt(r.ratio),
            string(round(r.rmin, digits=2), "-", round(r.rmax, digits=2)), fmt(r.capped), fmt(r.g2), fmt(r.nstep), fmt(r.share3), fmt(r.p953), fmtc(r.g3), fmt(r.ratio4), fmt(r.null4), fmt(r.g4), fmt(r.nnox), fmt(r.share5), fmt(r.null5), fmtc(r.g5), fmt(r.g6.s6a), fmt(r.g6.g6a), fmt(r.g6.y0), fmt(r.g6.dm), fmt(r.g6.dc), fmt(r.g6.g6b), fmt(r.g6.ratio6), fmtc(r.g6.g6c), fmt(r.bxr), fmt(sitepass(r))]
        println(io, join(v, "\t")); push!(body, v)
    end
    # summary: pass/evaluable for EVERY gated column (G1a G1b G1c G2 G3 G4 G5 G6a G6b G6c SITE_PASS); "n/e" = not evaluable
    sm = fill("", length(GATE2_HDR)); sm[1] = "pass/evaluable (of $(length(rows)))"
    for c in GATED_COLS; j = findfirst(==(c), GATE2_HDR); sm[j] = string(count(r -> r[j] == "pass", body), "/", count(r -> r[j] != "n/e", body)); end
    println(io, join(sm, "\t"))
end

function s4_job(cfg, nm, seed, BASE)
    apply_set!(BASE, sample_u(cfg))
    r = run_site(nm, "", seed=seed, quiet=true)
    (cfg=cfg, nm=nm, seed=seed, r=compact(r))
end

function s4_main(cfgs=[0, 56])
    root = normpath(joinpath(@__DIR__, "..")); out = joinpath(root, get(ENV, "S_OUT", "out/S4")); mkpath(out)
    if nprocs() == 1
        addprocs(4; exeflags = `--project=$root`)
        @everywhere workers() include(joinpath($root, "src", "society.jl"))
        @everywhere workers() include(joinpath($root, "src", "sweep.jl"))
        @everywhere workers() const BASE = deepcopy(Main.Society.PARAMS)
    end
    SS = String.(split(get(ENV, "S_SITES", join(SITES, ",")), ",")); nulls = [site_nulls(nm) for nm in SS]
    open(joinpath(out, "nulls.tsv"), "w") do io
        println(io, "site\tn_entries\tn_crossings\tring_radius_m\tentries_centroid_x\tentries_centroid_y\tnull_ec_offset_m\tnull_crossing_offset_m\tnull_ray_offset_m")
        for n in nulls; println(io, join((n.site, n.ne, n.nc, round(n.ring, digits=0), round(n.ec[1], digits=1), round(n.ec[2], digits=1), round(noff(n.ec), digits=1), round(noff(n.cx), digits=1), round(noff(n.ray), digits=1)), "\t")); end
    end
    jobs = [(c, nm, s) for c in cfgs for nm in SS for s in G2SEEDS]
    res = pmap(j -> s4_job(j[1], j[2], j[3], BASE), jobs; retry_delays=[])
    for c in cfgs
        rows = [gate2_site(nm, [x.r for x in res if x.cfg == c && x.nm == nm], nulls[findfirst(n -> n.site == nm, nulls)]) for nm in SS]
        open(joinpath(out, c == 0 ? "gate_base.tsv" : "gate_set$(c).tsv"), "w") do io; gate2_table(io, rows); end
    end
end

# ---- S11i: G6c on a 50 m grid (reported, not gated). Each 1850 urban parcel's persons are spread uniformly over a square footprint of its area centred on its centroid (the stored
# runs keep no polygons), by overlap with 50 m cells. Ring ratio over occupied cells: median persons/ha of cells with centre <= 200 m of the market / median of cells 400-800 m; each ring needs >= 5 cells.
function g6grid_ratio(nul, uc, mp, bsz; cs = 50.0)
    (nul === nothing || isempty(uc)) && return NaN
    cell = Dict{Tuple{Int,Int},Float64}()
    for (k, u) in enumerate(uc)
        pers = sum(nul.hh[k][b] * bsz[b] for b in 1:5); pers > 0 || continue
        a = u[3]; hs = sqrt(a) / 2; x0, x1, y0, y1 = u[1]-hs, u[1]+hs, u[2]-hs, u[2]+hs
        for i in floor(Int, x0/cs):floor(Int, x1/cs), j in floor(Int, y0/cs):floor(Int, y1/cs)
            ox = min(x1, (i+1)*cs) - max(x0, i*cs); oy = min(y1, (j+1)*cs) - max(y0, j*cs); (ox > 0 && oy > 0) || continue
            cell[(i, j)] = get(cell, (i, j), 0.0) + pers * ox * oy / a
        end
    end
    din = Float64[]; dout = Float64[]
    for ((i, j), p) in cell
        d = hypot((i+0.5)*cs - mp[1], (j+0.5)*cs - mp[2]); dens = p / (cs*cs/1e4)
        d <= 200 && push!(din, dens); 400 <= d <= 800 && push!(dout, dens)
    end
    (length(din) >= 5 && length(dout) >= 5) ? gmed(din) / gmed(dout) : NaN
end
function g6c_grid_site(rs, bsz)   # as g6_site: median over seeds if more than half evaluable
    v = Float64[]
    for r in rs; haskey(r.snapd, 1850) || continue; g = r.snapd[1850].g6; push!(v, g6grid_ratio(g.nul, g.uc, (r.mkt[1]-r.bc[1], r.mkt[2]-r.bc[2]), bsz)); end
    ev = filter(!isnan, v); length(ev) * 2 > length(rs) ? gmed(ev) : NaN
end
