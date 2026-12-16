# S3 sensitivity sweep: constant sets sampled within research ranges, 11 sites each, gates per set and site.
# Run: julia --project=. src/sweep.jl [nsets]     (4 worker processes; PARAMS are overridden per worker)
using Distributed
const ROOT = normpath(joinpath(@__DIR__, ".."))
abspath(PROGRAM_FILE) == (@__FILE__) && !isempty(ARGS) && ARGS[1] == "set" && include(joinpath(ROOT, "src", "society.jl"))
if abspath(PROGRAM_FILE) == (@__FILE__) && nprocs() == 1 && !(!isempty(ARGS) && ARGS[1] == "set")
    include(joinpath(ROOT, "src", "society.jl"))
    addprocs(4; exeflags = `--project=$ROOT`)
    @everywhere workers() include(joinpath($ROOT, "src", "society.jl"))
    @everywhere workers() include(joinpath($ROOT, "src", "sweep.jl"))
end
# (section, key, lo, hi, mode): :abs = value in [lo,hi]; :mul = base value times factor in [lo,hi]
const SPEC = [
 ("landvalue","exponent",0.3,0.6,:abs), ("landvalue","dmin",0.5,1.5,:mul), ("landvalue","offroute_factor",0.5,1.5,:mul), ("landvalue","w_node2",0.5,1.5,:mul),
 ("landvalue","front_street",0.6,1.0,:abs), ("landvalue","front_lane",0.4,0.85,:abs), ("landvalue","front_back",0.4,0.6,:abs), ("landvalue","willing_spread",0.5,1.5,:mul),
 ("landvalue","bonus_lord_planned",0.5,1.5,:mul), ("bands","sigma",0.5,1.5,:mul), ("bands","cent_len",0.5,1.5,:mul), ("bands","front_pow",0.5,1.5,:mul), ("bands","size",0.8,1.2,:mul),
 ("density","max",0.5,1.5,:mul), ("density","min_ratio",0.5,1.5,:mul), ("density","garden_cap",0.5,1.5,:mul), ("density","occupancy",0.8,1.0,:abs),
 ("market","w_betw",0.5,1.5,:mul), ("market","w_deg",0.5,1.5,:mul), ("market","w_manor",0.5,1.5,:mul), ("market","w_cross",0.5,1.5,:mul), ("market","w_noise",0.5,1.5,:mul), ("market","edge_margin",0.5,1.5,:mul),
 ("conversion","depth_m",0.5,1.5,:mul), ("conversion","chunk_m2",0.5,1.5,:mul), ("conversion","wet_max",0.5,1.5,:mul), ("conversion","thr_urban",0.5,1.5,:mul),
 ("uses","nox_share",0.5,1.5,:mul), ("uses","water_reach_m",0.5,1.5,:mul)]
# shocks (F-tagged, read at load) and the time grid are not swept; the S-R1 driver tables are exogenous.
function sample_u(k)   # unit-interval draws for set k (k = 0: baseline, all constants as in params.toml)
    k == 0 ? fill(NaN, length(SPEC)) : [Society.rnd(99, 1, UInt64(k), 0, j) for j in eachindex(SPEC)]
end
function apply_set!(base, u)
    for (j, (sec, key, lo, hi, mode)) in enumerate(SPEC)
        b = base[sec][key]["v"]
        Society.PARAMS[sec][key]["v"] = isnan(u[j]) ? b : mode == :abs ? lo + u[j]*(hi-lo) : b .* (lo + u[j]*(hi-lo))
    end
end
function run_set(k, base)
    u = sample_u(k); apply_set!(base, u)
    rows = [try gate_site(run_site(nm, "", quiet=true)) catch; (site=nm, off=NaN, g1=false, ratio=NaN, capped=false, g2=false, nstep=0, share3=NaN, g3=false, ratio4=NaN, g4=false, nnox=0, share5=NaN, g5=false) end for nm in SITES]   # no market candidate -> site fails all gates
    (k, u, rows)
end
if abspath(PROGRAM_FILE) == (@__FILE__) && !isempty(ARGS) && ARGS[1] == "set"   # julia src/sweep.jl set K : gate table of one set
    k = parse(Int, ARGS[2]); u = sample_u(k); apply_set!(deepcopy(Main.Society.PARAMS), u)
    open(joinpath(ROOT, "out", "S3", "set_$k.tsv"), "w") do io; gate_table(io, [gate_site(run_site(nm, "", quiet=true)) for nm in SITES]); end
elseif abspath(PROGRAM_FILE) == (@__FILE__)
    nsets = isempty(ARGS) ? 96 : parse(Int, ARGS[1])
    @everywhere workers() const BASE = deepcopy(Main.Society.PARAMS)
    t0 = time()
    res = pmap(k -> run_set(k, BASE), 0:nsets; retry_delays=[])   # BASE resolves on the worker
    mkpath(joinpath(ROOT, "out", "S3"))
    open(joinpath(ROOT, "out", "S3", "sweep.tsv"), "w") do io
        println(io, "set\tsite\toff_origin_m\tG1\turban1930/bext\tG2\tshare_turn<90\tG3\ttop150/town_1850\tG4\tshare_nox_water\tG5")
        for (k, u, rows) in res, r in rows
            println(io, join((k, r.site, round(r.off, digits=0), r.g1, round(r.ratio, digits=2), r.g2, round(r.share3, digits=2), r.g3, round(r.ratio4, digits=2), r.g4, round(r.share5, digits=2), r.g5), "\t"))
        end
    end
    open(joinpath(ROOT, "out", "S3", "sets.tsv"), "w") do io
        println(io, "set\t" * join((string(s[1], ".", s[2]) for s in SPEC), "\t") * "\tG1\tG2\tG3\tG4\tG5\tmed_off")
        for (k, u, rows) in res
            println(io, k, "\t", join((isnan(x) ? "base" : round(x, digits=3) for x in u), "\t"), "\t", join(gate_pass(rows), "\t"), "\t", round(sort([isnan(r.off) ? Inf : r.off for r in rows])[6], digits=0))
        end
    end
    println("sweep wall ", round(time()-t0, digits=1), " s; sets ", length(res))
end
