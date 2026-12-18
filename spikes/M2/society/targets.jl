# S10g: calibration targets measured in the sim (amendment 54). Never reads the origin, built_extent_* or src/gate.jl output (leakage rule):
# it reads only the sim's own outputs (hist, mkt, manor, nrec, MLOG.band) and the DEM/water mask at the sim's market.
# usage: timeout 590 julia --project=. targets.jl run TAG i0:i1     jobs i0..i1 of plan(TAG) -> out/S10g/runs/TAG_i0.tsv
#        julia --project=. targets.jl report                         aggregates out/S10g/runs/*.tsv -> out/S10g/targets.tsv, free.tsv
using Statistics, TOML, Distributed
const OUT = (o = get(ENV, "S10G_OUT", "out/S10g"); isabspath(o) ? o : joinpath(@__DIR__, o))   # S10m2b: fresh out dir per CI rerun (report read stale committed runs/*.tsv, first row wins)
const DEV = ["CeskyKrumlov","KutnaHora","Ludlow","Prachatice","Salisbury","Shrewsbury","Stamford","SteinamRhein","Tabor","Totnes","York"]
const TRIO = ["Ludlow","Prachatice","SteinamRhein"]
# constants not swept, with the reason (world constants, driver tables, numerical window sizes)
const NOSWEEP = Dict("bands.shares_eng"=>"world constant [I] band shares (cal-2)", "conversion.commons_boh"=>"driver date", "conversion.enclosure_eng"=>"driver date",
    "conversion.enclosure_spread"=>"driver date spread", "shocks.plague_eng_1349"=>"world [F] shock", "shocks.plague_later_eng"=>"world [F] shock",
    "hinterland.dens_eng"=>"world [S] density table", "hinterland.rural_share"=>"world [I] share table", "money.income"=>"world [proxy] King 1688 incomes (real terms)",
    "money.real_idx"=>"flat index, scale-invariant (rent and cost scale together)", "view.nrays"=>"numerical (azimuth count)", "traffic.warmup"=>"numerical (warm-up count)",
    "trade.win_cells"=>"numerical (window size)", "actors.peak_cells"=>"numerical (window size)")
const EXTRA = ["agglo.w_agg", "density.max"]      # ledger constants tagged [I] but listed in the stand-in ledger
const LEDGER = Set(["density.max","density.min_ratio","density.garden_cap","agglo.w_agg","flood.c_trade","flood.c_route","founding.w_rev","founding.reach_len","founding.n_seats","money.floor_b","money.q_b"])
const CLAMP = Dict("decay"=>0.99, "hard"=>0.99, "occupancy"=>1.0, "thr_urban"=>1.0, "commercial"=>1.0, "elev_floor"=>1.0)
function constants()
    P = TOML.parsefile(joinpath(@__DIR__, "params.toml")); L = Tuple{String,String,String,Any}[]
    for sec in sort(collect(keys(P))), k in sort(collect(keys(P[sec])))
        e = P[sec][k]; v = e["v"]; t = e["tag"]; id = sec * "." * k
        (v isa Bool || v isa String || (v isa Vector && !isempty(v) && v[1] isa String)) && continue
        occursin(r"years|knots|snapshots", k) && continue
        cls = id in LEDGER ? "ledger" : occursin("to be calibrated", t) || occursin("cal-S10h", t) ? "to-be-calibrated" : occursin("by eye", t) || sec == "traffic" && occursin("proxy", t) ? "by-eye" : occursin("proxy", t) ? "proxy" : ""
        (cls == "" && !(id in EXTRA)) && continue
        push!(L, (id, cls == "" ? "ledger" : cls, t, v))
    end
    L
end
# plan: 1..3 trio baseline seed 1 (index 1-3); then each swept constant x (0.5, 1.5) x trio, seed 1
function plan()
    J = String[]; for nm in TRIO; push!(J, "$nm:1:"); end
    for (id, cls, t, v) in constants(), f in (0.5, 1.5), nm in TRIO
        haskey(NOSWEEP, id) || push!(J, "$nm:1:$id*$f")
    end
    J
end
scale(v::Number, f, key) = (x = v * f; haskey(CLAMP, key) ? min(x, CLAMP[key]) : (v isa Integer ? max(1, round(Int, x)) : x))
scale(v::Vector, f, key) = [scale(x isa Integer ? Float64(x) : x, f, key) for x in v]
if !isempty(ARGS) && ARGS[1] == "run"
    include(joinpath(@__DIR__, "run_s7.jl"))
    @everywhere begin
        using Statistics
        function tjob(spec)
            nm, sd, ov = split(spec, ":"; limit = 3); seed = parse(Int, sd); S = Main.Society; P = S.PARAMS; bo = nm in S.BOHEMIAN
            for k in ("nuclei_lv","nuclei_hh","hinterland","old_core"); P[k]["on"]["v"] = true; end
            P["money"]["bind"]["v"] = true; S.empty_mlog!()
            origs = Tuple{String,String,Any}[]   # S10h1: ov = ";"-separated `sec.key*f` (whole constant) or `sec.key#j*f` (band j of every row of a nested table, e.g. money.q_b#2*1.1)
            if !isempty(ov)
                sc(v::Number, f, key) = (x = v * f; key in ("decay","hard","occupancy","thr_urban","commercial","elev_floor") ? min(x, key == "decay" || key == "hard" ? 0.99 : 1.0) : (v isa Integer ? max(1, round(Int, x)) : x))
                sc(v::Vector, f, key) = [sc(x isa Integer ? Float64(x) : x, f, key) for x in v]
                for o in split(ov, ";")
                    id, f = split(o, "*"); band = 0
                    if occursin("#", id); id, bs = split(id, "#"); band = parse(Int, bs); end
                    sec, key = split(id, "."); orig = deepcopy(P[sec][key]["v"]); push!(origs, (String(sec), String(key), orig))
                    P[sec][key]["v"] = band == 0 ? sc(orig, parse(Float64, f), key) : [(r = Float64.(row); r[band] *= parse(Float64, f); r) for row in orig]
                end
            end
            R = NamedTuple[]
            try
                r = Main.run_site(nm, "", seed = seed, quiet = true)
                pv = S.pv; bsz = Float64.(pv("bands","size")); rows = Tuple{String,String,Float64,Float64,Float64}[]   # (target, key, value, lo, hi); lo>hi = info only
                d = S.DRIVERS[nm]; add(t, k, v, lo, hi) = push!(rows, (t, k, v, lo, hi))
                # T1 gross persons/ha of urban fabric (inbox persons / urban ha) by era
                for h in r.hist
                    (h.urban > 0 && h.year in (1150,1250,1350,1450,1550,1650,1750,1850,1930)) || continue
                    dn = h.inbox / (h.urban / 1e4)
                    lo, hi = h.year <= 1450 ? (75.0, 250.0) : h.year <= 1650 ? (bo && h.year == 1550 ? (115.0, 140.0) : (75.0, 200.0)) : h.year == 1850 && bo ? (170.0, 320.0) : (1.0, 0.0)
                    add("persons_per_ha", string(h.year), dn, lo, hi)
                end
                # T2 housing share of budget by band, 1850 (England sources; bands not separable: one range)
                for l in S.MLOG.band
                    c = split(l, "\t"); (c[3] == "1850" && c[8] != "NA") && add("housing_share_1850", "b" * c[4], parse(Float64, c[8]), 0.08, 0.15)
                end
                # T3 nuclei persons (castle part = nrec persons minus the parish clergy household persons); castle sites only
                nsh = Float64.(pv("nuclei_hh","band_share"))
                for (y, ch, lo, hi) in ((1350, pv("nuclei_hh","clergy_pre"), nm in pv("nuclei_hh","large_sites") ? 50.0 : 10.0, nm in pv("nuclei_hh","large_sites") ? 200.0 : 30.0), (1850, pv("nuclei_hh","clergy_post"), bo ? 10.0 : 2.0, bo ? 30.0 : 12.0))
                    haskey(r.nrec, y) || continue
                    d.castle && add("castle_persons", string(y), r.nrec[y].persons - (bsz[2] + (ch - 1) * bsz[3]), lo, hi)
                end
                # T5 market height above the nearest water (river towns), at the sim's market; T6 castle-to-market distance at planted sites
                s = S.load_site(joinpath(S.SITEDIR, nm * ".json")); M = S.build_mask(s); dem = S.load_dem(nm)
                if !isempty(s.rivers)
                    h0 = S.height(dem, r.mkt[1], r.mkt[2]); hv = NaN
                    for rr in 15.0:15.0:600.0, k in 0:23; a = k*pi/12; q = (r.mkt[1]+rr*cos(a), r.mkt[2]+rr*sin(a)); S.wetat(M, q[1], q[2]) && (hv = h0 - S.height(dem, q[1], q[2]); break); isnan(hv) || break; end
                    isnan(hv) || add("market_height_m", "river", hv, -3.8, 46.4)
                end
                fk, _ = S.founding_of(nm)
                lay = fk == :planted_lord   # S10g3: scored only for a lay lord with a castle seat; bishop/church-founded planted towns (Salisbury) and organic sites report info
                add("castle_market_m", lay ? "planted" : fk == :organic ? "organic(info)" : "planted(info)", hypot(r.mkt[1]-r.manor[1], r.mkt[2]-r.manor[2]), lay ? 97.0 : 1.0, lay ? 685.0 : 0.0)
                # T7 population vs anchors: sim hist P at the anchor year nearest a 25-y step, within 10 % ([I] tolerance); devmax and in-box share of the 1930 population
                for (ay, ap) in d.anchors
                    ay % 25 == 0 || continue; i = findfirst(h -> h.year == ay, r.hist); i === nothing && continue
                    add("population_vs_anchor", string(ay), abs(r.hist[i].P - ap) / ap, 0.0, 0.10)
                end
                add("population_devmax", "all", r.devmax, 0.0, 0.05)
                hz = r.hist[end]; add("inbox_share_1930", "all", hz.inbox / hz.P, 0.95, 1.0)
                R = [(site = nm, seed = seed, ov = ov, t = a, k = b, v = c, lo = lo, hi = hi) for (a, b, c, lo, hi) in rows]
            finally
                for (sec, key, orig) in reverse(origs); P[sec][key]["v"] = orig; end
            end
            R
        end
    end
    tag = ARGS[2]; i0 = 0; J = String[]; if ARGS[3] == "jobs"; J = String.(split(ARGS[4], ",")); else; i0, i1 = parse.(Int, split(ARGS[3], ":")); J = plan()[i0:min(i1, end)]; end; t0 = time()
    res = pmap(tjob, J; retry_delays = [])
    mkpath(joinpath(OUT, "runs"))
    open(joinpath(OUT, "runs", "$(tag)_$(i0).tsv"), "w") do io
        for (j, rs) in zip(J, res)
            rs isa Vector || (println(io, "ERR\t", j, "\t", first(string(rs), 120)); continue)
            for x in rs; println(io, join((x.site, x.seed, x.ov, x.t, x.k, round(x.v, digits = 4), x.lo, x.hi), "\t")); end
        end
    end
    println("done ", length(J), " jobs ", round((time() - t0) / 60, digits = 2), " min")
elseif !isempty(ARGS) && ARGS[1] == "report"
    rows = []; errs = String[]
    for f in sort(readdir(joinpath(OUT, "runs"))), l in readlines(joinpath(OUT, "runs", f))
        c = split(l, "\t"); c[1] == "ERR" ? push!(errs, join(c, " ")) : push!(rows, (site = c[1], seed = parse(Int, c[2]), ov = c[3], t = c[4], k = c[5], v = parse(Float64, c[6]), lo = parse(Float64, c[7]), hi = parse(Float64, c[8])))
    end
    stat(r) = r.lo > r.hi ? "info" : (r.lo <= r.v <= r.hi ? "in" : "out")
    base = unique(r -> (r.site, r.seed, r.t, r.k), [r for r in rows if r.ov == ""])   # trio seed 1 appears in sweep baseline and dev run: count once
    open(joinpath(OUT, "targets.tsv"), "w") do io
        println(io, "site\tseed\ttarget\tkey\tvalue\tlo\thi\tstatus")
        for r in sort(base, by = r -> (r.site, r.seed, r.t, r.k)); println(io, join((r.site, r.seed, r.t, r.k, r.v, r.lo, r.hi, stat(r)), "\t")); end
        println(io, "# SUMMARY target\tn\tin\tout\tinfo\tmedian value")
        for t in unique(r.t for r in sort(base, by = r -> r.t))
            q = [r for r in base if r.t == t]; st = stat.(q)
            println(io, "# ", t, "\t", length(q), "\t", count(==("in"), st), "\t", count(==("out"), st), "\t", count(==("info"), st), "\t", round(median(r.v for r in q), digits = 3))
        end
        for (t, why) in (("rural_share_of_turnover", "dropped: no source (S-R4 sec 4)"), ("persons_per_ha_by_town_size", "dropped: no source (S-R4 sec 4)"), ("persons_per_ha_England_1850", "dropped: no source (S-R4 sec 4); measured values above carry status info"),
                         ("close_and_abbey_households", "not measurable: no close or abbey nucleus in the sim (S10d1 has castle and parish clergy only)"), ("market_height_non_river_towns", "n/a: sites without rivers"))
            println(io, "# ", t, "\t", why)
        end
        println(io, "# errors\t", length(errs))
    end
    # sensitivity: per run, scalar metric per target; delta = max over sites of |m(x1.5) - m(x0.5)|, moved if > 10 % of the target's range width
    function metrics(rs)
        g(t, f = r -> true) = [r.v for r in rs if r.t == t && f(r)]; m = Dict{String,Float64}()
        d = [r.v for r in rs if r.t == "persons_per_ha" && parse(Int, r.k) <= 1650]; isempty(d) || (m["persons_per_ha_1150-1650"] = median(d))
        d = g("persons_per_ha", r -> r.k == "1850"); isempty(d) || (m["persons_per_ha_1850"] = d[1])
        d = g("housing_share_1850"); isempty(d) || (m["housing_share_1850"] = mean(d))
        d = g("castle_persons", r -> r.k == "1350"); isempty(d) || (m["castle_persons_1350"] = d[1])
        d = g("market_height_m"); isempty(d) || (m["market_height_m"] = d[1])
        d = g("castle_market_m", r -> r.k == "planted"); isempty(d) || (m["castle_market_m"] = d[1])
        d = g("population_devmax"); isempty(d) || (m["population_devmax"] = d[1])
        m
    end
    width = Dict("persons_per_ha_1150-1650" => 175.0, "persons_per_ha_1850" => 150.0, "housing_share_1850" => 0.07, "castle_persons_1350" => 20.0, "market_height_m" => 50.0, "castle_market_m" => 588.0, "population_devmax" => 0.05)
    byrun = Dict{Tuple{String,String},Vector{Any}}()
    for r in rows; push!(get!(byrun, (r.site, r.ov), Any[]), r); end
    done = Set(ov for (_, ov) in keys(byrun) if ov != "")
    open(joinpath(OUT, "free.tsv"), "w") do io
        println(io, "constant\tclass\tbase\tplausible_lo\tplausible_hi\tswept\tn_targets_moved\ttargets_moved (max |delta| over trio, x1.5 minus x0.5; moved = > 10 % of range width)\ttag")
        L = constants()
        for (id, cls, t, v) in L
            lo = v isa Vector ? "x0.5" : string(round(v * 0.5, sigdigits = 3)); hi = v isa Vector ? "x1.5" : string(round(v * 1.5, sigdigits = 3))
            bs = v isa Vector ? string(round.(Float64.(collect(Iterators.flatten(x isa Vector ? x : [x] for x in v))), sigdigits = 3)) : string(v)
            bs = length(bs) > 40 ? bs[1:40] * "..." : bs
            if haskey(NOSWEEP, id); println(io, join((id, cls, bs, lo, hi, "no: " * NOSWEEP[id], "NA", "NA", first(t, 70)), "\t")); continue; end
            if !(("$(id)*0.5" in done) && ("$(id)*1.5" in done)); println(io, join((id, cls, bs, lo, hi, "pending", "NA", "NA", first(t, 70)), "\t")); continue; end
            mv = Dict{String,Float64}()
            for nm in TRIO
                a = get(byrun, (nm, "$(id)*0.5"), nothing); b = get(byrun, (nm, "$(id)*1.5"), nothing); (a === nothing || b === nothing) && continue
                ma = metrics(a); mb = metrics(b)
                for k in keys(ma); haskey(mb, k) && (mv[k] = max(get(mv, k, 0.0), abs(mb[k] - ma[k]))); end
            end
            moved = [k for k in sort(collect(keys(mv))) if mv[k] > 0.1 * width[k]]
            println(io, join((id, cls, bs, lo, hi, "yes", length(moved), isempty(moved) ? "none" : join(("$k(d=$(round(mv[k], sigdigits = 3)))" for k in moved), "; "), first(t, 70)), "\t"))
        end
    end
    println("rows ", length(rows), " errors ", length(errs)); foreach(println, errs)
end
