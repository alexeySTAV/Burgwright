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
        println(io, join((r.site, f(r.off), f(r.g1), f(r.ratio), r.capped ? "cap" : "-", f(r.g2), r.nstep, f(r.share3), f(r.g3), f(r.ratio4), f(r.g4), r.nnox, f(r.share5), f(r.g5)), "\t"))
    end
    println(io, "pass count (of $(length(rows)))\t\t", count(r -> r.g1, rows), "\t\t\t", count(r -> r.g2, rows), "\t\t\t", count(r -> r.g3, rows), "\t\t", count(r -> r.g4, rows), "\t\t\t", count(r -> r.g5, rows))
end
gate_pass(rows) = (count(r -> r.g1, rows), count(r -> r.g2, rows), count(r -> r.g3, rows), count(r -> r.g4, rows), count(r -> r.g5, rows))
