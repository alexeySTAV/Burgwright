# S5: zero-model terrain test. Diagnostic only; nothing feeds the simulation.
# Per 8 m cell: site score from terrain+water factors, 3 fixed weightings (stated up front, no search).
using Pkg; Pkg.activate(joinpath(@__DIR__, ".."))
include(joinpath(@__DIR__, "Society.jl")); using .Society
const S = Society
# factors in [0,1]; hard mask: not water, and >= 2 m above local water level (flood level proxy) when water exists
# prom: height above mean of the 250 m disc, /25 m;  slope: 1-slope/0.15;  cross: exp(-d/300);  water: exp(-d/200)
const WEIGHTS = ["W1_crossing" => (prom=.15, slope=.15, cross=.50, water=.20),
                 "W2_defensible" => (prom=.50, slope=.20, cross=.15, water=.15),
                 "W3_balanced" => (prom=.25, slope=.25, cross=.25, water=.25)]
function segd(p, a, b)
    dx=b[1]-a[1]; dy=b[2]-a[2]; L2=dx*dx+dy*dy; t=L2==0 ? 0.0 : clamp(((p[1]-a[1])*dx+(p[2]-a[2])*dy)/L2,0.0,1.0)
    hypot(p[1]-a[1]-t*dx, p[2]-a[2]-t*dy)
end
function factors(nm)
    s = S.load_site(joinpath(S.SITEDIR, nm*".json")); M = S.build_mask(s); d = S.load_dem(nm)
    n = d.nx; xs = [d.x0 + d.cell*(i-1) for i in 1:n]; ys = [d.y0 + d.cell*(j-1) for j in 1:d.ny]
    wet = [S.wetat(M, xs[i], ys[j]) for j in 1:d.ny, i in 1:n]
    H = Float64.(d.h)
    # water level: mean height of water cells within 300 m (else box water mean)
    wi = findall(wet); haswater = !isempty(wi)
    dwat = fill(Inf, d.ny, n); lvl = fill(NaN, d.ny, n)
    if haswater
        wsub = wi[1:max(1, length(wi) ÷ 1500):end]   # deterministic decimation of water cells
        wx = [xs[w[2]] for w in wsub]; wy = [ys[w[1]] for w in wsub]; wh = [H[w] for w in wsub]
        for j in 1:d.ny, i in 1:n
            dd = hypot.(wx .- xs[i], wy .- ys[j]); best, kb = findmin(dd)
            near = dd .< 300
            dwat[j,i] = best; lvl[j,i] = any(near) ? sum(wh[near])/count(near) : wh[kb]
        end
    end
    # prominence over 250 m disc (31 cells radius)
    R = 31; prom = zeros(d.ny, n)
    for j in 1:d.ny, i in 1:n
        sm = 0.0; k = 0
        for jj in max(1,j-R):min(d.ny,j+R), ii in max(1,i-R):min(n,i+R)
            (jj-j)^2+(ii-i)^2 <= R*R && (sm += H[jj,ii]; k += 1)
        end
        prom[j,i] = H[j,i] - sm/k
    end
    sl = [S.slope(d, xs[i], ys[j]) for j in 1:d.ny, i in 1:n]
    dc = [isempty(s.crossings) ? Inf : minimum(hypot(xs[i]-c[1][1], ys[j]-c[1][2]) for c in s.crossings) for j in 1:d.ny, i in 1:n]
    ok = [!wet[j,i] && (!haswater || H[j,i]-lvl[j,i] >= 2.0) for j in 1:d.ny, i in 1:n]
    fprom = clamp.(prom ./ 25, 0, 1); fsl = clamp.(1 .- sl ./ 0.15, 0, 1)
    fcr = exp.(-dc ./ 300); fw = haswater ? exp.(-dwat ./ 200) : fill(0.0, d.ny, n)
    (s=s, xs=xs, ys=ys, ok=ok, f=(prom=fprom, slope=fsl, cross=fcr, water=fw))
end
function main()
    nulls = Dict(split(l, '\t')[1] => parse.(Float64, split(l, '\t')[7:9]) for l in readlines(joinpath(@__DIR__, "..", "out", "S4", "nulls.tsv"))[2:end])
    io = IOBuffer(); println(io, "site\tweighting\targmax_x\targmax_y\targmax_dist_m\ttop5_area_m2\torigin_in_top5\ttop5_centroid_dist_m\tnull_ec_m\tnull_crossing_m\tnull_ray_m")
    for nm in S.SITES
        F = factors(nm); n = length(F.xs)
        for (wn, w) in WEIGHTS
            sc = F.ok .* (w.prom .* F.f.prom .+ w.slope .* F.f.slope .+ w.cross .* F.f.cross .+ w.water .* F.f.water)
            m, k = findmax(sc); j, i = Tuple(k); ax, ay = F.xs[i], F.ys[j]
            thr = sort(vec(sc); rev=true)[ceil(Int, 0.05*length(sc))]
            top = sc .>= thr .&& F.ok
            oi = round(Int, (0 - F.xs[1]) / 8) + 1; oj = round(Int, (0 - F.ys[1]) / 8) + 1
            cx = sum(F.xs[ii] for jj in 1:n, ii in 1:n if top[jj,ii]) / count(top); cy = sum(F.ys[jj] for jj in 1:n, ii in 1:n if top[jj,ii]) / count(top)
            nl = nulls[nm]
            println(io, join((nm, wn, ax, ay, round(hypot(ax,ay), digits=1), count(top)*64, top[oj,oi], round(hypot(cx,cy), digits=1), round.(nl, digits=1)...), "\t"))
        end
    end
    write(joinpath(@__DIR__, "..", "out", "S5", "table.tsv"), take!(io))
end
main()
