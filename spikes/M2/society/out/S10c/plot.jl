# julia --project=. out/S10c/plot.jl  -> profiles.svg, summary.tsv, plus gallery numbers (reads res-*-A.jls on/off)
using Serialization, Statistics
sites = ["Ludlow","Prachatice","SteinamRhein"]; D(a, b) = 1.2*hypot(a[1]-b[1], a[2]-b[2])
rd(f) = deserialize(f)
svg = IOBuffer(); W = 300; H = 190; npan = 0
println(svg, "<svg xmlns='http://www.w3.org/2000/svg' width='$(2*W*2)' height='$(H*3)' font-size='10' font-family='sans-serif'>")
io = open(joinpath(@__DIR__, "summary.tsv"), "w"); io2 = open(joinpath(@__DIR__, "g6b.tsv"), "w")
println(io, "site\tseed\tyear\tnucleus\tpeak_term_over_agg_peak_band1\tpeak_mixed_over_agg_peak\tterm_at_0\tterm_at_200\tterm_at_400\tG6b_manor_off\tG6b_manor_on\tG6b_church_off\tG6b_church_on")
for (si, nm) in enumerate(sites), (yi, y) in enumerate((1350, 1850))
    on = rd(joinpath(@__DIR__, "res-$nm-1-on-A.jls")); off = rd(joinpath(@__DIR__, "res-$nm-1-off-A.jls"))
    a = on.snap[y].lvd; b = off.snap[y].lvd
    ox = (yi-1)*2W + 40; oy = (si-1)*H + 10
    for (ki, (nuc, lab)) in enumerate(((a.manor, "seat"), (a.csite, "church")))
        x0 = ox + (ki-1)*W; keep = [i for i in eachindex(a.c) if a.role[i] != :water]
        d = [D(a.c[i], nuc) for i in keep]
        ymax = max(maximum(a.lv[keep]), maximum(b.lv[keep]), 1e-9)
        println(svg, "<rect x='$x0' y='$oy' width='$(W-50)' height='$(H-30)' fill='none' stroke='#999'/><text x='$x0' y='$(oy-1)'>$nm $y $lab (red on, grey off, blue term x lv-scale)</text>")
        for (v, col) in ((b.lv, "#999"), (a.lv, "#c33"))
            for (j, i) in enumerate(keep); d[j] > 1000 && continue
                println(svg, "<circle cx='$(x0 + d[j]/1000*(W-50))' cy='$(oy + (H-30)*(1 - v[i]/ymax))' r='1.3' fill='$col'/>"); end
        end
        for (j, i) in enumerate(keep); d[j] > 1000 && continue
            println(svg, "<circle cx='$(x0 + d[j]/1000*(W-50))' cy='$(oy + (H-30)*(1 - a.nt[i]/max(maximum(a.nt[keep]),1e-9)))' r='1.0' fill='#36c' opacity='0.5'/>"); end
    end
    ntm = maximum(a.nt); ntt = maximum(a.nttop); aggp = 0.8
    near(nuc, r) = (k = [i for i in eachindex(a.c) if abs(D(a.c[i], nuc) - r) < 60 && a.role[i] != :water]; isempty(k) ? NaN : mean(a.nt[k]))
    g(r, y_, k) = on.snap[y_].g6 === nothing ? NaN : getfield(r.snap[y_].g6, k)
    println(io, join((nm, 1, y, "both", round(ntt/aggp, digits=3), round(ntm/aggp, digits=3), round(near(a.manor, 0),digits=4), round(near(a.manor,200),digits=4), round(near(a.manor,400),digits=4), "", "", "", ""), "\t"))
end
fc(r) = (k = findfirst(t -> t[2].core, r.g6all); k === nothing ? (NaN, NaN, 0) : (r.g6all[k][2].dm, r.g6all[k][2].dc, r.g6all[k][1]))
println(io2, "site\tseed\tdm_off\tdc_off\tdm_on\tdc_on\tcore_year_off\tcore_year_on")
for nm in sites, sd in 1:3
    a = fc(rd(joinpath(@__DIR__, "res-$nm-$sd-off-A.jls"))); b = fc(rd(joinpath(@__DIR__, "res-$nm-$sd-on-A.jls")))
    println(io2, join((nm, sd, round(a[1],digits=0), round(a[2],digits=0), round(b[1],digits=0), round(b[2],digits=0), a[3], b[3]), "\t"))
end
println(svg, "</svg>"); close(io); close(io2); write(joinpath(@__DIR__, "profiles.svg"), String(take!(svg)))
