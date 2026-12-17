# S8a run script. Usage: S6_OUT=out/S8a S6_SEEDS=20 julia --project=. run_s8a.jl [Site ...]   (4 workers; renders for seeds 1-2 at 1850)
using Distributed
const ROOT = @__DIR__
nprocs() == 1 && addprocs(4; exeflags = `--project=$ROOT`)
@everywhere include(joinpath($ROOT, "src", "society.jl"))
@everywhere function s8a_job(nm, seed, out)
    r = run_site(nm, "/dev/null"; seed=seed, quiet=true); h = r.tr.hist
    if seed <= 2; for yr in (1300, 1850); render_s6b1(joinpath(out, "$(nm)-s$(seed)-$(yr).svg"), r, yr); end; end
    g = r.snapd[1850].g6; hy(y) = h[findfirst(q -> q.year == y, h)]; m0 = r.mseq[1]
    (nm=nm, seed=seed, ok=all(x -> x.ok, h), placed=hypot(m0[2]+r.bc[1], m0[3]+r.bc[2]), m1300=r.moff[1300], m1850=r.moff[1850], mlog=r.mlog, lord=hypot(r.manor[1]+r.bc[1], r.manor[2]+r.bc[2]), church=hypot(r.csite[1]+r.bc[1], r.csite[2]+r.bc[2]),
     seat=g.seat === true, choices=[o for o in r.ops if occursin("charter", o)], int1850=hy(1850).len_int, t=r.t)
end
function s8a_main(sites)
    out = joinpath(ROOT, get(ENV, "S6_OUT", "out/S8a")); mkpath(out); ns = parse(Int, get(ENV, "S6_SEEDS", "20")); t0 = time()
    @everywhere workers() ENV["S6_OUT"] = $(get(ENV, "S6_OUT", "out/S8a"))
    rm(joinpath(out, "shares"), recursive=true, force=true)
    res = pmap(j -> s8a_job(j[1], j[2], out), [(nm, s) for nm in sites for s in 1:ns]; retry_delays=[])
    open(joinpath(out, "summary.tsv"), "w") do sm; open(joinpath(out, "moves.tsv"), "w") do mv; open(joinpath(out, "choices.tsv"), "w") do ch
        println(sm, "site\tseed\tall_connected\tmkt_placed_off\tmkt1300_off\tmkt1850_off\tmoves\tlord_off\tchurch_off\tg6a_seat\tint1850\tsec")
        println(mv, "site\tseed\tyear\tfrom\tto\tcurrent_value\tpeak_value\tstep_m\tto_offset_origin_m"); println(ch, "site\tseed\tyear\tparcel\top\tutilities")
        for x in res
            println(sm, join((x.nm, x.seed, x.ok, round(x.placed, digits=0), round(x.m1300, digits=0), round(x.m1850, digits=0), length(x.mlog), round(x.lord, digits=0), round(x.church, digits=0), x.seat, x.int1850, round(x.t, digits=1)), "\t"))
            for m in x.mlog; println(mv, x.nm, "\t", x.seed, "\t", m); end
            for c in x.choices; println(ch, x.nm, "\t", x.seed, "\t", c); end
        end
    end; end; end
    open(joinpath(out, "shares.tsv"), "w") do io
        println(io, "site\tseed\tsupply_share\tdemand_share\ttrade_share\tmoved")
        for f in sort(readdir(joinpath(out, "shares"), join=true), by = x -> (split(basename(x), "-")[1], parse(Int, split(splitext(basename(x))[1], "-")[2]))); write(io, read(f, String)); end
    end
    println("done ", round(time() - t0, digits=1), " s")
end
abspath(PROGRAM_FILE) == abspath(@__FILE__) && s8a_main(isempty(ARGS) ? ["Ludlow", "Prachatice"] : ARGS)
