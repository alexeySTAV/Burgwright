# CP-A-sim1 automatic gate G1-G5 (amendment 49). The ONLY file that reads the frame origin or built_extent_1930.
const BEXT = Dict{String,Float64}()
gate_bext(nm) = get!(BEXT, nm) do; Float64(JSON3.read(read(joinpath(SITEDIR, nm * ".json"), String)).built_extent_1930.area_m2); end
gate_off(r) = hypot(r.mkt[1], r.mkt[2])    # frame origin = (0,0): distance of the sim market to the real market point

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
compact(r) = (name=r.name, mkt=r.mkt, hist=[(year=h.year, urban=h.urban, over=h.over, hhin=hasproperty(h, :hhsum) ? h.hhsum - h.over : 0) for h in r.hist], haswater=r.haswater,
              snapd=Dict(y => (c=s.c, nox=s.nox, top150=s.top150, topall=s.topall) for (y, s) in r.snapd))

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

function gate2_site(nm, rs, nl)
    off = [hypot(r.mkt...) for r in rs]; moff = gmed(off)
    prs = [hypot(rs[i].mkt[1]-rs[j].mkt[1], rs[i].mkt[2]-rs[j].mkt[2]) for i in eachindex(rs) for j in i+1:length(rs)]
    nulloff = noff(nl.ec)
    g1a = moff < nulloff; g1b = moff <= 150; mpd = gmed(prs); g1c = mpd <= 150
    gn = pv("gate", "gross_net"); bx = gate_bext(nm)
    h(r, y) = r.hist[findfirst(x -> x.year == y, r.hist)]
    # amendment 51: overflow households (outside the box) are converted at the site's own 1930 gross m2 per household and added; no cap exemption
    g2r(r) = (u = h(r, 1930).urban * gn; hin = h(r, 1930).hhin; ov = h(r, 1930).over; (u + (hin > 0 ? ov * u / hin : 0.0)) / bx)
    ratios = [g2r(r) for r in rs]; ratio = gmed(ratios)
    oshare = gmed([let hh = h(r, 1930); hh.hhin + hh.over > 0 ? hh.over / (hh.hhin + hh.over) : 0.0 end for r in rs]); capped = oshare
    g2 = 0.5 <= ratio <= 2.0
    g3s = [g3_seed(r, nm, s) for (r, s) in zip(rs, G2SEEDS)]; ev = [x for x in g3s if x[4] !== nothing]
    g3 = length(ev) * 2 > length(rs) ? count(x -> x[4], ev) * 2 > length(ev) : nothing     # evaluable if > half the seeds are; pass if > half of those pass
    ratio4 = gmed([let sd = get(r.snapd, 1850, nothing); sd === nothing || isnan(sd.top150) || isnan(sd.topall) || sd.topall <= 0 ? NaN : sd.top150 / sd.topall end for r in rs])
    g4 = !isnan(ratio4) && ratio4 >= 2
    nnox = gmed([length(r.snapd[1850].nox) for r in rs if haskey(r.snapd, 1850)])
    s5 = gmed([let nx = r.snapd[1850].nox; isempty(nx) ? NaN : count(<(50), nx)/length(nx) end for r in rs if haskey(r.snapd, 1850)])
    g5 = nnox >= 5 && r_haswater(rs) ? (!isnan(s5) && s5 >= 0.6) : nothing
    (site=nm, moff=moff, offmin=minimum(off), offmax=maximum(off), nulloff=nulloff, g1a=g1a, g1b=g1b, mpd=mpd, g1c=g1c, ratio=ratio, rmin=minimum(ratios), rmax=maximum(ratios), capped=capped, g2=g2,
     nev3=length(ev), share3=gmed([x[2] for x in g3s]), p953=gmed([x[3] for x in g3s]), nstep=gmed([x[1] for x in g3s]), g3=g3, ratio4=ratio4, g4=g4, nnox=nnox, share5=s5, g5=g5)
end
r_haswater(rs) = rs[1].haswater

function gate2_table(io, rows)
    println(io, "site\tmed_off_m\toff_min-max\tnull_ec_m\tG1a\tG1b\tmed_seed_dist_m\tG1c\tG2_ratio(gross)\tmin-max\toverflow_share\tG2\tmed_steps\tshare_turn\tnull_p95\tG3\tG4_ratio\tG4\tn_nox\tnox<50m\tG5")
    for r in rows
        println(io, join((r.site, fmt(r.moff), string(round(r.offmin, digits=0), "-", round(r.offmax, digits=0)), fmt(r.nulloff), fmt(r.g1a), fmt(r.g1b), fmt(r.mpd), fmt(r.g1c), fmt(r.ratio),
            string(round(r.rmin, digits=2), "-", round(r.rmax, digits=2)), fmt(r.capped), fmt(r.g2), fmt(r.nstep), fmt(r.share3), fmt(r.p953), fmtc(r.g3), fmt(r.ratio4), fmt(r.g4), fmt(r.nnox), fmt(r.share5), fmtc(r.g5)), "\t"))
    end
    pc(f) = (c = [f(r) for r in rows]; string(count(x -> x === true, c), "/", count(x -> x !== nothing, c)))
    println(io, "pass/evaluable (of $(length(rows)))\t\t\t\t", pc(r -> r.g1a), "\t", pc(r -> r.g1b), "\t\t", pc(r -> r.g1c), "\t\t\t\t", pc(r -> r.g2), "\t\t\t\t", pc(r -> r.g3), "\t\t", pc(r -> r.g4), "\t\t\t", pc(r -> r.g5))
end

function s4_job(cfg, nm, seed, BASE)
    apply_set!(BASE, sample_u(cfg))
    r = run_site(nm, "", seed=seed, quiet=true)
    (cfg=cfg, nm=nm, seed=seed, r=compact(r))
end

function s4_main(cfgs=[0, 56])
    root = normpath(joinpath(@__DIR__, "..")); out = joinpath(root, "out", "S4"); mkpath(out)
    if nprocs() == 1
        addprocs(4; exeflags = `--project=$root`)
        @everywhere workers() include(joinpath($root, "src", "society.jl"))
        @everywhere workers() include(joinpath($root, "src", "sweep.jl"))
        @everywhere workers() const BASE = deepcopy(Main.Society.PARAMS)
    end
    nulls = [site_nulls(nm) for nm in SITES]
    open(joinpath(out, "nulls.tsv"), "w") do io
        println(io, "site\tn_entries\tn_crossings\tring_radius_m\tentries_centroid_x\tentries_centroid_y\tnull_ec_offset_m\tnull_crossing_offset_m\tnull_ray_offset_m")
        for n in nulls; println(io, join((n.site, n.ne, n.nc, round(n.ring, digits=0), round(n.ec[1], digits=1), round(n.ec[2], digits=1), round(noff(n.ec), digits=1), round(noff(n.cx), digits=1), round(noff(n.ray), digits=1)), "\t")); end
    end
    jobs = [(c, nm, s) for c in cfgs for nm in SITES for s in G2SEEDS]
    res = pmap(j -> s4_job(j[1], j[2], j[3], BASE), jobs; retry_delays=[])
    for c in cfgs
        rows = [gate2_site(nm, [x.r for x in res if x.cfg == c && x.nm == nm], nulls[findfirst(n -> n.site == nm, nulls)]) for nm in SITES]
        open(joinpath(out, c == 0 ? "gate_base.tsv" : "gate_set$(c).tsv"), "w") do io; gate2_table(io, rows); end
    end
end
