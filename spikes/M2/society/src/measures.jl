# S2 measures from the snapshots: frontage rent ratio (from the run), noxious near water, growth bearing per century.
function measures(root, res)
    open(joinpath(root, "measures.tsv"), "w") do io
        println(io, "site\trent_max_min_1350\trent_p95_p5_1350\tnoxious_n_1850\tnoxious_within50m_water_1850\tnoxious_n_1930\tnoxious_within50m_water_1930\turban_within50m_water_1930")
        for r in res
            f(y) = JSON3.read(read(joinpath(root, r.name, "$y.json"), String)).parcels
            nx(y) = (P = [p for p in f(y) if p.use == "noxious"]; (length(P), isempty(P) ? NaN : round(count(p -> p.dwater < 50, P)/length(P), digits=2)))
            ub = [p for p in f(1930) if p.use in ("urban", "noxious", "industrial")]
            println(io, join((r.name, round(r.rent[1], digits=1), round(r.rent[2], digits=1), nx(1850)..., nx(1930)..., isempty(ub) ? NaN : round(count(p -> p.dwater < 50, ub)/length(ub), digits=2)), "\t"))
        end
    end
    yrs = [1150, 1250, 1350, 1450, 1550, 1650, 1750, 1850, 1930]
    open(joinpath(root, "growth.tsv"), "w") do io
        println(io, "site\t" * join(("$(yrs[k])-$(yrs[k+1])" for k in 1:length(yrs)-1), "\t") * "\t(bearing deg clockwise from north / shift m of the urban centroid; - = no urban area)")
        for r in res
            c = Tuple{Float64,Float64}[]
            for y in yrs
                P = JSON3.read(read(joinpath(root, r.name, "$y.json"), String)).parcels; w = [p.urban_frac*p.area_m2 for p in P]; sw = sum(w)
                push!(c, sw > 0 ? (sum(w[i]*P[i].cx for i in eachindex(P))/sw, sum(w[i]*P[i].cy for i in eachindex(P))/sw) : (NaN, NaN))
            end
            cell(k) = (dx = c[k+1][1]-c[k][1]; dy = c[k+1][2]-c[k][2]; isnan(dx+dy) ? "-" : hypot(dx, dy) < 5 ? "0/<5" : "$(round(Int, mod(atan(dx, dy)*180/pi, 360)))/$(round(Int, hypot(dx, dy)))")
            println(io, r.name, "\t", join((cell(k) for k in 1:length(yrs)-1), "\t"))
        end
    end
end
