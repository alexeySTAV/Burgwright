module Society
using JSON3
include("rng.jl"); include("cadastre.jl"); include("render.jl")
const SITES = ["CeskyKrumlov","KutnaHora","Ludlow","Prachatice","Salisbury","Shrewsbury","Stamford","SteinamRhein","Tabor","Totnes","York"]
const BOHEMIAN = Set(["CeskyKrumlov","KutnaHora","Prachatice","Tabor"])
const SITEDIR = normpath(joinpath(@__DIR__, "..", "..", "realdata", "sites"))

function run_s0(outdir; seed=1, sites=SITES)
    mkpath(outdir); rep = String[]
    for nm in sites
        t0 = time()
        s = load_site(joinpath(SITEDIR, nm * ".json")); M = build_mask(s)
        bo = nm in BOHEMIAN
        parcels, ec, manor = synth(s, M, seed, bo)
        gap, ov, dA = coverage_check(parcels)
        g = build_graph(parcels, M, s)
        ue, len, chosen, ent, nreach = routes(g, s)
        render_svg(joinpath(outdir, nm * ".svg"), s, parcels, g, ue, chosen, ent, manor)
        open(joinpath(outdir, "parcels-$nm.tsv"), "w") do io
            for p in parcels
                c = pcent(p.poly)
                println(io, join((p.id, string(p.key, base=16), p.role, p.owner, p.kind, round(p.area, digits=2), round(p.wet, digits=3), round(c[1], digits=2), round(c[2], digits=2)), "\t"))
            end
        end
        open(joinpath(outdir, "routes-$nm.tsv"), "w") do io
            for (u, v) in ue; println(io, round.(g.vx[u], digits=2), "\t", round.(g.vx[v], digits=2)); end
            for v in chosen; println(io, "cand\t", round.(g.vx[v], digits=2)); end
        end
        field = [p for p in parcels if p.role == :peasant]
        strips = bo ? count(p -> p.kind == :lan, parcels) : 0
        mfa = isempty(field) ? 0.0 : sum(p.area for p in field)/length(field)
        push!(rep, join((nm, bo ? "B" : "A+C", length(parcels), length(field), round(mfa, digits=0), strips, round(len, digits=0), length(chosen), round(gap, digits=1), round(ov, digits=1), round(dA, digits=3)), "\t"))
        println(rep[end], "\t", round(time()-t0, digits=1), " s"); flush(stdout)
    end
    write(joinpath(outdir, "report.tsv"), "site\tmethod\tparcels\tpeasant_parcels\tmean_field_m2\tB_strips\troute_m\tmarket_cands\tgap_m2\toverlap_m2\tareasum_minus_box_m2\n" * join(rep, "\n") * "\n")
end
end
