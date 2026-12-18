# S10h1: fit driver for amendment 54's one calibration, run on CI in passes (amendments 58, 59). Spike code, nothing ships.
# usage (cwd spikes/M2/society):
#   julia --project=. fit.jl plan k            -> out/S10h/pK/{cands.tsv,shards.tsv,shards.json}   (candidates of pass k around the current point)
#   julia --project=. fit.jl run k idx         -> CI shard idx of pass k (expands shards.tsv line idx+1, calls targets.jl run with S10G_OUT=out/S10h/work/pK)
#   julia --project=. fit.jl score k [dir]     -> reads dir (default out/S10h/work/pK) *.tsv, writes out/S10h/pK/{score.tsv,targets.tsv}, appends out/S10h/state.tsv
#   julia --project=. fit.jl finish [dry]      -> tags params.toml (dry: out/S10h/params.cal.toml), out/S10h/{before_after.tsv,count.txt}, FINDINGS.md ## S10h
# Overrides are multipliers on the committed params.toml values (params.toml stays the start point until `finish`).
# Point = Dict(dim => multiplier); ov string "dim*f;dim*f" (f != 1 only), "" = start point. Same string is the `ov` field of targets.jl rows.
# Determinism: no randomness; dims, candidates, shards and ties are in sorted/fixed order.
using TOML, Statistics, Printf
const ROOT = @__DIR__
const H = get(ENV, "FIT_H", joinpath(ROOT, "out", "S10h"))   # FIT_H, FIT_SITES, FIT_SEEDS: test hooks only
const SITES = haskey(ENV, "FIT_SITES") ? String.(split(ENV["FIT_SITES"], ",")) : ["CeskyKrumlov","KutnaHora","Ludlow","Prachatice","Salisbury","Shrewsbury","Stamford","SteinamRhein","Tabor","Totnes","York"]
const SEEDS = haskey(ENV, "FIT_SEEDS") ? (1:parse(Int, ENV["FIT_SEEDS"])) : (1:3)
const STEPS = [0.25, 0.125, 0.0625]            # multiplier step by pass (<= 3 passes)
const MLO, MHI = 0.5, 1.5                        # plausible range of free.tsv: x0.5 .. x1.5
const WALL_CAP = 75.0                            # minutes of pmap wall per CI shard (job limit 90 incl. ~8 min setup and start-up)
const MAXSHARDS = 250                            # GitHub matrix limit 256
# wall minutes of one (candidate, site) unit = 3 seeds on 4 workers: measured locally 3.5 core-min per site-seed (4 jobs, 4 workers, 5.0-5.6 min incl. ~1.5 min start-up), York taken 1.45x
const SITEMIN = Dict(s => (s == "York" ? 3.8 : 2.6) for s in SITES)
# out of the fit although free.tsv says they move targets: reasons
const OUT_OF_FIT = Dict("money.build_frac"=>"frozen (fit only q_b's per-band shape)", "founding.n_seats"=>"inert at fixed seats (Salisbury tie info only)",
    "bands.size"=>"world constant (household size)", "money.floor_pp"=>"world constant (m2 per person, S-R4)", "hinterland.commercial"=>"sourced S-R4 table", "trade.spend"=>"sourced King 1688 relative spend")
const EXTRA = ["founding.w_rev", "founding.road_cost", "charter.rate"]   # in the fit though free.tsv shows no moved target (S10g3) or `no: S10h`
const QB_BANDS = [1, 2, 3, 5]                    # q_b band shape relative to band 4 (fixed)
const INTDIM = Set(["conversion.revert_steps"])  # integer constant: one pass, factors 0.5 / 1.5
const WIDTH = Dict("persons_per_ha_1150-1650"=>175.0, "persons_per_ha_1850"=>150.0, "housing_share_1850"=>0.07, "castle_persons_1350"=>20.0, "market_height_m"=>50.0, "castle_market_m"=>588.0, "population_devmax"=>0.05)

# ---- dims -------------------------------------------------------------------------------------------------
function freerows()
    L = readlines(joinpath(ROOT, "out", "S10g", "free.tsv"))[2:end]; [split(l, "\t") for l in L]
end
function dims()   # -> Vector of (name, group, targets_moved::String, integer::Bool)
    D = Tuple{String,String,String,Bool}[]
    for c in freerows()
        id = c[1]; (c[6] == "yes" && c[7] != "NA" && c[7] != "0" && !haskey(OUT_OF_FIT, id)) || continue
        mv = c[8] == "none" ? String[] : String.(split(c[8], "; "))
        best = ""; bd = -1.0
        for m in mv; nm = replace(m, r"\(d=.*" => ""); d = parse(Float64, match(r"d=([0-9.e-]+)", m).captures[1]) / WIDTH[nm]; d > bd && (bd = d; best = nm); end
        names = id == "money.q_b" ? ["money.q_b#$j" for j in QB_BANDS] : [id]
        for n in names; push!(D, (n, best, c[8], id in INTDIM)); end
    end
    for e in EXTRA; push!(D, (e, "castle_market_m", "S10g3 / S-R5: castle_market_m", false)); end
    sort!(D, by = d -> d[1]); D
end
# ---- points -----------------------------------------------------------------------------------------------
fmt(x) = replace(@sprintf("%.4f", x), r"0+$" => "", r"\.$" => "")
ovstr(P::AbstractDict) = join(["$k*$(fmt(P[k]))" for k in sort(collect(keys(P))) if abs(P[k] - 1) > 1e-9], ";")
function parseov(s::AbstractString)
    P = Dict{String,Float64}(); isempty(s) && return P
    for o in split(s, ";"); k, f = split(o, "*"); P[String(k)] = parse(Float64, f); end; P
end
# ---- loss -------------------------------------------------------------------------------------------------
# rows: (site, seed, target, key, v, lo, hi); info rows (lo > hi) never count. loss = sum over rows of the distance outside [lo,hi] / (hi - lo); 0 inside.
rowloss(v, lo, hi) = lo > hi ? 0.0 : max(lo - v, v - hi, 0.0) / (hi - lo)
loss(rows) = round(sum((rowloss(r[5], r[6], r[7]) for r in rows); init = 0.0), digits = 6)
nout(rows) = count(r -> r[6] <= r[7] && !(r[6] <= r[5] <= r[7]), rows)
nscored(rows) = count(r -> r[6] <= r[7], rows)
function readrows(files)   # tsv runs rows: site seed ov target key v lo hi ; ERR rows counted
    R = Dict{String,Dict{Tuple,Tuple}}(); errs = Dict{String,Int}()
    for f in sort(files), l in readlines(f)
        c = split(l, "\t"); c[1] == "ERR" && (e = split(c[2], ":"; limit = 3)[3]; errs[e] = get(errs, e, 0) + 1; continue)
        length(c) == 8 || continue
        ov = String(c[3]); d = get!(R, ov, Dict{Tuple,Tuple}())
        d[(c[1], c[2], c[4], c[5])] = (String(c[1]), parse(Int, c[2]), String(c[4]), String(c[5]), parse(Float64, c[6]), parse(Float64, c[7]), parse(Float64, c[8]))
    end
    R, errs
end
function allfiles(dir)
    F = String[]; for (r, _, fs) in walkdir(dir), f in fs; (endswith(f, ".tsv") && f != "merged.tsv") && push!(F, joinpath(r, f)); end; F
end
function baserows()   # start point: the S10m2 charter-on baseline targets.tsv (same 11 x 3, committed)
    rows = Tuple[]
    for l in readlines(joinpath(ROOT, "out", "S10m2", "on", "targets.tsv"))[2:end]
        (isempty(l) || startswith(l, "#")) && continue; c = split(l, "\t")
        (c[1] in SITES && parse(Int, c[2]) in SEEDS) || continue
        push!(rows, (String(c[1]), parse(Int, c[2]), String(c[3]), String(c[4]), parse(Float64, c[5]), parse(Float64, c[6]), parse(Float64, c[7])))
    end; rows
end
# ---- state: out/S10h/state.tsv : pass cand role ov loss nout nscored ----------------------------------------
function readstate()
    f = joinpath(H, "state.tsv"); isfile(f) || return NamedTuple[]
    [(pass = parse(Int, c[1]), cand = c[2], role = c[3], ov = c[4] == "-" ? "" : c[4], loss = parse(Float64, c[5]), nout = parse(Int, c[6]), nsc = parse(Int, c[7])) for c in (split(l, "\t") for l in readlines(f)[2:end])]
end
function writestate(S)
    open(joinpath(H, "state.tsv"), "w") do io
        println(io, "pass\tcand\trole\tov\tloss\tnout\tnscored")
        for s in S; println(io, join((s.pass, s.cand, s.role, isempty(s.ov) ? "-" : s.ov, @sprintf("%.6f", s.loss), s.nout, s.nsc), "\t")); end
    end
end
function bestpoint(S)   # lowest loss measured; ties: earliest
    isempty(S) ? ("", Inf) : (b = S[argmin([s.loss for s in S])]; (b.ov, b.loss))
end
# ---- plan -------------------------------------------------------------------------------------------------
function readcands(k)
    [(id = c[1], role = c[2], ov = c[3] == "-" ? "" : c[3], dim = c[4], dir = c[5], group = c[6]) for c in (split(l, "\t") for l in readlines(joinpath(H, "p$k", "cands.tsv"))[2:end])]
end
function plan(k)
    1 <= k <= 3 || error("at most 3 passes")
    S = readstate(); D = dims(); dn = Dict(d[1] => d for d in D)
    mkpath(joinpath(H, "p$k"))
    # centre of pass k: pass 1 the start point; later the proposal written by `score k-1` (centre.txt), already combined
    cen = k == 1 ? "" : String(strip(read(joinpath(H, "p$(k-1)", "centre.txt"), String))); cen == "-" && (cen = "")
    C = parseov(cen); step = STEPS[k]; cands = Tuple[]
    measured = Set(s.ov for s in S); k == 1 && push!(measured, "")   # pass 1 centre = committed S10m2 baseline
    cid = 0; nid() = (cid += 1; @sprintf("c%03d", cid))
    if !(cen in measured); push!(cands, (nid(), "centre", cen, "-", "0", "-")); end   # pass 1 centre is the committed S10m2 baseline: measured
    for (name, grp, _, isint) in D
        isint && k > 1 && continue
        m = get(C, name, 1.0); s = isint ? 0.5 : step
        for (dir, f) in (("-", m - s), ("+", m + s))
            f = round(clamp(f, MLO, MHI), digits = 4); abs(f - m) < 1e-9 && continue
            P = copy(C); P[name] = f; push!(cands, (nid(), "single", ovstr(P), name, dir, grp))
        end
    end
    open(joinpath(H, "p$k", "cands.tsv"), "w") do io
        println(io, "id\trole\tov\tdim\tdir\tgroup")
        for c in cands; println(io, join((c[1], c[2], isempty(c[3]) ? "-" : c[3], c[4], c[5], c[6]), "\t")); end
    end
    # shards: units (cand, site) packed first-fit-decreasing by estimated wall minutes
    units = [(c[1], s) for c in cands for s in SITES]; w(u) = SITEMIN[u[2]]
    sort!(units, by = u -> (-w(u), u[1], u[2])); bins = Vector{Vector{Tuple{String,String}}}(); load = Float64[]
    for u in units
        i = findfirst(l -> l + w(u) <= WALL_CAP, load)
        if i === nothing; push!(bins, [u]); push!(load, w(u)); else; push!(bins[i], u); load[i] += w(u); end
    end
    open(joinpath(H, "p$k", "shards.tsv"), "w") do io; for b in bins; println(io, join(("$(u[1]):$(u[2])" for u in sort(b)), ",")); end; end
    open(joinpath(H, "p$k", "shards.json"), "w") do io; print(io, "[", join(("\"$(i-1)\"" for i in eachindex(bins)), ","), "]"); end
    est = sum(load) / 60
    open(joinpath(H, "p$k", "plan.txt"), "w") do io
        println(io, "pass $k step $step centre ov=\"$cen\" candidates $(length(cands)) units $(length(units)) shards $(length(bins)) (max $(MAXSHARDS))")
        println(io, @sprintf("estimated wall hours of the pass (sum over shards) %.1f, longest shard %.0f min", est, maximum(load)))
    end
    println(read(joinpath(H, "p$k", "plan.txt"), String)); length(bins) > MAXSHARDS && println("WARNING: more shards than the matrix limit")
end
# ---- run (CI) ---------------------------------------------------------------------------------------------
function runshard(k, idx)
    cands = Dict(c.id => c for c in readcands(k)); line = readlines(joinpath(H, "p$k", "shards.tsv"))[idx+1]
    jobs = String[]
    for u in split(line, ","); id, site = split(u, ":"); for sd in SEEDS; push!(jobs, "$site:$sd:$(cands[id].ov)"); end; end
    out = joinpath("out", "S10h", "work", "p$k")
    println("shard $idx: $(length(jobs)) jobs"); flush(stdout)
    haskey(ENV, "FIT_DRY") && (println(first(jobs, 4)); return)
    run(addenv(`$(Base.julia_cmd()) --project=. targets.jl run p$(k)s$idx jobs $(join(jobs, ","))`, "S10G_OUT" => out))
end
# ---- score ------------------------------------------------------------------------------------------------
function score(k, dir = joinpath(H, "work", "p$k"))
    cands = readcands(k); S = filter(s -> s.pass != k, readstate())
    R, errs = readrows(allfiles(dir)); isempty(S) && (R[""] = Dict((r[1], string(r[2]), r[3], r[4]) => r for r in baserows()))
    # a candidate is complete when every (site, seed) has rows and no ERR line names its ov
    meas = NamedTuple[]
    for c in cands
        if c.role == "centre" && !haskey(R, c.ov) && any(s.ov == c.ov for s in S); continue; end
        rows = collect(values(get(R, c.ov, Dict{Tuple,Tuple}()))); got = Set((r[1], r[2]) for r in rows)
        ok = length(got) == length(SITES) * length(SEEDS) && !haskey(errs, c.ov)
        push!(meas, (c = c, rows = rows, loss = ok ? loss(rows) : Inf, ok = ok))
    end
    # pass 1 centre = start point from the baseline file
    if k == 1; rows = collect(values(R[""])); push!(meas, (c = (id = "c000", role = "centre", ov = "", dim = "-", dir = "0", group = "-"), rows = rows, loss = loss(rows), ok = true)); end
    cen = [m for m in meas if m.c.role == "centre"]; isempty(cen) && (cen = [(c = (id = "prev", role = "centre", ov = String(strip(read(joinpath(H, "p$(k-1)", "centre.txt"), String))), dim = "-", dir = "0", group = "-"), rows = Tuple[], loss = [s.loss for s in S if s.ov == String(strip(read(joinpath(H, "p$(k-1)", "centre.txt"), String)))][1], ok = true)])
    c0 = cen[1]
    for m in meas; m.c.role == "single" && !m.ok && @warn "incomplete candidate $(m.c.id) $(m.c.ov): treated as loss Inf"; end
    # the new state rows (centre measured now or the baseline), best so far
    new = [(pass = k, cand = m.c.id, role = m.c.role, ov = m.c.ov, loss = m.loss, nout = nout(m.rows), nsc = nscored(m.rows)) for m in meas if m.ok && !isempty(m.rows)]
    _, blprev = bestpoint(S)   # best before this pass: a pass-1 centre (baseline) always combines
    S = vcat(S, new); writestate(S)
    bov, bl = bestpoint(S); bestrows = bov == c0.c.ov ? c0.rows : [m for m in meas if m.c.ov == bov && !isempty(m.rows)]
    bestrows = bov == c0.c.ov ? c0.rows : isempty(bestrows) ? Tuple[] : bestrows[1].rows
    # proposal: per group the single move with the largest improvement over this pass's centre; groups are combined
    win = Dict{String,Any}()
    for m in meas
        m.c.role == "single" && m.loss < c0.loss - 1e-9 || continue
        g = m.c.group; (!haskey(win, g) || m.loss < win[g].loss - 1e-12) && (win[g] = m)
    end
    prop = parseov(c0.c.ov); for g in sort(collect(keys(win))); prop = merge(prop, Dict(win[g].c.dim => parseov(win[g].c.ov)[win[g].c.dim])); end
    pov = ovstr(prop); nxt = c0.loss <= blprev + 1e-9 ? pov : bov   # centre not the best so far (a failed combination): go back to the best point, no combination
    open(joinpath(H, "p$k", "centre.txt"), "w") do io; println(io, isempty(nxt) ? "-" : nxt); end
    open(joinpath(H, "p$k", "score.tsv"), "w") do io
        println(io, "id\trole\tgroup\tdim\tdir\tloss\tdelta_vs_centre\tnout\tov")
        for m in meas; println(io, join((m.c.id, m.c.role, m.c.group, m.c.dim, m.c.dir, @sprintf("%.4f", m.loss), @sprintf("%.4f", m.loss - c0.loss), nout(m.rows), isempty(m.c.ov) ? "-" : m.c.ov), "\t")); end
        println(io, "# centre loss ", @sprintf("%.4f", c0.loss), "; best so far ", @sprintf("%.4f", bl), " ov=", isempty(bov) ? "-" : bov)
        println(io, "# group winners: ", isempty(win) ? "none" : join(("$g=$(win[g].c.dim)$(win[g].c.dir) ($(@sprintf("%.4f", win[g].loss)))" for g in sort(collect(keys(win)))), "; "))
        println(io, "# next centre (pass $(k+1)): ", isempty(nxt) ? "-" : nxt)
        println(io, "# incomplete candidates: ", count(m -> !m.ok, meas), "; ERR job lines: ", sum(values(errs), init = 0))
    end
    open(joinpath(H, "p$k", "targets.tsv"), "w") do io   # best point so far, same layout as targets.jl report
        println(io, "site\tseed\ttarget\tkey\tvalue\tlo\thi\tstatus")
        for r in sort(bestrows, by = r -> (r[1], r[2], r[3], r[4])); println(io, join((r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[6] > r[7] ? "info" : r[6] <= r[5] <= r[7] ? "in" : "out"), "\t")); end
    end
    println(read(joinpath(H, "p$k", "score.tsv"), String))
end
# ---- finish -----------------------------------------------------------------------------------------------
sc(v::Number, f, key) = (x = v * f; key in ("decay","hard","occupancy","thr_urban","commercial","elev_floor") ? min(x, key in ("decay","hard") ? 0.99 : 1.0) : (v isa Integer ? max(1, round(Int, x)) : x))
sc(v::Vector, f, key) = [sc(x isa Integer ? Float64(x) : x, f, key) for x in v]
function newval(v, name, f)
    id, band = occursin("#", name) ? (split(name, "#")[1], parse(Int, split(name, "#")[2])) : (name, 0); key = split(id, ".")[2]
    band == 0 ? sc(v, f, key) : [(r = Float64.(row); r[band] *= f; r) for row in v]
end
tomlval(x::Vector) = "[" * join(tomlval.(x), ", ") * "]"
tomlval(x::Integer) = string(x)
tomlval(x::Real) = (s = @sprintf("%.6g", x); occursin(r"[.e]", s) ? s : s * ".0")
tomlval(x::Bool) = string(x)
function finish(dry = false)
    S = readstate(); isempty(S) && error("no state"); bov, bl = bestpoint(S); B = parseov(bov); D = dims(); P = TOML.parsefile(joinpath(ROOT, "params.toml"))
    base = [s for s in S if s.ov == ""][1]; ofit = Set(first(split(d[1], "#")) for d in D)
    byconst = Dict{String,Vector{Tuple{String,Float64}}}(); for d in D; push!(get!(byconst, first(split(d[1], "#")), Tuple{String,Float64}[]), (d[1], get(B, d[1], 1.0))); end
    txt = read(joinpath(ROOT, "params.toml"), String); rows = String[]; edge = String[]
    for id in sort(collect(ofit))
        sec, key = split(id, "."); v0 = P[sec][key]["v"]; v = v0
        for (nm, f) in byconst[id]; v = newval(v, nm, f); end
        tg = join(sort(unique(vcat([d[3] for d in D if first(split(d[1], "#")) == id]...))), "; ")
        moved = v != v0
        push!(rows, join((id, tomlval(v0), tomlval(v), moved ? "moved" : "unchanged", join(("$n x$(fmt(f))" for (n, f) in byconst[id]), ", ")), "\t"))
        for (n, f) in byconst[id]; (f <= MLO + 1e-9 || f >= MHI - 1e-9) && push!(edge, "$n x$(fmt(f))"); end
        m = match(Regex("(?m)^$(key) = \\{ v = .*\$"), txt[findfirst("[$sec]", txt)[1]:end]); m === nothing && (@warn "no line for $id"; continue)
        line = m.match; tag0 = match(r"tag = \"(.*)\" \}$", line).captures[1]
        nl = "$key = { v = $(tomlval(v)), tag = \"$(tag0) [cal-S10h] fit on: $(isempty(tg) ? "none" : replace(tg, "\"" => "'")); start $(tomlval(v0)), $(moved ? "moved" : "unchanged")\" }"
        txt = replace(txt, line => nl; count = 1)
    end
    out = dry ? joinpath(H, "params.cal.toml") : joinpath(ROOT, "params.toml"); write(out, txt)
    open(joinpath(H, "constants_moved.tsv"), "w") do io; println(io, "constant\tstart\tfitted\tstatus\tmultipliers"); foreach(r -> println(io, r), rows); end
    # targets table before -> after (status counts per target, scored rows)
    bef = baserows(); aft = readtargets_best(bov, S)
    tl(rows, t) = (q = [r for r in rows if r[3] == t && r[6] <= r[7]]; (length(q), count(r -> r[6] <= r[5] <= r[7], q)))
    open(joinpath(H, "before_after.tsv"), "w") do io
        println(io, "target\tn_scored\tin_before\tin_after")
        for t in sort(unique(r[3] for r in bef)); n, a = tl(bef, t); n2, b = tl(aft, t); n > 0 && println(io, "$t\t$n\t$a\t$b"); end
        println(io, "total_loss\t-\t$(@sprintf("%.4f", base.loss))\t$(@sprintf("%.4f", bl))")
    end
    # count: sourced / calibrated / proxy over all free.tsv constants
    ns = nc = np = 0
    for c in freerows()
        id = c[1]; occursin("safety.", id) && (np += 1; continue)
        if id in ofit; nc += 1; elseif occursin(r"\[(F|S|P|R|K)\]", c[9]) || startswith(c[6], "no: world") || startswith(c[6], "no: driver"); ns += 1; else np += 1; end
    end
    # nuclei land-value peak ratio: band-1 (seat + church premium) / w_agg, start -> fitted (S10c definition: seat and church together over the agglomeration term)
    wa = P["agglo"]["w_agg"]["v"]; ws = P["nuclei_lv"]["w_seat"]["v"]; wc = P["nuclei_lv"]["w_church"]["v"]
    fa = get(B, "agglo.w_agg", 1.0); fs = get(B, "nuclei_lv.w_seat", 1.0); fc = get(B, "nuclei_lv.w_church", 1.0)
    r0 = (ws[1] + wc[1]) / wa; r1 = (ws[1] * fs + wc[1] * fc) / (wa * fa)
    write(joinpath(H, "count.txt"), "constants $(ns + nc + np): sourced $ns, calibrated $nc, proxy $np\nnuclei land-value peak ratio (band 1, seat+church / w_agg): $(@sprintf("%.3f", r0)) -> $(@sprintf("%.3f", r1))\nat range edge: $(isempty(edge) ? "none" : join(edge, ", "))\nloss $(@sprintf("%.4f", base.loss)) -> $(@sprintf("%.4f", bl)); out of range $(base.nout) -> $(S[argmin([s.loss for s in S])].nout) of $(base.nsc) scored rows\n")
    big = sort(rows, by = r -> -abs(parse(Float64, match(r"x([0-9.]+)", split(r, "\t")[5]).captures[1]) - 1))[1:min(5, end)]
    sec = "## S10h — calibration fit (CI, $(maximum(s.pass for s in S)) passes)\n\n" * read(joinpath(H, "count.txt"), String) * "\n```\n" * read(joinpath(H, "before_after.tsv"), String) * "```\nLargest moves (old -> new): " * join((replace(r, "\t" => " ") for r in big), " | ") * "\n"
    dry || open(joinpath(ROOT, "FINDINGS.md"), "a") do io; println(io, "\n", sec); end
    println(sec)
end
function readtargets_best(bov, S)
    f = [s for s in S if s.ov == bov][1]; fn = joinpath(H, "p$(f.pass)", "targets.tsv"); rows = Tuple[]
    isfile(fn) || return baserows()
    for l in readlines(fn)[2:end]; c = split(l, "\t"); push!(rows, (String(c[1]), parse(Int, c[2]), String(c[3]), String(c[4]), parse(Float64, c[5]), parse(Float64, c[6]), parse(Float64, c[7]))); end; rows
end
# ---- main -------------------------------------------------------------------------------------------------
if abspath(PROGRAM_FILE) == @__FILE__
    mkpath(H); a = ARGS
    a[1] == "plan" ? plan(parse(Int, a[2])) : a[1] == "run" ? runshard(parse(Int, a[2]), parse(Int, a[3])) :
    a[1] == "score" ? score(parse(Int, a[2]), length(a) > 2 ? a[3] : joinpath(H, "work", "p$(a[2])")) :
    a[1] == "finish" ? finish(length(a) > 1 && a[2] == "dry") : error("subcommand plan|run|score|finish")
end
