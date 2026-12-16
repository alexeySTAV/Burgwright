# S1: stage 1 society loop on the S0b world. Run: julia --project=. src/society.jl [Site ...]
using Pkg; Pkg.activate(joinpath(@__DIR__, ".."))
isdefined(Main, :Society) || include(joinpath(@__DIR__, "Society.jl"))
using SHA
Main.Society.include(joinpath(@__DIR__, "drivers.jl")); Main.Society.include(joinpath(@__DIR__, "landvalue.jl"))
using .Society
import .Society: ffac, inring, segdist, Pt, HALF, load_site, build_mask, build_net, synth, pcent, rnd, SITES, SITEDIR, BOHEMIAN, DRIVERS, pv, popdrv, band_shares,
    dens_max, thr_urban, interp, apport, build_graph, choose_market, route_samples, parcel_geo, landvalue, dijk, nearestv, trend, shockf, mix64
using JSON3

# S2 market rule: choose_market (landvalue.jl) plus a centrality term (market in the middle of the entry fan, not at a junction on the rim)
function choose_market2(g, s, net, manor, seed, skey, ec)
    mkt0, ev = choose_market(g, s, net, manor, seed, skey)   # S1 rule, only for ev
    ev = [nearestv(g, e[1]) for e in s.entries]; betw = zeros(length(g.V))
    for (k, a) in enumerate(ev)
        _, pr = dijk(g, a)
        for b in ev[k+1:end]; v = b; while v != 0 && v != a; betw[v] += 1; v = pr[v]; end; betw[a] += 1; end
    end
    mb = max(maximum(betw), 1.0); brid = [((P[1][1]+P[end][1])/2, (P[1][2]+P[end][2])/2) for (P, br) in zip(net.polys, net.isbridge) if br]
    m = pv("market","edge_margin"); best = 0; bs = -Inf
    for v in sort(eachindex(g.V) |> collect)
        p = g.V[v]; length(g.adj[v]) >= 2 || continue
        (abs(p[1]) < HALF - m && abs(p[2]) < HALF - m) || continue
        dm = hypot(p[1]-manor[1], p[2]-manor[2]); dc = isempty(brid) ? 1e4 : minimum(hypot(p[1]-b[1], p[2]-b[2]) for b in brid)
        sc = pv("market","w_betw")*betw[v]/mb + pv("market","w_deg")*max(length(g.adj[v])-2, 0) + pv("market","w_manor")*exp(-dm/300) +
             pv("market","w_cross")*exp(-dc/150) + pv("market","w_cent")*exp(-hypot(p[1]-ec[1], p[2]-ec[2])/pv("market","cent_len")) + pv("market","w_noise")*rnd(seed, 6, skey, 0, v)
        sc > bs && (bs = sc; best = v)
    end
    best, ev
end
const BN = ["top", "upper-mid", "mid", "lower-mid", "poor"]
sitekey(nm) = (k = UInt64(0xcbf29ce484222325); for ch in codeunits(nm); k = mix64(k ⊻ UInt64(ch)); end; k)

function run_site(nm, outroot; seed=1, tag="")
    t0 = time(); skey = sitekey(nm)
    s = load_site(joinpath(SITEDIR, nm * ".json")); M = build_mask(s); bo = nm in BOHEMIAN
    net = build_net(s, M, seed); parcels, ec, manor = synth(s, M, seed, bo, net)
    d = DRIVERS[nm]; n = length(parcels)
    meta = JSON3.read(read(joinpath(SITEDIR, nm * ".json"), String))
    bext = Float64(meta.built_extent_1930.area_m2)
    # parameters read once
    bsz = Float64.(pv("bands","size")); btg = Float64.(pv("bands","target")); sig = pv("bands","sigma")
    cl = Float64.(pv("bands","cent_len")); fq = Float64.(pv("bands","front_pow")); minr = pv("density","min_ratio"); gcap = pv("density","garden_cap"); occ = pv("density","occupancy")
    chunk = pv("conversion","chunk_m2"); spread = pv("landvalue","willing_spread")
    dis = bo ? pv("conversion","dissolution_boh") : pv("conversion","dissolution_eng")
    encl = d.enclosure == 0 ? (bo ? pv("conversion","commons_boh") : 9999) : d.enclosure + round(Int, (2rnd(seed, 8, skey, 0, 1) - 1) * pv("conversion","enclosure_spread"))
    revsteps = pv("conversion","revert_steps"); reach = pv("uses","water_reach_m"); nbonus = pv("landvalue","bonus_lord_planned")
    # world
    g = build_graph(net); mkt, ev = choose_market2(g, s, net, manor, seed, skey, ec); mp = g.V[mkt]
    S, rd = route_samples(g, s, mkt, ev); pg = parcel_geo(s, parcels, S)
    area = [p.area for p in parcels]; wet = [p.wet for p in parcels]
    elig = [pg[i].elig for i in 1:n]
    # S2 frontage band: nearest-route distance of grid points inside each parcel (15 m grid)
    ptd = [begin
        poly = parcels[i].poly; xs = [q[1] for q in poly]; ys = [q[2] for q in poly]; dv = Float64[]
        for x in minimum(xs)+7.5:15:maximum(xs), y in minimum(ys)+7.5:15:maximum(ys)
            inring(poly, x, y) && push!(dv, minimum(hypot(q[1]-x, q[2]-y) for (q, _, _) in S))
        end
        isempty(dv) ? [hypot(pg[i].c[1]-S[1][1][1], pg[i].c[2]-S[1][1][2])] : dv end for i in 1:n]
    depthy = pv("conversion","depth_years"); depthm = pv("conversion","depth_m")
    fcapv(i, y) = (dd = interp(depthy, depthm, y); count(<=(dd), ptd[i]) / length(ptd[i]))
    special = fill(:none, n)
    church = sort([i for i in 1:n if parcels[i].role == :church], by = i -> (hypot(pg[i].c[1]-mp[1], pg[i].c[2]-mp[2]), i))
    isempty(church) || (special[church[1]] = :institution)
    d.castle && let lords = [i for i in 1:n if parcels[i].role == :lord]
        isempty(lords) || (special[argmin([hypot(pg[i].c[1]-manor[1], pg[i].c[2]-manor[2]) for i in lords]) |> j -> lords[j]] = :castle)
    end
    brid = [((P[1][1]+P[end][1])/2, (P[1][2]+P[end][2])/2) for (P, br) in zip(net.polys, net.isbridge) if br]
    node2 = bo && !isempty(church) ? pg[church[1]].c : (isempty(brid) ? mp : brid[argmin([hypot(b[1]-mp[1], b[2]-mp[2]) for b in brid])])
    cs = [v for v in eachindex(g.V) if isfinite(rd[v]) && 250 <= rd[v] <= 700]
    stv = isempty(cs) ? mkt : cs[argmin([abs(rd[v]-450) for v in cs])]; station = g.V[stv]
    w = [1 + spread*(2rnd(seed, 5, parcels[i].key, 0, 1) - 1) for i in 1:n]
    lv0 = [landvalue(pg[i], node2, nothing) for i in 1:n]; lv1 = [landvalue(pg[i], node2, station) for i in 1:n]
    function lvr_of(lv)
        v = sort(lv[elig]); lo = v[max(1, round(Int, 0.1*length(v)))]; hi = v[min(length(v), round(Int, 0.97*length(v)))]
        [clamp((x - lo)/max(hi - lo, 1e-9), 0.0, 1.0) for x in lv]
    end
    lvr0 = lvr_of(lv0); lvr1 = lvr_of(lv1)
    uphi = zeros(n); gphi = zeros(n); emptyc = zeros(Int, n); hh = zeros(Int, n, 5)
    use = fill(:field, n)
    baseuse(i) = special[i] != :none ? special[i] : parcels[i].role == :peasant ? :field : parcels[i].role == :lord ? :demesne : parcels[i].role == :church ? :glebe : parcels[i].role
    ops = String[]; hist = NamedTuple[]
    found = d.anchors[1][1]
    snaps = Set(pv("time","snapshots")); years = collect(pv("time","start"):pv("time","step"):1925); push!(years, pv("time","final"))
    outdir = joinpath(outroot, nm * tag); mkpath(outdir)
    rent = (NaN, NaN); placed = false; nonneg = true; devmax = 0.0
    for y in years
        P = popdrv(d, y)
        railway = y >= d.railway; lv = railway ? lv1 : lv0; lvr = railway ? lvr1 : lvr0
        if P <= 0
            use .= [baseuse(i) for i in 1:n]
            if y in snaps; write_snap(outdir, nm, y, seed, parcels, use, hh, uphi, gphi, area, pg, bsz, mp, 0.0, 0, 0, 0, zeros(5)); render_era(joinpath(outdir, "$(y).svg"), nm, y, s, parcels, use, hh, uphi, gphi, zeros(n), net, mp, station, 0.0, 100.0); end
            push!(hist, (year=y, P=0.0, H=0, inbox=0.0, over=0, urban=0.0, garden=0.0, top150=NaN)); continue
        end
        sh = band_shares(d, y, P); m = sum(sh .* bsz); H = max(1, round(Int, P/m))
        if !placed
            placed = true
            push!(ops, join((y, "-", "market placed", "sim choice: betweenness+manor+quay score; route node ($(round(mp[1],digits=1)),$(round(mp[2],digits=1)))"), "\t"))
            push!(ops, join((y, "-", "station site", "railway node 250-700 m of route distance (used from $(d.railway))"), "\t"))
            !isempty(church) && push!(ops, join((y, church[1], "institution", "parish church / minster precinct nearest the market"), "\t"))
        end
        fc = [fcapv(i, y) for i in 1:n]
        dm = dens_max(y); thr = thr_urban(y)
        dens = [dm*(minr + (1-minr)*lvr[i]) for i in 1:n]
        capf(i) = area[i]/1e4*(1-wet[i])*dens[i]*(uphi[i] + gcap*gphi[i])/m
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
        # bands
        nb = apport(Hbox, sh, fill(Hbox, 5)); hh .= 0; remc = copy(k)
        lveff = [(i in nox || i in ind) ? 0.0 : lvr[i] for i in 1:n]
        for b in 1:5
            wts = [exp(-(lveff[i] - btg[b])^2/(2sig^2))*exp(-(i in nox || i in ind ? 1e4 : pg[i].nd)/cl[b])*remc[i] for i in 1:n]
            wts .*= [ffac(pg[i].fclass)^fq[b] for i in 1:n]
            x = apport(nb[b], wts, remc); for i in 1:n; hh[i,b] = x[i]; remc[i] -= x[i]; end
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
        persons = sum(hh[i,b]*bsz[b] for i in 1:n, b in 1:5); allp = persons + over*m
        devmax = max(devmax, abs(allp - P)/P); (any(<(0), hh) || any(isnan, hh) || over < 0) && (nonneg = false)
        near = [i for i in 1:n if sum(hh[i,:]) > 0 && (inring(parcels[i].poly, mp[1], mp[2]) || minimum(segdist(mp, parcels[i].poly[j], parcels[i].poly[j % length(parcels[i].poly) + 1]) for j in eachindex(parcels[i].poly)) <= 150)]
        tot = sum(hh[i,:] |> sum for i in near; init=0); top150 = tot > 0 ? sum(hh[i,1] for i in near)/tot : NaN
        urbA = sum(area[i]*uphi[i] for i in 1:n); gA = sum(area[i]*gphi[i] for i in 1:n)
        push!(hist, (year=y, P=P, H=H, inbox=persons, over=over, urban=urbA, garden=gA, top150=top150, hhsum=sum(hh)+over))
        if y == 1350; lvu = sort([lv[i] for i in 1:n if sum(hh[i,:]) > 0]); length(lvu) > 4 && (rent = (lvu[end]/lvu[1], lvu[max(1,round(Int,0.95*end))]/lvu[max(1,round(Int,0.05*end))])); end
        if y in snaps; write_snap(outdir, nm, y, seed, parcels, use, hh, uphi, gphi, area, pg, bsz, mp, P, H, Hbox, over, sh); render_era(joinpath(outdir, "$(y).svg"), nm, y, s, parcels, use, hh, uphi, gphi, fc, net, mp, station, interp(depthy, depthm, y), dens_max(y)); end
    end
    open(joinpath(outdir, "ops.tsv"), "w") do io; println(io, "year\tparcel\top\ttrigger"); foreach(o -> println(io, o), ops); end
    h(y) = hist[findfirst(x -> x.year == y, hist)]
    (name=nm, mkt=mp, off_origin=hypot(mp...), off_ec=hypot(mp[1]-ec[1], mp[2]-ec[2]), bext=bext, hist=hist, rent=rent, ok=nonneg, devmax=devmax, nops=length(ops), t=time()-t0, anchors=d.anchors)
end

function write_snap(dir, nm, y, seed, parcels, use, hh, uphi, gphi, area, pg, bsz, mp, P, H, Hbox, over, sh)
    rec = [(id=p.id, owner=String(p.role), use=String(use[i]), households=Int.(hh[i,:]), persons=round(sum(hh[i,b]*bsz[b] for b in 1:5), digits=1),
            persons_per_ha=round(sum(hh[i,b]*bsz[b] for b in 1:5)/(area[i]/1e4), digits=1), urban_frac=round(uphi[i], digits=3), garden_frac=round(gphi[i], digits=3),
            area_m2=round(area[i], digits=1), dwater=round(pg[i].dwater, digits=1), cx=round(pg[i].c[1], digits=1), cy=round(pg[i].c[2], digits=1)) for (i, p) in enumerate(parcels)]
    obj = (site=nm, year=y, seed=seed, params_sha1=bytes2hex(sha1(read(joinpath(@__DIR__, "..", "params.toml")))), band_order=BN, market=(x=round(mp[1],digits=1), y=round(mp[2],digits=1)),
           population_driver=round(P, digits=1), households_driver=H, households_in_box=Hbox, households_outside_box=over, band_shares=round.(sh, digits=4), parcels=rec)
    open(joinpath(dir, "$(y).json"), "w") do io; JSON3.write(io, obj); end
end

include(joinpath(@__DIR__, "sheet.jl")); include(joinpath(@__DIR__, "measures.jl"))

function main(sites)
    outroot = joinpath(@__DIR__, "..", "out", "S2"); mkpath(outroot); res = []
    for nm in sites; r = run_site(nm, outroot); push!(res, r); println(nm, " ", round(r.t, digits=1), " s ok=", r.ok, " dev=", round(r.devmax*100, digits=2), "% mkt=", round.(r.mkt, digits=0)); flush(stdout); end
    if isempty(ARGS) || length(ARGS) == length(SITES)
        for nm in STRIP, sd in (2, 3); run_site(nm, outroot; seed=sd, tag="_s$(sd)"); end
    end
    open(joinpath(outroot, "report.tsv"), "w") do io
        println(io, "site\tmkt_x\tmkt_y\toff_origin_m\toff_entries_centroid_m\tbuilt_extent_1930_m2\turban_1850_m2\turban+garden_1850_m2\turban_1930_m2\turban+garden_1930_m2\tratio_1850\tratio_1930\tinbox_persons_1930\toutside_persons_1930\tnonneg_ok\tmax_pop_dev_pct\tops")
        for r in res
            h(y) = r.hist[findfirst(x -> x.year == y, r.hist)]
            println(io, join((r.name, round(r.mkt[1], digits=0), round(r.mkt[2], digits=0), round(r.off_origin, digits=0), round(r.off_ec, digits=0), round(r.bext, digits=0),
                round(h(1850).urban, digits=0), round(h(1850).urban + h(1850).garden, digits=0), round(h(1930).urban, digits=0), round(h(1930).urban + h(1930).garden, digits=0),
                round(h(1850).urban/r.bext, digits=2), round(h(1930).urban/r.bext, digits=2), round(h(1930).inbox, digits=0), round(h(1930).over * 4.2, digits=0), r.ok, round(r.devmax*100, digits=2), r.nops), "\t"))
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
    measures(outroot, res); sheet_main(outroot)
end
const STRIP = ["Ludlow", "Shrewsbury", "Tabor", "KutnaHora"]
if abspath(PROGRAM_FILE) == (@__FILE__); main(isempty(ARGS) ? SITES : ARGS); end
