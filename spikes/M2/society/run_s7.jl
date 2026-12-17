# S7 run script. Usage: S_OUT=out/S7/x S_TAG=A julia --project=. -e 'include("run_s7.jl"); s7_main(["Ludlow",...])'
# POOL=1: sites read from spikes/M2/realdata/pool, proxy drivers (analogue development site's history shape, scaled to the pool town's c.1930 population).
using Distributed
const S7ROOT = @__DIR__
if nprocs() == 1
    addprocs(4; exeflags = `--project=$S7ROOT`)
end
@everywhere begin
    include(joinpath($S7ROOT, "src", "society.jl"))
    function pool_setup!()
        S = Main.Society; D = S.DRIVERS
        for (nm, an, pop, boh) in [("Beverley","Shrewsbury",15000.0,false), ("Richmond","Ludlow",5500.0,false), ("Freistadt","Prachatice",6000.0,true), ("Telc","Prachatice",4300.0,true)]
            a = D[an]; f = pop / a.anchors[end][2]
            D[nm] = S.Drv(nm, a.nation, [(y, p*f) for (y, p) in a.anchors], a.shocks, a.railway, a.enclosure, a.castle, "S7 proxy: $an shape x $(round(f, digits=2)), pool 1930 population")
            boh && push!(S.BOHEMIAN, nm)
        end
    end
    get(ENV, "POOL", "0") == "1" && pool_setup!()
end
s7_main(sites) = s6b2_main(sites)
