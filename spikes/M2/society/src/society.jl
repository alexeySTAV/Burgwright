# S1: stage 1 society loop on the S0b world. Run: julia --project=. src/society.jl [Site ...]
using Pkg; Pkg.activate(joinpath(@__DIR__, ".."))
isdefined(Main, :Society) || include(joinpath(@__DIR__, "Society.jl"))
using SHA
isdefined(Main.Society, :DRIVERS) || Main.Society.include(joinpath(@__DIR__, "drivers.jl")); Main.Society.include(joinpath(@__DIR__, "landvalue.jl"))
include(joinpath(@__DIR__, "traffic.jl"))   # S6a2: module Traffic (route layer inside the loop)
include(joinpath(@__DIR__, "actors.jl")); include(joinpath(@__DIR__, "trade.jl"))    # S6b1: module Actors (lord/church desires, through-traffic market)
using .Society
import .Society: ffac, inring, segdist, Pt, HALF, load_site, build_mask, build_net, synth, pcent, rnd, SITES, SITEDIR, BOHEMIAN, DRIVERS, pv, popdrv, band_shares,
    dens_max, thr_urban, MLOG, empty_mlog!, income_b, build_m2, floor_q, interp, apport, build_graph, route_samples, parcel_geo, landvalue, dijk, nearestv, trend, shockf, mix64, net_from_cells
using JSON3

const BN = ["top", "upper-mid", "mid", "lower-mid", "poor"]
sitekey(nm) = (k = UInt64(0xcbf29ce484222325); for ch in codeunits(nm); k = mix64(k ⊻ UInt64(ch)); end; k)

function run_site(nm, outroot; seed=1, tag="", quiet=false, traffic=true)
    t0 = time(); skey = sitekey(nm)
    s = load_site(joinpath(SITEDIR, nm * ".json")); M = build_mask(s); bo = nm in BOHEMIAN
    ts = nothing; Q = zeros(Traffic.N, Traffic.N); mp = (0.0, 0.0); mplaced = nothing; mlog = String[]; mseq = Tuple{Int,Float64,Float64}[]; choices = String[]; pend_br = Tuple[]
    if traffic   # S6a2: the 1100 routes come from warm-up traffic (entries and crossings only); no pre-built tree on the sim path
        ts = Traffic.tinit(nm, seed); Trade.prep!(ts)   # S9c: [flood] switch
        for _ in 1:Traffic.tp("warmup"); Traffic.tstep!(ts, 100.0, Tuple{Tuple{Int,Int},Float64}[], zeros(Traffic.N, Traffic.N)); end
        if pv("assets","on")   # S11c: a dated bridge is a crossing only from its date: take its OSM crossing out until then (both site copies)
            for a in get(Society.ASSETS, nm, NamedTuple[]); a.kind == "bridge" && a.year > DRIVERS[nm].anchors[1][1] || continue
                k = findfirst(c -> c[2] == "bridge" && hypot(c[1][1]-a.point[1], c[1][2]-a.point[2]) < 150, s.crossings); k === nothing && continue
                cr = s.crossings[k]; push!(pend_br, (a.year, cr, a.label)); deleteat!(s.crossings, k); deleteat!(ts.W.s.crossings, k); deleteat!(ts.crs, k)
                for i in 1:Traffic.N, j in 1:Traffic.N; hypot(Traffic.cx(i)-cr[1][1], Traffic.cx(j)-cr[1][2]) <= 45 || continue; x = Traffic.cx(i); y = Traffic.cx(j); ts.W.open_[i, j] = !(Society.wetat(ts.W.M, x, y) | Society.wetat(ts.W.M, x+3, y+3) | Society.wetat(ts.W.M, x-3, y-3)); end
            end
        end
        net = net_from_cells(s, M, ts.R1, ts.ents); ts.known = copy(ts.R1)
        for _ in 1:Traffic.tp("warmup"); Actors.through!(Q, ts); end   # (one pass on the final warm-up state; through traffic then lives on in tick!)
    else
        net = build_net(s, M, seed)
    end
    parcels, ec, manor = synth(s, M, seed, bo, net)
    manor, churchid, choices = Actors.choose_nuclei!(parcels, s, M, Society.load_dem(nm))   # S6b1: the formula manor is replaced by the lord's choice
    csite = pcent(parcels[churchid].poly)
    d = DRIVERS[nm]; n = length(parcels); extra_ch = Int[]
    # parameters read once
    bsz = Float64.(pv("bands","size")); btg = Float64.(pv("bands","target")); sig = pv("bands","sigma")
    cl = Float64.(pv("bands","cent_len")); fq = Float64.(pv("bands","front_pow")); minr = pv("density","min_ratio"); gcap = pv("density","garden_cap"); occ = pv("density","occupancy")
    chunk = pv("conversion","chunk_m2"); spread = pv("landvalue","willing_spread")
    dis = bo ? pv("conversion","dissolution_boh") : pv("conversion","dissolution_eng")
    encl = d.enclosure == 0 ? (bo ? pv("conversion","commons_boh") : 9999) : d.enclosure + round(Int, (2rnd(seed, 8, skey, 0, 1) - 1) * pv("conversion","enclosure_spread"))
    revsteps = pv("conversion","revert_steps"); reach = pv("uses","water_reach_m"); nbonus = pv("landvalue","bonus_lord_planned")
    # world
    # S6a3: everything that reads routes lives in world!(rechoose); it is rerun after each traffic step on the current net
    area = [p.area for p in parcels]; wet = [p.wet for p in parcels]
    cen = [pcent(p.poly) for p in parcels]
    pg = parcel_geo(s, parcels, [(cen[1], 0.0, 0.0)])   # static parts (c, dwater); route parts rebuilt by world!
    g = build_graph(net); mkt = 1; ev = Int[]; S = Tuple{Pt,Float64,Float64}[]; rd = Float64[]
    elig = [pg[i].elig for i in 1:n]; ptd = Vector{Vector{Float64}}(undef, n)
    hh = zeros(Int, n, 5); uphi = zeros(n)
    nhh = zeros(Int, n, 5); nrec = Dict{Int,Any}()   # S10d1: nuclei households (castle retinue/garrison, parish clergy), kept apart from hh (hh sums to the driver)
    function nuc!(y)
        nhh .= 0; pv("nuclei_hh","on") == true || return
        np(k) = pv("nuclei_hh", k); post = y >= (bo ? np("post_boh") : np("post_eng"))
        cp = post ? (bo ? np("castle_post_boh") : np("castle_post_eng")) : (nm in np("large_sites") ? np("castle_large") : np("castle_ord"))
        nsh = Float64.(np("band_share")); hper = cp / sum(nsh .* bsz); ch = y >= dis ? np("clergy_post") : np("clergy_pre")
        near(c) = (cand = [i for i in 1:n if elig[i] && parcels[i].role != :water]; sort(cand, by = i -> (hypot(cen[i][1]-c[1], cen[i][2]-c[2]), i))[1:min(np("n_parcels"), length(cand))])
        ps = near(manor); pc = near(csite); a = 0
        for b in 1:5, _ in 1:round(Int, hper*nsh[b]); a += 1; nhh[ps[(a-1) % length(ps) + 1], b] += 1; end
        nhh[pc[1], 2] += 1
        for _ in 1:(ch-1); a += 1; nhh[pc[(a-1) % length(pc) + 1], 3] += 1; end
    end
    function castleG(y)   # S10k1: castle persons (garrison + household) as nuc! computes them; 0 without nuclei_hh or a castle
        (pv("nuclei_hh","on") == true && d.castle) || return 0.0
        np(k) = pv("nuclei_hh", k)
        post = y >= (bo ? np("post_boh") : np("post_eng")); post ? (bo ? np("castle_post_boh") : np("castle_post_eng")) : (nm in np("large_sites") ? np("castle_large") : np("castle_ord"))
    end
    safe_on = Trade.safe_on(); safe_logged = false
    node2 = (0.0, 0.0); station = (0.0, 0.0); stv = 1; lv0 = zeros(n); lv1 = zeros(n); lvr0 = zeros(n); lvr1 = zeros(n)
    w = [1 + spread*(2rnd(seed, 5, parcels[i].key, 0, 1) - 1) for i in 1:n]
    special = fill(:none, n); church = Int[]
    depthy = pv("conversion","depth_years"); depthm = pv("conversion","depth_m")
    function lvr_of(lv)
        v = sort(lv[elig]); lo = v[max(1, round(Int, 0.1*length(v)))]; hi = v[min(length(v), round(Int, 0.97*length(v)))]
        [clamp((x - lo)/max(hi - lo, 1e-9), 0.0, 1.0) for x in lv]
    end
    # S6b2: terrain cost (static), agglomeration, view
    dem = Society.load_dem(nm); wagg = pv("agglo","w_agg"); aggL = pv("agglo","len_m"); aggC = pv("agglo","cell_m")
    tcost = ones(n)
    function flood(p)   # 1 - (height above the nearest water within 300 m)/dry_m, clipped; 0 if no water near
        h = Society.height(dem, p[1], p[2]); wl = NaN
        for r in 30.0:30.0:300.0, k in 0:11; a = k*pi/6; q = (p[1]+r*cos(a), p[2]+r*sin(a)); Society.wetat(M, q[1], q[2]) && (wl = Society.height(dem, q[1], q[2]); break); end
        isnan(wl) ? 0.0 : 1 - clamp((h - wl)/pv("actors","dry_m"), 0.0, 1.0)
    end
    if dem !== nothing
        for i in 1:n
            parcels[i].role == :water && continue
            sl = clamp(Society.slope(dem, cen[i][1], cen[i][2]) / pv("tcost","slope_max"), 0.0, 1.0)
            fl = flood(cen[i])
            tcost[i] = max(0.05, (1 - pv("tcost","c_slope")*sl) * (1 - pv("tcost","c_flood")*fl))
        end
    end
    function agglo(hhm, pgm)
        Av = zeros(n); ag_cells = Dict{Tuple{Int,Int},Tuple{Float64,Float64,Float64}}()
        for ii in 1:n; hs_ = sum(hhm[ii, :]); hs_ > 0 || continue; kk_ = (floor(Int, pgm[ii].c[1]/aggC), floor(Int, pgm[ii].c[2]/aggC)); oo_ = get(ag_cells, kk_, (0.0, 0.0, 0.0))
            ag_cells[kk_] = (oo_[1] + hs_*pgm[ii].c[1], oo_[2] + hs_*pgm[ii].c[2], oo_[3] + hs_); end
        isempty(ag_cells) && return Av
        ag_cl = [(c_[1]/c_[3], c_[2]/c_[3], c_[3]) for (_, c_) in sort(collect(ag_cells), by = first)]
        for ii in 1:n; Av[ii] = sum(w_*exp(-1.2*hypot(pgm[ii].c[1]-x_, pgm[ii].c[2]-y_)/aggL) for (x_, y_, w_) in ag_cl); end
        Av ./ max(maximum(Av), 1e-9)
    end
    vstep = pv("view","step_m"); vnc = ceil(Int, 2HALF/vstep); vwater = falses(vnc, vnc); vown = zeros(Int, vnc, vnc)
    vcell(x, y) = (clamp(floor(Int, (x+HALF)/vstep)+1, 1, vnc), clamp(floor(Int, (y+HALF)/vstep)+1, 1, vnc))
    vis = Vector{Vector{Tuple{Int,Float64}}}(undef, n); velev = zeros(n); vokay = falses(n)
    for a in 1:vnc, b in 1:vnc
        x = -HALF + (a-0.5)*vstep; y = -HALF + (b-0.5)*vstep; vwater[a, b] = Society.wetat(M, x, y)
    end
    for i in 1:n
        poly = parcels[i].poly; xs = extrema(q[1] for q in poly); ys = extrema(q[2] for q in poly)
        for a in 1:vnc, b in 1:vnc
            x = -HALF + (a-0.5)*vstep; y = -HALF + (b-0.5)*vstep
            (xs[1] <= x <= xs[2] && ys[1] <= y <= ys[2] && vown[a, b] == 0 && inring(poly, x, y)) && (vown[a, b] = i)
        end
    end
    nfull = pv("view","nrays") * floor(Int, pv("view","measure_r")/pv("view","step_m"))
    if dem !== nothing
        R = pv("view","measure_r"); nr = pv("view","nrays"); eye = pv("view","eye_m"); dec = pv("view","decay_m"); er = pv("view","elev_ring_m")
        for i in 1:n
            (elig[i] && parcels[i].role != :water) || (vis[i] = Tuple{Int,Float64}[]; continue)
            x0, y0 = cen[i]; z0 = Society.height(dem, x0, y0) + eye; L = Tuple{Int,Float64}[]
            for k in 0:nr-1
                th = 2pi*k/nr; ux = cos(th); uy = sin(th); best = -Inf
                for j in 1:floor(Int, R/vstep)
                    dd_ = j*vstep; x = x0 + ux*dd_; y = y0 + uy*dd_; (abs(x) > HALF || abs(y) > HALF) && break
                    z = Society.height(dem, x, y); ang = (z - z0)/dd_
                    if ang > best; best = ang; push!(L, (vcell(x, y)[1] + (vcell(x, y)[2]-1)*vnc, exp(-dd_/dec))); end
                end
            end
            vis[i] = L; hs = [Society.height(dem, x0+er*cos(a), y0+er*sin(a)) for a in range(0, 2pi, length=9)[1:8]]
            velev[i] = clamp((z0 - eye - sum(hs)/8)/50, 0.0, 1.0); vokay[i] = true
        end
    end
    vwf = pv("view","w_water"); vof = pv("view","w_open"); vfl = pv("view","elev_floor")
    function viewvals(hh)   # V per parcel now: visible cells weighted water 1 / open 0.3 / built 0, decayed, times elevation term
        built = falses(vnc, vnc)
        for a in 1:vnc, b in 1:vnc; i = vown[a, b]; i > 0 && sum(hh[i, :]) > 0 && (built[a, b] = true); end
        cw = [vwater[a, b] ? vwf : built[a, b] ? 0.0 : vof for b in 1:vnc for a in 1:vnc]
        V = zeros(n); for i in 1:n; vokay[i] || continue; V[i] = sum(w*cw[c] for (c, w) in vis[i]; init=0.0) / nfull * (vfl + (1 - vfl)*velev[i]); end
        V
    end
    function viewrank(V, inc)   # percentile rank among the parcels that can hold households now (0..1)
        ids = [i for i in 1:n if vokay[i] && elig[i] && inc[i]]; r = zeros(n); isempty(ids) && return r
        o = sortperm(V[ids]); for (k, j) in enumerate(o); r[ids[j]] = (k-1)/max(length(ids)-1, 1); end; r
    end
    vyrs = Float64.(pv("view","era_years")); vew = [Float64.(r) for r in pv("view","era_w")]; vlag = bo ? pv("view","lag_boh") : 0
    viewon = get(ENV, "S_VIEW", "1") == "1"
    function vweights(y)
        viewon || return zeros(5); e = count(<=(y - vlag), vyrs); e == 0 ? zeros(5) : vew[e]
    end
    vshare = Dict{Int,NamedTuple}()
    function world!(rechoose)
        g = build_graph(net)
        begin
            ev = [nearestv(g, e[1]) for e in s.entries]; d1, _ = dijk(g, ev[1]); ok = [v for v in eachindex(g.V) if isfinite(d1[v])]   # the market stays on the entries' component
            mkt = ok[argmin([hypot(g.V[v][1]-mp[1], g.V[v][2]-mp[2]) for v in ok])]
        end
        S, rd = route_samples(g, s, mkt, ev); pg = parcel_geo(s, parcels, S, pg)
        hsh = Dict{Tuple{Int,Int},Vector{Pt}}(); for (q, _, _) in S; push!(get!(hsh, (floor(Int, q[1]/100), floor(Int, q[2]/100)), Pt[]), q); end
        for i in 1:n
            poly = parcels[i].poly; xs = [q[1] for q in poly]; ys = [q[2] for q in poly]; dv = Float64[]
            for x in minimum(xs)+7.5:15:maximum(xs), y in minimum(ys)+7.5:15:maximum(ys)
                inring(poly, x, y) || continue
                cx0 = floor(Int, x/100); cy0 = floor(Int, y/100); dmin = 1e4   # distances beyond 100 m never matter (depth_m <= 100): capped, exact below
                for a in cx0-1:cx0+1, b in cy0-1:cy0+1, q in get(hsh, (a, b), ())
                    dmin = min(dmin, hypot(q[1]-x, q[2]-y))
                end
                push!(dv, dmin)
            end
            ptd[i] = isempty(dv) ? [hypot(pg[i].c[1]-S[1][1][1], pg[i].c[2]-S[1][1][2])] : dv
        end
        brid = [((P[1][1]+P[end][1])/2, (P[1][2]+P[end][2])/2) for (P, br) in zip(net.polys, net.isbridge) if br]
        node2 = bo && !isempty(church) ? pg[church[1]].c : (isempty(brid) ? mp : brid[argmin([hypot(b[1]-mp[1], b[2]-mp[2]) for b in brid])])
        cs = [v for v in eachindex(g.V) if isfinite(rd[v]) && 250 <= rd[v] <= 700]
        stv = isempty(cs) ? mkt : cs[argmin([abs(rd[v]-450) for v in cs])]; station = g.V[stv]
        values!()
    end
    nlv_on = pv("nuclei_lv","on"); NT = zeros(n); NTtop = zeros(n)
    function nucterm()   # S10c: sum_k w_k,band * exp(-d_route/L_k); d_route = 1.2 x Euclid (as node2, agglo: limit). Land value is one scalar per parcel, so the band weights are mixed by the current household share per band (limit).
        fill!(NT, 0.0); fill!(NTtop, 0.0); nlv_on || return
        ws = pv("nuclei_lv","w_seat"); wc = pv("nuclei_lv","w_church"); Ls = pv("nuclei_lv","L_seat"); Lc = pv("nuclei_lv","L_church")
        tot = vec(sum(hh, dims=1)); sh = sum(tot) > 0 ? tot ./ sum(tot) : [0.04, 0.08, 0.16, 0.27, 0.45]
        mws = sum(ws .* sh); mwc = sum(wc .* sh)
        for i in 1:n
            ds = 1.2*hypot(pg[i].c[1]-manor[1], pg[i].c[2]-manor[2]); dc = 1.2*hypot(pg[i].c[1]-csite[1], pg[i].c[2]-csite[2])
            NT[i] = mws*exp(-ds/Ls) + mwc*exp(-dc/Lc)
            NTtop[i] = ws[1]*exp(-ds/Ls) + wc[1]*exp(-dc/Lc)
        end
    end
    lastA = zeros(n)
    function values!()   # S6b2: base value x terrain cost x (1 + agglomeration from the built town); rerun every generation
        A = agglo(hh, pg); lastA = A; nucterm()
        lv0 = [landvalue(pg[i], node2, nothing) * tcost[i] * (1 + wagg*A[i] + NT[i]) for i in 1:n]; lv1 = [landvalue(pg[i], node2, station) * tcost[i] * (1 + wagg*A[i] + NT[i]) for i in 1:n]
        lvr0 = lvr_of(lv0); lvr1 = lvr_of(lv1)
    end
    function specials!()
        fill!(special, :none)
        church = sort([i for i in 1:n if parcels[i].role == :church], by = i -> (parcels[i].id == churchid ? -1.0 : hypot(pg[i].c[1]-csite[1], pg[i].c[2]-csite[2]), i))
        isempty(church) || (special[church[1]] = :institution)
        for i in 1:n; parcels[i].id in extra_ch && (special[i] = :institution); end   # S10f
        d.castle && let lords = [i for i in 1:n if parcels[i].role == :lord]
            isempty(lords) || (special[argmin([hypot(pg[i].c[1]-manor[1], pg[i].c[2]-manor[2]) for i in lords]) |> j -> lords[j]] = :castle)
        end
    end
    fcapv(i, y) = (dd = interp(depthy, depthm, y); count(<=(dd), ptd[i]) / length(ptd[i]))
    let (_, (pi_, pj_)) = Actors.peak(Q, ts); mp = (Traffic.cx(pi_), Traffic.cx(pj_)); end
    world!(true); specials!(); world!(false)   # provisional market on the 1100 net (re-chosen at placement); node2 needs church
    gphi = zeros(n); emptyc = zeros(Int, n)
    use = fill(:field, n)
    baseuse(i) = special[i] != :none ? special[i] : parcels[i].role == :peasant ? :field : parcels[i].role == :lord ? :demesne : parcels[i].role == :church ? :glebe : parcels[i].role
    ops = String[]; hist = NamedTuple[]
    found = d.anchors[1][1]
    snaps = Set(pv("time","snapshots")); years = collect(pv("time","start"):pv("time","step"):1925); push!(years, pv("time","final"))
    outdir = joinpath(outroot, nm * tag); quiet || mkpath(outdir); snapd = Dict{Int,Any}()
    rent = (NaN, NaN); placed = false; chy = typemax(Int); chdone = 0; chev = 0; chmv = 0; nonneg = true; devmax = 0.0
    dirty = false; moff = Dict{Int,Float64}(); trh = NamedTuple[]; trsnap = Dict{Int,Any}(); cutlog = Tuple{Int,Int,Int}[]; cutset = Set{Int}()
    pbb = [(minimum(q[1] for q in p.poly), maximum(q[1] for q in p.poly), minimum(q[2] for q in p.poly), maximum(q[2] for q in p.poly)) for p in parcels]
    function tick!(y, hhm)    # S6a2: one traffic generation from this generation's households; cuts of parcels by new route cells are logged acts
        (ts === nothing || y > 1850) && return
        N = Traffic.N; HH = zeros(N, N); hhp = [sum(hhm[i, :]) for i in 1:n]
        for i in 1:n; hhp[i] > 0 && (c = Traffic.cell(cen[i]); HH[c...] += hhp[i]); end
        locals = Tuple{Tuple{Int,Int},Float64}[]
        if placed
            push!(locals, (Traffic.nearest_open(ts.W, mp), 1.5))
            isempty(church) || push!(locals, (Traffic.nearest_open(ts.W, cen[church[1]]), 1.0))
            push!(locals, (Traffic.nearest_open(ts.W, manor), 1.0))
        end
        conn = Traffic.tstep!(ts, max(P_now[], 100.0), locals, HH)
        newc = ts.R1 .& .!Traffic.dilate(Traffic.dilate(ts.known)); hit = Dict{Int,Vector{Tuple{Int,Int}}}()
        for i in 1:N, j in 1:N
            newc[i, j] || continue; x = Traffic.cx(i); yy = Traffic.cx(j)
            for k in 1:n
                parcels[k].role == :water && continue; b = pbb[k]
                (b[1] <= x <= b[2] && b[3] <= yy <= b[4] && inring(parcels[k].poly, x, yy)) && (push!(get!(hit, k, Tuple{Int,Int}[]), (i, j)); break)
            end
        end
        for k in sort(collect(keys(hit))); cs = hit[k]; length(cs) >= 2 || continue
            push!(cutlog, (y, k, length(cs))); push!(cutset, k)
            push!(ops, join((y, parcels[k].id, "cut", "new route crosses $(parcels[k].role) parcel: $(length(cs)) route cells $(cs[1])..$(cs[end]) (traffic T $(round(maximum(ts.T[c...] for c in cs), digits=1)))"), "\t"))
        end
        ts.known .|= ts.R1
        Actors.through!(Q, ts)
        if placed
            if pv("trade","on")
                demv = [(cen[i], Float64.(hhm[i, :] .+ nhh[i, :])) for i in 1:n if hhp[i] + sum(nhh[i, :]) > 0]
                sf = nothing
                if safe_on && castleG(y) > 0
                    G_ = castleG(y); sf = (p -> Trade.protection(manor, G_, bo, y, p), Float64(pv("safety","w_safety")))
                    if y == 1300   # S10k1 diagnostic: safety term at the castle vs the garrison-demand pull (normalised trade score units)
                        demn = [(cen[i], Float64.(hhm[i, :])) for i in 1:n if hhp[i] > 0]
                        vf, vn = Trade.pull(ts, P_now[], demv, demn, manor)
                        push!(ops, join((y, "-", "safety diag", "at castle: garrison-demand pull $(round(vf-vn,digits=4)) (trade score $(round(vn,digits=4)) -> $(round(vf,digits=4)) of max); protection $(round(sf[1](manor),digits=4)); safety term w x prot $(round(sf[2]*sf[1](manor),digits=4))"), "\t"))
                    end
                end
                chon = (get(ENV, "BURG_CHARTER", "") == "0" ? false : get(ENV, "BURG_CHARTER", "") == "1" ? true : pv("charter","on") == true) && y > chy   # S10m1: after the charter date the market moves only in an event generation
                evwhy = ""
                if chon
                    crate = haskey(ENV, "BURG_CHARTER_RATE") ? parse(Float64, ENV["BURG_CHARTER_RATE"]) : pv("charter","rate")   # probe-only override
                    ew = pv("charter","era_w")[y < pv("charter","era_cuts")[1] ? 1 : y < pv("charter","era_cuts")[2] ? 2 : 3]
                    if rnd(seed, 11, UInt64(sum(Int.(codeunits(nm)) .* (1:length(nm)))), y, 0) < crate * ew; evwhy = "keyed draw < rate $(crate) x era $(ew)"; end
                    chdone += 1; !isempty(evwhy) && (chev += 1)
                end
                np, pk, cur, mv = Trade.review(ts, P_now[], demv, mp, joinpath(@__DIR__, "..", get(ENV, "S6_OUT", "out/S8a"), "shares", "$(nm)-$(seed).tsv"); safe = sf, frozen = chon && isempty(evwhy), oneshot = chon && !isempty(evwhy))
                if chon
                    if isempty(evwhy)
                        push!(ops, join((y, "-", "charter review", "no event: challenger peak $(round(pk,digits=1)) vs current $(round(cur,digits=1)) logged, market stays, hyst_gens not counted"), "\t"))
                    else
                        push!(ops, join((y, "-", "charter event", "$(evwhy); one-shot: peak $(round(pk,digits=1)) vs hyst x current $(round(cur,digits=1)): " * (mv ? "market moves" : "market stays")), "\t")); mv && (chmv += 1)
                    end
                end
            else
                np, pk, cur, mv = Actors.review(Q, ts, mp)
            end
            get(ENV, "S_PIN", "") in ("1","full") && (mv = false)   # S11e pin: no move
            if mv; push!(mlog, "$(y)\t$(round(mp[1],digits=0)),$(round(mp[2],digits=0))\t$(round(np[1],digits=0)),$(round(np[2],digits=0))\t$(round(cur,digits=1))\t$(round(pk,digits=1))\t$(round(hypot(mp[1]-np[1], mp[2]-np[2]),digits=0))\t$(round(hypot(np[1]+s.bc[1], np[2]+s.bc[2]),digits=0))")
                push!(ops, join((y, "-", "market moved", "through-traffic peak $(round(pk,digits=1)) > $(pv("actors","hyst")) x current $(round(cur,digits=1)); ($(round(mp[1],digits=0)),$(round(mp[2],digits=0))) -> ($(round(np[1],digits=0)),$(round(np[2],digits=0)))"), "\t")); mp = np; end
        end
        net = net_from_cells(s, M, ts.R1, ts.ents); dirty = true   # S6a3: the current generation's net feeds the next generation
        mask = falses(N, N)
        for i in 1:n; hhp[i] > 0 || continue; c = Traffic.cell(cen[i]); for a in max(1,c[1]-12):min(N,c[1]+12), b in max(1,c[2]-12):min(N,c[2]+12); mask[a, b] = true; end; end
        lint = count(ts.R1 .& mask) * Traffic.CS; ltot = count(ts.R1) * Traffic.CS
        push!(trh, (year=y, len_int=lint, len_ext=ltot - lint, junc=Traffic.junctions(ts.R1), ok=conn, cuts=count(c -> c[1] == y, cutlog), newcells=count(newc)))
        y in (1300, 1850) && (trsnap[y] = (R=copy(ts.R1), T=copy(ts.T), hh=hhp, cut=copy(cutset), mp=mp, manor=manor, csite=csite))
    end
    P_now = Ref(100.0); kprev = zeros(Int, n)
    for y in years
        P = popdrv(d, y); P_now[] = P; Trade.YR[] = y
        railway = y >= d.railway
        while !isempty(pend_br) && pend_br[1][1] <= y   # S11c: the dated bridge opens as a crossing from its date
            (_, cr, lab) = popfirst!(pend_br); push!(s.crossings, cr); push!(ts.W.s.crossings, cr)
            for i in 1:Traffic.N, j in 1:Traffic.N; hypot(Traffic.cx(i)-cr[1][1], Traffic.cx(j)-cr[1][2]) <= 45 && (ts.W.open_[i, j] = true); end
            push!(ts.crs, Traffic.nearest_open(ts.W, cr[1])); dirty = true
            push!(ops, join((y, "-", "bridge opens", "$(lab) becomes a crossing at ($(round(cr[1][1],digits=0)),$(round(cr[1][2],digits=0)))"), "\t"))
        end
        if P <= 0
            use .= [baseuse(i) for i in 1:n]; tick!(y, zeros(Int, n, 5))
            if y in snaps && !quiet; write_snap(outdir, nm, y, seed, parcels, use, hh, uphi, gphi, area, pg, bsz, mp, 0.0, 0, 0, 0, zeros(5)); render_era(joinpath(outdir, "$(y).svg"), nm, y, s, parcels, use, hh, uphi, gphi, zeros(n), net, mp, station, 0.0, 100.0); end
            push!(hist, (year=y, P=0.0, H=0, inbox=0.0, over=0, urban=0.0, garden=0.0, top150=NaN)); continue
        end
        sh = band_shares(d, y, P); m = sum(sh .* bsz); H = max(1, round(Int, P/m))
        if !placed
            placed = true; chy = y
            if pv("trade","on")   # S8a: demand at the charter date = the farm households spread by area over the dry parcels (no town yet), no geometry
                ea = sum(area[i] for i in 1:n if elig[i]); spv = Float64.(pv("trade","spend")); Hp = max(1, round(Int, P/m))
                demv = [(cen[i], sh .* Hp .* area[i] ./ ea) for i in 1:n if elig[i]]
                lordc(i, j) = (x = Traffic.cx(i); yy = Traffic.cx(j); any(k -> parcels[k].role == :lord && pbb[k][1] <= x <= pbb[k][2] && pbb[k][3] <= yy <= pbb[k][4] && inring(parcels[k].poly, x, yy), 1:n))
                fk, cyr = Society.founding_of(nm); F_ = nothing
                if pv("founding","on")   # S9d: planted founder chooses seat + market together; organic: church by proximity to households
                    F_ = Trade.fields(ts, P, demv)
                    if fk == :organic
                        Dm = F_[2]; dmx = max(maximum(Dm), 1e-12)
                        manor, churchid, choices = Actors.choose_nuclei!(parcels, s, M, dem; prox = p -> (ij = Traffic.cell(p); Dm[ij...] / dmx))
                        csite = pcent(parcels[churchid].poly); push!(choices, "organic site: church sited by proximity to households (route-decayed demand at the foundation date), no founder")
                    else
                        cells, vals = Trade.cellvals(F_[1] .* F_[2], ts)
                        fixed = fk == :planted_lord && cyr > 0 && cyr < d.anchors[1][1]
                        seatpt = nothing
                        if pv("assets","on") && fk == :planted_lord   # S11c: a dated castle that predates the town is the seat
                            ca = [a for a in get(Society.ASSETS, nm, NamedTuple[]) if a.kind == "castle" && a.year < d.anchors[1][1]]
                            isempty(ca) || (fixed = true; seatpt = ca[1].point)
                        end
                        li, ci, mpf, flog = Actors.found!(parcels, s, M, dem, fk, fixed, cells, vals; ts = ts, seatpt = seatpt, rank_full = pv("founding","rank_full"))
                        manor, churchid, choices = Actors.choose_nuclei!(parcels, s, M, dem; lord = li, church = ci)
                        csite = pcent(parcels[churchid].poly); push!(choices, flog)
                        mp = mpf; tlog = flog
                    end
                end
                if get(ENV, "S_PIN", "") == "full"   # S11i diagnostic: manor at the dated castle, church at the dated minster/abbey/church (else nearest eligible parcel to the market at the origin); never the model
                    li_, ci_, lg_ = Actors.pin_full!(parcels, nm, (-s.bc[1], -s.bc[2]), get(Society.ASSETS, nm, NamedTuple[]))
                    manor, churchid, choices = Actors.choose_nuclei!(parcels, s, M, dem; lord = li_, church = ci_)
                    csite = pcent(parcels[churchid].poly); for l in lg_; push!(choices, l); end
                end
                if pv("old_core","on") && F_ !== nothing && nm in pv("old_core","sites")   # S10f: inherited core, several churches (sited after the first, by households)
                    Dm0 = F_[2]; dmx0 = max(maximum(Dm0), 1e-12); nch = clamp(round(Int, P / pv("old_core","per_church")), pv("old_core","n_min"), pv("old_core","n_max"))
                    xid, xlg = Actors.extra_churches!(parcels, s, M, dem, nch, p -> (ij = Traffic.cell(p); Dm0[ij...] / dmx0), churchid)
                    append!(extra_ch, xid); for c in xlg; push!(choices, c); end; push!(choices, "old core: $(nch) churches at 1100 for $(round(Int,P)) people (1 per $(pv("old_core","per_church")), clamp $(pv("old_core","n_min"))-$(pv("old_core","n_max")))")
                end
                if pv("founding","on") && fk != :organic
                    pk = 0.0; push!(ops, join((y, "-", "charter: founder's joint seat + market choice", tlog), "\t"))
                else
                    mp, tlog = Trade.place(ts, P, demv, lordc; F = F_); pk = 0.0; push!(ops, join((y, "-", "charter: lord's toll utility", tlog), "\t"))
                end
            else
                pk, (pi_, pj_) = Actors.peak(Q, ts); mp = (Traffic.cx(pi_), Traffic.cx(pj_))
            end
            get(ENV, "S_PIN", "") in ("1","full") && (mp = (-s.bc[1], -s.bc[2]))   # S11e diagnostic pin: market at the site origin from founding on, never moved (never the model)
            world!(true); specials!(); world!(false); dirty = false
            for c in choices; push!(ops, join((y, "-", "nucleus chosen", c), "\t")); end
            push!(ops, join((y, "-", "market placed", "through-traffic peak $(round(pk,digits=1)) (entry-pair flow summed over route cells within $(pv("actors","peak_cells")) cells); node ($(round(mp[1],digits=1)),$(round(mp[2],digits=1)))"), "\t"))
            push!(ops, join((y, "-", "station site", "railway node 250-700 m of route distance (used from $(d.railway))"), "\t"))
            !isempty(church) && push!(ops, join((y, church[1], "institution", "parish church / minster precinct nearest the market"), "\t"))
        end
        dirty && (world!(false); dirty = false)
        placed && values!()   # S6b2: agglomeration follows the town as it stands
        Vv = viewvals(hh); vw = vweights(y)
        placed && push!(mseq, (y, mp[1], mp[2])); y in (1300, 1500, 1850) && (moff[y] = hypot(mp[1]+s.bc[1], mp[2]+s.bc[2]))
        railway = y >= d.railway; lv = railway ? lv1 : lv0; lvr = railway ? lvr1 : lvr0
        fc = [fcapv(i, y) for i in 1:n]
        dm = dens_max(y); thr = thr_urban(y)
        dens = [dm*(minr + (1-minr)*lvr[i]) for i in 1:n]
        # S10e2 (amendment 57): rent per band = rate(lv) x floor_b x q_b; bind: built floor from rent vs build cost, band floors taken out of it
        sprot = nothing   # S10k1: protection per parcel (strength x era x decay), only with [safety] on at a placed castle site
        if safe_on && placed && castleG(y) > 0
            G_ = castleG(y); sprot = [Trade.protection(manor, G_, bo, y, pg[i].c) for i in 1:n]
            safe_logged || (push!(ops, join((y, "-", "safety", "walls: not modelled; castles only; G=$(G_) persons, strength $(round(G_/(G_+pv("safety","g0")),digits=3)), era x$(round(Trade.era_mult(bo,y),digits=2))"), "\t")); safe_logged = true)
        end
        bind = pv("money","bind") == true; mon = bind || pv("money","instrument") == true
        local fb, qb, lvm, mfl, relf, sstor, Fbuilt, Fceil
        if mon
            fb, qb = floor_q(y); mfl = sum(sh .* fb)
            pool = [i for i in 1:n if elig[i] && uphi[i] + gphi[i] > 0]; isempty(pool) && (pool = [i for i in 1:n if elig[i]])
            lvm = sort([lv[i] for i in pool])[cld(length(pool), 2)]; el_ = pv("money","lv_exp"); yl_ = pv("money","yield"); bm2_ = build_m2(y)
            relf = i -> (max(lv[i], 1e-12)/max(lvm, 1e-12))^el_
            pb_ = Float64(pv("money","payback")); sc_ = Float64(pv("money","storey_cost")); cov_ = Float64(pv("money","cover")); fpp_ = Float64(pv("money","floor_pp"))
            sstor = i -> 1 + max(0.0, yl_*relf(i)*pb_ - 1)/sc_
            Fbuilt = i -> area[i]*(1-wet[i])*(uphi[i] + gcap*gphi[i])*cov_*sstor(i)
            Fceil = i -> area[i]/1e4*(1-wet[i])*(uphi[i] + gcap*gphi[i])*2*dm*fpp_
        end
        capf(i) = bind ? min(Fbuilt(i), Fceil(i))/mfl : area[i]/1e4*(1-wet[i])*dens[i]*(uphi[i] + gcap*gphi[i])/m
        roleok(i) = elig[i] && special[i] == :none && (parcels[i].role == :peasant || parcels[i].role == :lord ||
            (parcels[i].role == :church && y >= dis) || (parcels[i].role == :commons && y >= encl))
        rb(i) = parcels[i].role == :lord && found > 1100 && y < found + 100 ? nbonus : 1.0
        bid = [lv[i]*w[i]*rb(i) for i in 1:n]
        bq = sort(bid[elig]); bidmax = bq[max(1, round(Int, 0.9*length(bq)))]
        hcapf() = sum(floor(Int, capf(i)*occ + 0.5) for i in 1:n)
        trig(y, kind) = kind
        while hcapf() < H
            best = 0; bb = -1.0; kind = :none
            for i in 1:n
                roleok(i) || continue
                rel = bid[i]/bidmax; rem = fc[i] - uphi[i] - gphi[i]
                if gphi[i] > 1e-9 && rel >= thr; k = :upgrade
                elseif rem > 1e-9; k = rel >= thr ? :urban : :garden
                else continue; end
                if bid[i] > bb; bb = bid[i]; best = i; kind = k; end
            end
            best == 0 && break
            i = best; dl = chunk/area[i]
            why = y == found && found > 1100 ? "foundation: planned town" : (y == 1100 ? "seed: urban at 1100 (S-R1 status)" : "capacity short: need $(H) hh, have $(hcapf())")
            if parcels[i].role == :church; why = "dissolution $(dis): $(why)"; elseif parcels[i].role == :commons; why = "enclosure/release $(encl): $(why)"; end
            if kind == :upgrade; dd = min(gphi[i], dl); gphi[i] -= dd; uphi[i] += dd; push!(ops, join((y, parcels[i].id, "garden->urban", why * "; rel bid $(round(bid[i]/bidmax,digits=2)) >= $(round(thr,digits=2))"), "\t"))
            elseif kind == :urban; dd = min(fc[i] - uphi[i] - gphi[i], dl); uphi[i] += dd; push!(ops, join((y, parcels[i].id, "$(parcels[i].role)->urban", why * "; rel bid $(round(bid[i]/bidmax,digits=2))"), "\t"))
            else; dd = min(fc[i] - uphi[i] - gphi[i], dl); gphi[i] += dd; push!(ops, join((y, parcels[i].id, "$(parcels[i].role)->garden", why * "; rel bid $(round(bid[i]/bidmax,digits=2)) < $(round(thr,digits=2))"), "\t")); end
        end
        # allocation: core first
        cap = [uphi[i] + gphi[i] > 0 ? max(0, floor(Int, capf(i)*occ + 0.5)) : 0 for i in 1:n]
        order = sort([i for i in 1:n if cap[i] > 0], by = i -> (-lvr[i], i))
        Hbox = min(H, sum(cap)); over = H - Hbox; k = zeros(Int, n); remh = Hbox
        for i in order; k[i] = min(cap[i], remh); remh -= k[i]; end
        # noxious / industrial designation among urban parcels
        urb = [i for i in 1:n if fc[i] > 0 && uphi[i] >= 0.5*fc[i] && special[i] == :none && k[i] > 0]
        nshare = interp(pv("uses","nox_years"), pv("uses","nox_share"), y)
        nnox = length(urb) >= 10 && nshare > 0 ? max(1, round(Int, nshare*length(urb))) : 0
        wprox(i) = pg[i].dwater < reach ? 1 - pg[i].dwater/reach : 0.0
        dst(i) = hypot(pg[i].c[1]-station[1], pg[i].c[2]-station[2])
        nox = Set{Int}(); ind = Set{Int}()
        if nnox > 0
            sc = sort([(-(wprox(i)*(1 - lvr[i]) + 0.02*rnd(seed, 7, parcels[i].key, y, 1)), i) for i in urb]); for (v, i) in sc[1:min(nnox, length(sc))]; -v > 0.05 && push!(nox, i); end
        end
        if y >= 1800
            ish = y >= 1930 ? pv("uses","ind_share_1930") : interp([1800, 1850], [0.0, pv("uses","ind_share_1850")], y)
            nind = length(urb) >= 10 && ish > 0 ? max(1, round(Int, ish*length(urb))) : 0
            sc = sort([(-((0.6*exp(-dst(i)/250) + 0.4*wprox(i))*(1 - lvr[i]) + 0.02*rnd(seed, 7, parcels[i].key, y, 2)), i) for i in urb if !(i in nox)])
            for (v, i) in sc[1:min(nind, length(sc))]; -v > 0.05 && push!(ind, i); end
        end
        Vr = viewrank(Vv, cap .> 0)   # S6b2: view rank among the town's household-holding parcels
        # bands
        nb = apport(Hbox, sh, fill(Hbox, 5)); hh .= 0; remc = copy(k)
        lveff = [(i in nox || i in ind) ? 0.0 : lvr[i] for i in 1:n]
        unp = zeros(Int, 5); pricedv = zeros(Int, 5); Frem = k .* (mon ? mfl : 1.0)
        incq = mon ? income_b(y) : zeros(5); rate_i = mon ? [yl_*bm2_*relf(i) for i in 1:n] : zeros(n)
        ceilv = Float64(pv("money","ceiling"))
        for b in 1:5
            capb = remc
            if bind
                aff = [rate_i[i]*fb[b]*qb[b] <= ceilv*incq[b] for i in 1:n]
                fl_ = [k[i] > 0 ? max(0, floor(Int, Frem[i]/fb[b] + 1e-9)) : 0 for i in 1:n]
                capb = [aff[i] ? fl_[i] : 0 for i in 1:n]
            end
            wts = [exp(-(lveff[i] - btg[b])^2/(2sig^2))*exp(-(i in nox || i in ind ? 1e4 : pg[i].nd)/cl[b])*capb[i] for i in 1:n]
            wts .*= [ffac(pg[i].fclass)^fq[b] for i in 1:n]
            vw[b] > 0 && (wts .*= exp.(vw[b] .* Vr))
            sprot === nothing || (wts .*= exp.(pv("safety","w_safety") * Float64(pv("safety","class_w")[b]) .* sprot))
            x = apport(nb[b], wts, capb); for i in 1:n; hh[i,b] = x[i]; remc[i] -= x[i]; bind && (Frem[i] -= x[i]*fb[b]); end
            if bind; unp[b] = nb[b] - sum(x); pricedv[b] = max(0, min(unp[b], sum(fl_) - sum(x))); end
        end
        if bind; Hbox = sum(hh); over = H - Hbox; end
        if y in snaps && dem !== nothing   # S6b2: share of band-1 / all households on parcels in the top view decile (rank >= 0.9 among eligible)
            top = [Vr[i] >= 0.9 && cap[i] > 0 && vokay[i] for i in 1:n]; b1 = sum(hh[:, 1]); ta = sum(hh)
            vshare[y] = (top1 = b1 > 0 ? sum(hh[top, 1])/b1 : NaN, topall = ta > 0 ? sum(hh[top, :])/ta : NaN, b1 = b1, w1 = vw[1])
        end
        if mon   # S10e1/S10e2: rent per band = rate(lv) x floor_b x q_b and build cost, logged (bind: also the limit)
            inc = income_b(y); ceil_ = pv("money","ceiling")
            act = [i for i in 1:n if k[i] > 0]
            if !isempty(act)
                rentb = zeros(5); incb = zeros(5)
                for i in act
                    hn = sum(hh[i,:]); rs = 0.0; ri = 0.0; badhh = 0; hn == 0 && continue
                    for b in 1:5
                        hh[i,b] > 0 || continue
                        r = rate_i[i] * fb[b] * qb[b]; rentb[b] += r*hh[i,b]; incb[b] += inc[b]*hh[i,b]; rs += r*hh[i,b]; ri += inc[b]*hh[i,b]
                        r/inc[b] > ceil_ && (badhh += hh[i,b])
                    end
                    full = k[i] >= cap[i]
                    bindw = bind ? (Fbuilt(i) > Fceil(i) ? "ceiling" : (full ? "floor" : "none")) : (badhh > 0 ? "budget" : (full ? "cap" : "none"))
                    dnew = max(0, k[i] - kprev[i]); kind = kprev[i] == 0 ? "conversion" : "subdivision"
                    fa = sum(hh[i,b]*fb[b] for b in 1:5)/hn      # floor of a new household: mean floor of the parcel's households
                    pers = sum(hh[i,b]*bsz[b] for b in 1:5)
                    push!(MLOG.par, join((nm, seed, y, parcels[i].id, string(use[i]), hn, round(rs/hn, digits=3), round(rs/ri, digits=4), bindw, dnew > 0 ? kind : "-", dnew, round(dnew*fa*bm2_, digits=2), round(pers, digits=1), round(area[i]/1e4, digits=3)), "\t"))
                end
                for b in 1:5; push!(MLOG.band, join((nm, seed, y, b, sum(hh[:,b]), round(rentb[b], digits=2), round(incb[b], digits=2), incb[b] > 0 ? round(rentb[b]/incb[b], digits=4) : "NA", unp[b], pricedv[b]), "\t")); end
            end
            kprev .= k
        end
        # ageing: empty parcels revert
        for i in 1:n
            uphi[i] + gphi[i] > 0 || continue
            if k[i] == 0; emptyc[i] += 1; else emptyc[i] = 0; end
            if emptyc[i] >= revsteps
                dl = chunk/area[i]
                if uphi[i] > 0; dd = min(uphi[i], dl); uphi[i] -= dd; gphi[i] += dd; push!(ops, join((y, parcels[i].id, "urban->garden", "abandonment: empty $(revsteps) generations (pop driver $(round(Int,P)))"), "\t"))
                else; dd = min(gphi[i], dl); gphi[i] -= dd; push!(ops, join((y, parcels[i].id, "garden->field", "abandonment: empty $(revsteps) generations"), "\t")); end
                emptyc[i] = 0
            end
        end
        for i in 1:n
            use[i] = special[i] != :none ? special[i] : (fc[i] > 0 && uphi[i] >= 0.5*fc[i] ? (i in nox ? :noxious : i in ind ? :industrial : :urban) : (uphi[i] + gphi[i] > 0 ? :garden : baseuse(i)))
        end
        nuc!(y)
        if y in (1350, 1850)
            spv = Float64.(pv("trade","spend")); sn = sum(nhh .* spv'); st = sum(hh .* spv') + sn
            nrec[y] = (hh = vec(sum(nhh, dims=1)), persons = sum(nhh .* bsz'), spend_share = st > 0 ? sn/st : NaN, townhh = sum(hh), nparc = count(i -> sum(nhh[i,:]) > 0, 1:n))
        end
        tick!(y, hh)
        persons = sum(hh[i,b]*bsz[b] for i in 1:n, b in 1:5); allp = persons + over*m
        devmax = max(devmax, abs(allp - P)/P); (any(<(0), hh) || any(isnan, hh) || over < 0) && (nonneg = false)
        near = [i for i in 1:n if sum(hh[i,:]) > 0 && (inring(parcels[i].poly, mp[1], mp[2]) || minimum(segdist(mp, parcels[i].poly[j], parcels[i].poly[j % length(parcels[i].poly) + 1]) for j in eachindex(parcels[i].poly)) <= 150)]
        tot = sum(hh[i,:] |> sum for i in near; init=0); top150 = tot > 0 ? sum(hh[i,1] for i in near)/tot : NaN
        urbA = sum(area[i]*uphi[i] for i in 1:n); gA = sum(area[i]*gphi[i] for i in 1:n)
        push!(hist, (year=y, P=P, H=H, inbox=persons, over=over, urban=urbA, garden=gA, top150=top150, hhsum=sum(hh)+over))
        if y == 1350; lvu = sort([lv[i] for i in 1:n if sum(hh[i,:]) > 0]); length(lvu) > 4 && (rent = (lvu[end]/lvu[1], lvu[max(1,round(Int,0.95*end))]/lvu[max(1,round(Int,0.05*end))])); end
        if y in snaps
            uw = [uphi[i]*area[i] for i in 1:n]; su = sum(uw); tt = sum(hh)
            snapd[y] = (c = su > 0 ? (sum(uw[i]*pg[i].c[1] for i in 1:n)/su, sum(uw[i]*pg[i].c[2] for i in 1:n)/su) : (NaN, NaN),
                        nox = [pg[i].dwater for i in 1:n if use[i] == :noxious], topall = tt > 0 ? sum(hh[:,1])/tt : NaN, top150 = top150,
                        g6 = g6cap(y, parcels, use, hh, bsz, area, pg, mp, ts, manor, csite, nhh),
                        lvd = (c = [pg[i].c for i in 1:n], lv = copy(lv), agg = wagg .* lastA, nt = copy(NT), nttop = copy(NTtop), manor = manor, csite = csite, mp = mp, role = [parcels[i].role for i in 1:n]))
        end
        if y in snaps && !quiet; write_snap(outdir, nm, y, seed, parcels, use, hh, uphi, gphi, area, pg, bsz, mp, P, H, Hbox, over, sh); render_era(joinpath(outdir, "$(y).svg"), nm, y, s, parcels, use, hh, uphi, gphi, fc, net, mp, station, interp(depthy, depthm, y), dens_max(y)); end
    end
    quiet || open(joinpath(outdir, "ops.tsv"), "w") do io; println(io, "year\tparcel\top\ttrigger"); foreach(o -> println(io, o), ops); end
    h(y) = hist[findfirst(x -> x.year == y, hist)]
    (name=nm, bc=s.bc, vshare=vshare, moff=moff, mkt=mp, off_ec=hypot(mp[1]-ec[1], mp[2]-ec[2]), snapd=snapd, hist=hist, haswater=!(isempty(s.rivers) && isempty(s.wpolys)), ops=ops, rent=rent, ok=nonneg, devmax=devmax, nops=length(ops), t=time()-t0, anchors=d.anchors, mlog=mlog, mseq=mseq, choices=choices, manor=manor, csite=csite, nrec=nrec, charter=(on=chdone > 0, gens=chdone, events=chev, moves=chmv), tr=(hist=trh, snaps=trsnap, cuts=cutlog, parcels=parcels, ts=ts, s=s, mp=mp, net=net))
end

function write_snap(dir, nm, y, seed, parcels, use, hh, uphi, gphi, area, pg, bsz, mp, P, H, Hbox, over, sh)
    rec = [(id=p.id, owner=String(p.role), use=String(use[i]), households=Int.(hh[i,:]), persons=round(sum(hh[i,b]*bsz[b] for b in 1:5), digits=1),
            persons_per_ha=round(sum(hh[i,b]*bsz[b] for b in 1:5)/(area[i]/1e4), digits=1), urban_frac=round(uphi[i], digits=3), garden_frac=round(gphi[i], digits=3),
            area_m2=round(area[i], digits=1), dwater=round(pg[i].dwater, digits=1), cx=round(pg[i].c[1], digits=1), cy=round(pg[i].c[2], digits=1)) for (i, p) in enumerate(parcels)]
    obj = (site=nm, year=y, seed=seed, params_sha1=bytes2hex(sha1(read(joinpath(@__DIR__, "..", "params.toml")))), band_order=BN, market=(x=round(mp[1],digits=1), y=round(mp[2],digits=1)),
           population_driver=round(P, digits=1), households_driver=H, households_in_box=Hbox, households_outside_box=over, band_shares=round.(sh, digits=4), parcels=rec)
    open(joinpath(dir, "$(y).json"), "w") do io; JSON3.write(io, obj); end
end

include(joinpath(@__DIR__, "sheet.jl")); include(joinpath(@__DIR__, "measures.jl")); include(joinpath(@__DIR__, "gate.jl"))

function main(sites)
    outroot = joinpath(@__DIR__, "..", "out", get(ENV, "S_OUT", "S3/base")); mkpath(outroot); res = []
    for nm in sites; r = run_site(nm, outroot); push!(res, r); println(nm, " ", round(r.t, digits=1), " s ok=", r.ok, " dev=", round(r.devmax*100, digits=2), "% mkt=", round.(r.mkt, digits=0)); flush(stdout); end
    if length(ARGS) == 0
        for nm in STRIP, sd in (2, 3); run_site(nm, outroot; seed=sd, tag="_s$(sd)"); end
    end
    open(joinpath(outroot, "report.tsv"), "w") do io
        println(io, "site\tmkt_x\tmkt_y\toff_origin_m\toff_entries_centroid_m\tbuilt_extent_1930_m2\turban_1850_m2\turban+garden_1850_m2\turban_1930_m2\turban+garden_1930_m2\tratio_1850\tratio_1930\tinbox_persons_1930\toutside_persons_1930\tnonneg_ok\tmax_pop_dev_pct\tops")
        for r in res
            h(y) = r.hist[findfirst(x -> x.year == y, r.hist)]
            println(io, join((r.name, round(r.mkt[1], digits=0), round(r.mkt[2], digits=0), round(gate_off(r), digits=0), round(r.off_ec, digits=0), round(gate_bext(r.name), digits=0),
                round(h(1850).urban, digits=0), round(h(1850).urban + h(1850).garden, digits=0), round(h(1930).urban, digits=0), round(h(1930).urban + h(1930).garden, digits=0),
                round(h(1850).urban/gate_bext(r.name), digits=2), round(h(1930).urban/gate_bext(r.name), digits=2), round(h(1930).inbox, digits=0), round(h(1930).over * 4.2, digits=0), r.ok, round(r.devmax*100, digits=2), r.nops), "\t"))
        end
    end
    open(joinpath(outroot, "topband150.tsv"), "w") do io
        println(io, "site\t" * join(pv("time","snapshots"), "\t"))
        for r in res; println(io, r.name, "\t", join((let x = r.hist[findfirst(q -> q.year == y, r.hist)].top150; isnan(x) ? "-" : round(x, digits=2); end for y in pv("time","snapshots")), "\t")); end
    end
    open(joinpath(outroot, "anchors.tsv"), "w") do io
        println(io, "site\tyear\tanchor\tdriver\tinbox_persons\toutside_hh")
        for r in res, (ay, ap) in r.anchors
            ay % 25 == 0 && ay <= 1925 || continue; hh_ = r.hist[findfirst(q -> q.year == ay, r.hist)]
            println(io, join((r.name, ay, round(ap), round(hh_.P), round(hh_.inbox), hh_.over), "\t"))
        end
    end
    open(joinpath(outroot, "gate.tsv"), "w") do io; gate_table(io, [gate_site(r) for r in res]); end
    measures(outroot, res); sheet_main(outroot)
end
const STRIP = ["Ludlow", "Shrewsbury", "Tabor", "KutnaHora"]

# ---- S6a2 driver: julia --project=. src/society.jl --s6a2 [Site ...]   (env S6_SEEDS=20, S6_OUT=out/S6a2)
import .Society: sx, sy, SCALE
function render_s6a2(path, r, yr)
    sn = r.tr.snaps[yr]; ts = r.tr.ts; W = round(Int, 2HALF*SCALE); io = IOBuffer(); N = Traffic.N; CS = Traffic.CS
    println(io, """<svg xmlns="http://www.w3.org/2000/svg" width="$W" height="$W" viewBox="0 0 $W $W"><rect width="$W" height="$W" fill="#fff"/>""")
    for (i, p) in enumerate(r.tr.parcels)
        col = p.role == :water ? "#cfe3f5" : sn.hh[i] > 0 ? "#d9a679" : p.role == :lord ? "#e6bcbb" : p.role == :church ? "#c9bddb" : p.role == :commons ? "#cfe0b0" : "#f1e7c3"
        println(io, """<polygon points="$(join(("$(sx(q[1])),$(sy(q[2]))" for q in p.poly), " "))" fill="$col" stroke="$(i in sn.cut ? "#f60" : "#0003")" stroke-width="$(i in sn.cut ? 1.4 : 0.3)"/>""")
    end
    for i in 1:N, j in 1:N
        Traffic.Society.wetat(ts.W.M, Traffic.cx(i), Traffic.cx(j)) && println(io, """<rect x="$(sx(Traffic.cx(i)-4))" y="$(sy(Traffic.cx(j)+4))" width="4.9" height="4.9" fill="#8fb8de" fill-opacity="0.8"/>""")
    end
    for i in 1:N, j in 1:N
        sn.R[i, j] || continue
        for (dx, dy) in ((1,0),(0,1),(1,1),(1,-1))
            a = i+dx; b = j+dy; (1 <= a <= N && 1 <= b <= N && sn.R[a, b]) || continue
            println(io, """<line x1="$(sx(Traffic.cx(i)))" y1="$(sy(Traffic.cx(j)))" x2="$(sx(Traffic.cx(a)))" y2="$(sy(Traffic.cx(b)))" stroke="#111" stroke-width="$(round(1.0 + 1.6*min(1.0, sn.T[i, j]/12), digits=1))" stroke-linecap="round"/>""")
        end
    end
    for (p, _, _) in r.tr.s.crossings; println(io, """<rect x="$(sx(p[1])-3)" y="$(sy(p[2])-3)" width="6" height="6" fill="#fff" stroke="#d00" stroke-width="1.2"/>"""); end
    for (e, _) in r.tr.s.entries; println(io, """<polygon points="$(sx(e[1])),$(sy(e[2])-7) $(sx(e[1])-6),$(sy(e[2])+5) $(sx(e[1])+6),$(sy(e[2])+5)" fill="#000"/>"""); end
    println(io, """<circle cx="$(sx(r.mkt[1]))" cy="$(sy(r.mkt[2]))" r="6" fill="#f90" stroke="#000"/><text x="8" y="16" font-family="sans-serif" font-size="13">$(r.name) $(yr) seed $(r.tr.ts.seed)  (tan = households, orange outline = cut by a later route)</text></svg>""")
    write(path, take!(io))
end
function s6a2_main(sites)
    out = joinpath(@__DIR__, "..", get(ENV, "S6_OUT", "out/S6a2")); mkpath(out); ns = parse(Int, get(ENV, "S6_SEEDS", "20")); t0 = time()
    open(joinpath(out, "gens.tsv"), "w") do g; open(joinpath(out, "summary.tsv"), "w") do sm; open(joinpath(out, "cuts.tsv"), "w") do cu
        println(g, "site\tseed\tyear\troute_internal_m\troute_interentry_m\tjunctions\tconnected\tcuts\tnew_cells")
        println(sm, "site\tseed\tall_connected\tint1300\text1300\tint1850\text1850\tjunc1300\tjunc1850\tpersist_exact\tpersist_2cells\tcuts_total\tcut_parcels\tmax_field_cuts\toff_ec_placed\toff_ec1300\toff_ec1500\toff_ec1850")
        println(cu, "site\tseed\tyear\tparcel\tcells")
        for nm in sites, seed in 1:ns
            r = run_site(nm, "/dev/null"; seed=seed, quiet=true); h = r.tr.hist
            for x in h; println(g, join((nm, seed, x.year, x.len_int, x.len_ext, x.junc, x.ok, x.cuts, x.newcells), "\t")); end
            for (y, k, c) in r.tr.cuts; println(cu, join((nm, seed, y, k, c), "\t")); end
            hy(y) = h[findfirst(q -> q.year == y, h)]; pe = Traffic.persist(r.tr.snaps[1300].R, r.tr.snaps[1850].R)
            println(sm, join((nm, seed, all(x -> x.ok, h), hy(1300).len_int, hy(1300).len_ext, hy(1850).len_int, hy(1850).len_ext, hy(1300).junc, hy(1850).junc,
                round(pe[1], digits=3), round(pe[2], digits=3), length(r.tr.cuts), length(Set(c[2] for c in r.tr.cuts)), isempty(r.tr.cuts) ? 0 : maximum(values(Dict(k => count(c -> c[2] == k, r.tr.cuts) for k in Set(c[2] for c in r.tr.cuts)))) , round(r.off_ec, digits=0), round(get(r.moff, 1300, NaN), digits=0), round(get(r.moff, 1500, NaN), digits=0), round(get(r.moff, 1850, NaN), digits=0)), "\t"))
            if seed <= 2; for yr in (1300, 1850); render_s6a2(joinpath(out, "$(nm)-s$(seed)-$(yr).svg"), r, yr); end; end
            flush(g); flush(sm)
        end
    end; end; end
    println("done in ", round(time() - t0, digits=1), " s")
end
function render_s6b1(path, r, yr)   # the S6a2 render with the era's market (orange), manor (red cross) and church seat (purple square)
    sn = r.tr.snaps[yr]; render_s6a2(path, (name=r.name, mkt=sn.mp, tr=r.tr), yr)
    t = read(path, String); mx, my = sx(sn.manor[1]), sy(sn.manor[2]); cx_, cy_ = sx(sn.csite[1]), sy(sn.csite[2])
    t = replace(t, "</svg>" => """<path d="M$(mx-7),$(my) h14 M$(mx),$(my-7) v14" stroke="#c00" stroke-width="3"/><rect x="$(cx_-5)" y="$(cy_-5)" width="10" height="10" fill="#80c" stroke="#fff"/></svg>""")
    write(path, t)
end
function s6b1_main(sites)
    out = joinpath(@__DIR__, "..", get(ENV, "S6_OUT", "out/S6b1")); mkpath(out); ns = parse(Int, get(ENV, "S6_SEEDS", "20")); t0 = time()
    open(joinpath(out, "choices.tsv"), "w") do ch; open(joinpath(out, "moves.tsv"), "w") do mv; open(joinpath(out, "summary.tsv"), "w") do sm
        println(ch, "site\tseed\tactor\tchoice\tutilities")
        println(mv, "site\tseed\tyear\tfrom\tto\tcurrent_value\tpeak_value\tstep_m\tto_offset_origin_m")
        println(sm, "site\tseed\tall_connected\tmkt_placed_off\tmkt1300_off\tmkt1500_off\tmkt1850_off\tmoves\tlord_off\tchurch_off\tlord_church_m\tint1300\tint1850\tjunc1850")
        for nm in sites, seed in 1:ns
            r = run_site(nm, "/dev/null"; seed=seed, quiet=true); h = r.tr.hist
            for c in r.choices; println(ch, nm, "\t", seed, "\t", c); end
            for m in r.mlog; println(mv, nm, "\t", seed, "\t", m); end
            hy(y) = h[findfirst(q -> q.year == y, h)]; m0 = r.mseq[1]
            println(sm, join((nm, seed, all(x -> x.ok, h), round(hypot(m0[2]+r.bc[1], m0[3]+r.bc[2]), digits=0), round(r.moff[1300], digits=0), round(r.moff[1500], digits=0), round(r.moff[1850], digits=0), length(r.mlog),
                round(hypot(r.manor...), digits=0), round(hypot(r.csite...), digits=0), round(hypot(r.manor[1]-r.csite[1], r.manor[2]-r.csite[2]), digits=0), hy(1300).len_int, hy(1850).len_int, hy(1850).junc), "\t"))
            if seed <= 2; for yr in (1300, 1850); render_s6b1(joinpath(out, "$(nm)-s$(seed)-$(yr).svg"), r, yr); end; end
            flush(sm)
        end
    end; end; end
    println("done in ", round(time() - t0, digits=1), " s")
end
if abspath(PROGRAM_FILE) == (@__FILE__)
    if !isempty(ARGS) && ARGS[1] == "--s6b1"; s6b1_main(length(ARGS) > 1 ? ARGS[2:end] : ["Ludlow", "Prachatice"])
    elseif !isempty(ARGS) && ARGS[1] == "--s6a2"; s6a2_main(length(ARGS) > 1 ? ARGS[2:end] : ["Ludlow", "Prachatice"]); else main(isempty(ARGS) ? SITES : ARGS); end
end

# ---- S6b2 driver: julia --project=. -e 'include("src/society.jl"); s6b2_main(["Ludlow", ...])'  (env S_OUT default out/S6b2, S_SEEDS 10; 4 workers)
function s6b2_job(nm, seed)
    r = run_site(nm, "", seed=seed, quiet=true)
    (nm=nm, seed=seed, sw=switch_state(), c=compact(r), vshare=r.vshare, nmoves=length(r.mlog), moff=r.moff, mkt=r.mkt, bc=r.bc, manor=r.manor, csite=r.csite, t=r.t)
end
function s6b2_main(sites)
    root = normpath(joinpath(@__DIR__, "..")); out = joinpath(root, get(ENV, "S_OUT", "out/S6b2")); mkpath(out); ns = parse(Int, get(ENV, "S_SEEDS", "10")); t0 = time()
    if nprocs() == 1
        addprocs(4; exeflags = `--project=$root`)
        @everywhere workers() include(joinpath($root, "src", "society.jl"))
    end
    res = pmap(j -> s6b2_job(j[1], j[2]), [(nm, s) for nm in sites for s in 1:ns]; retry_delays=[])
    nulls = Dict(nm => site_nulls(nm) for nm in sites); rows = []
    for nm in sites; push!(rows, gate2_site(nm, [x.c for x in res if x.nm == nm], nulls[nm])); end
    open(joinpath(out, "gate_" * get(ENV, "S_TAG", "batch") * ".tsv"), "w") do io; gate2_table(io, rows); end
    open(joinpath(out, "report_" * get(ENV, "S_TAG", "batch") * ".tsv"), "w") do io
        println(io, "site\tseed\tmarket_off_placed\tmarket_off_1850\tmoves\tlord_off\tchurch_off\tview_top1_1650\t1750\t1850\t1930\tview_all_1750\t1850\t1930\tsec")
        for x in res
            vs(y, f) = haskey(x.vshare, y) ? round(getfield(x.vshare[y], f), digits=3) : "NA"
            println(io, join((x.nm, x.seed, round(hypot(x.mkt[1]+x.bc[1], x.mkt[2]+x.bc[2]), digits=0), round(get(x.moff, 1850, NaN), digits=0), x.nmoves, round(hypot(x.manor[1]+x.bc[1], x.manor[2]+x.bc[2]), digits=0), round(hypot(x.csite[1]+x.bc[1], x.csite[2]+x.bc[2]), digits=0),
                vs(1650,:top1), vs(1750,:top1), vs(1850,:top1), vs(1930,:top1), vs(1750,:topall), vs(1850,:topall), vs(1930,:topall), round(x.t, digits=1)), "\t"))
        end
    end
    open(joinpath(out, "mkt_" * get(ENV, "S_TAG", "batch") * ".tsv"), "w") do io   # S9c: sim-frame market position per seed
        println(io, "site\tseed\tx\ty\tbcx\tbcy"); for x in res; println(io, join((x.nm, x.seed, round(x.mkt[1], digits=1), round(x.mkt[2], digits=1), x.bc[1], x.bc[2]), "\t")); end
    end
    println("done ", round(time()-t0, digits=1), " s")
end
