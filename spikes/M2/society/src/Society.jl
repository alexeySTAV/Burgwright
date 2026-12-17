module Society
using JSON3
include("rng.jl"); include("cadastre.jl"); include("routes.jl")
const SITES = ["CeskyKrumlov","KutnaHora","Ludlow","Prachatice","Salisbury","Shrewsbury","Stamford","SteinamRhein","Tabor","Totnes","York"]
const BOHEMIAN = Set(["CeskyKrumlov","KutnaHora","Prachatice","Tabor"])
const SITEDIR = get(ENV, "S_SITEDIR", normpath(joinpath(@__DIR__, "..", "..", "realdata", "sites")))   # S7: env override for the pool dir

# S-DEM: height grid per site (ref/cache/dem/<site>.bin, float32 LE, row-major, row j = y0+cell*j, col i = x0+cell*i; built by ref/dem.py).
# No model use yet. `load_dem(name)` returns nothing when the grid is absent.
const DEMDIR = normpath(joinpath(@__DIR__, "..", "ref"))
struct DEM; x0::Float64; y0::Float64; cell::Float64; nx::Int; ny::Int; h::Matrix{Float32}; end   # h[j,i]
function load_dem(name)
    f = joinpath(DEMDIR, "cache", "dem", name * ".bin"); isfile(f) || return nothing
    ix = JSON3.read(read(joinpath(DEMDIR, "dem_index.json"), String))[Symbol(name)]
    nx, ny = Int(ix.nx), Int(ix.ny); h = Matrix{Float32}(undef, nx, ny); read!(f, h)   # file is row-major (j,i): read as (i,j) then transpose
    bc = JSON3.read(read(joinpath(SITEDIR, name * ".json"), String)).box_center   # S9b2: dem bounds are origin-frame; shift to the box-centred sim frame
    DEM(Float64(ix.bounds[1]) - Float64(bc[1]), Float64(ix.bounds[2]) - Float64(bc[2]), Float64(ix.cell), nx, ny, permutedims(h))
end
function height(d::DEM, x, y)   # bilinear; clamped to the grid
    u = clamp((x - d.x0) / d.cell, 0, d.nx - 1.000001); v = clamp((y - d.y0) / d.cell, 0, d.ny - 1.000001)
    i = floor(Int, u); j = floor(Int, v); fu = u - i; fv = v - j
    Float64((1-fu)*(1-fv)*d.h[j+1,i+1] + fu*(1-fv)*d.h[j+1,i+2] + (1-fu)*fv*d.h[j+2,i+1] + fu*fv*d.h[j+2,i+2])
end
function slope(d::DEM, x, y)    # rise over run, central difference over 2 cells
    e = d.cell; gx = (height(d, x+e, y) - height(d, x-e, y)) / 2e; gy = (height(d, x, y+e) - height(d, x, y-e)) / 2e
    sqrt(gx^2 + gy^2)
end

const ROLECOL = Dict(:lord => "#c0504d", :church => "#8064a2", :commons => "#9bbb59", :water => "#8fb8de", :peasant => "#e8d9a8")
const SCALE = 0.6
sx(x) = round((x + HALF) * SCALE, digits=1)
sy(y) = round((HALF - y) * SCALE, digits=1)
# S0b render: same style as S0, routes on top, unconnected entries / crossings flagged red
function render2(path, s::Site, parcels, net::Net, cands, manor)
    W = round(Int, 2HALF*SCALE); io = IOBuffer()
    println(io, """<svg xmlns="http://www.w3.org/2000/svg" width="$W" height="$W" viewBox="0 0 $W $W"><rect width="$W" height="$W" fill="#fff"/>""")
    for p in parcels
        col = ROLECOL[p.role]
        p.role == :peasant && (col = ("#ead9a6", "#e2d098", "#efe2b8", "#dccb8e")[1 + p.owner % 4])
        println(io, """<polygon points="$(join(("$(sx(q[1])),$(sy(q[2]))" for q in p.poly), " "))" fill="$col" stroke="#0004" stroke-width="0.4"/>""")
    end
    for rings in s.wpolys
        d = join((string("M", join(("$(sx(q[1])),$(sy(q[2]))" for q in r), "L"), "Z") for r in rings))
        println(io, """<path d="$d" fill="#4a90d9" fill-opacity="0.55" fill-rule="evenodd" stroke="#2a6db0" stroke-width="0.5"/>""")
    end
    for (pl, w) in s.rivers
        println(io, """<polyline points="$(join(("$(sx(q[1])),$(sy(q[2]))" for q in pl), " "))" fill="none" stroke="#2a6db0" stroke-width="$(round(max(1.0, w*SCALE*0.7), digits=1))" stroke-opacity="0.8"/>""")
    end
    for (P, br) in zip(net.polys, net.isbridge)
        println(io, """<polyline points="$(join(("$(sx(q[1])),$(sy(q[2]))" for q in P), " "))" fill="none" stroke="$(br ? "#d00" : "#222")" stroke-width="$(br ? 3.0 : 2.0)" stroke-linejoin="round"/>""")
    end
    for ((p, _, _), ok) in zip(s.crossings, net.cross_ok)
        println(io, """<rect x="$(sx(p[1])-3)" y="$(sy(p[2])-3)" width="6" height="6" fill="$(ok ? "#fff" : "#f00")" stroke="#d00" stroke-width="1.2"/>""")
    end
    for v in cands
        println(io, """<circle cx="$(sx(net.nodes[v][1]))" cy="$(sy(net.nodes[v][2]))" r="6" fill="#f90" stroke="#000" stroke-width="1"/>""")
    end
    for ((e, _), ok) in zip(s.entries, net.entry_ok)
        x = sx(e[1]); y = sy(e[2])
        println(io, """<polygon points="$x,$(y-7) $(x-6),$(y+5) $(x+6),$(y+5)" fill="$(ok ? "#000" : "#f00")" stroke="$(ok ? "none" : "#800")"/>""")
    end
    m = manor; println(io, """<path d="M$(sx(m[1])-5),$(sy(m[2])) h10 M$(sx(m[1])),$(sy(m[2])-5) v10" stroke="#a00" stroke-width="2"/>""")
    println(io, """<text x="8" y="16" font-family="sans-serif" font-size="13">$(s.name) (S0b)</text><line x1="8" y1="$(W-12)" x2="$(8+500*SCALE)" y2="$(W-12)" stroke="#000" stroke-width="2"/><text x="8" y="$(W-16)" font-family="sans-serif" font-size="11">500 m</text></svg>""")
    write(path, take!(io))
end

function run_s0(outdir; seed=1, sites=SITES)
    mkpath(outdir); rep = String[]
    for nm in sites
        t0 = time()
        s = load_site(joinpath(SITEDIR, nm * ".json")); M = build_mask(s)
        bo = nm in BOHEMIAN
        net = build_net(s, M, seed)
        parcels, ec, manor = synth(s, M, seed, bo, net)
        gap, ov, dA = coverage_check(parcels)
        cands = market_cands(net, s)
        render2(joinpath(outdir, nm * ".svg"), s, parcels, net, cands, manor)
        open(joinpath(outdir, "parcels-$nm.tsv"), "w") do io
            for p in parcels
                c = pcent(p.poly)
                println(io, join((p.id, string(p.key, base=16), p.role, p.owner, p.kind, round(p.area, digits=2), round(p.wet, digits=3), round(c[1], digits=2), round(c[2], digits=2)), "\t"))
            end
        end
        open(joinpath(outdir, "routes-$nm.tsv"), "w") do io
            for (P, br) in zip(net.polys, net.isbridge); println(io, br ? "bridge" : "route", "\t", join((string(round(q[1], digits=1), ",", round(q[2], digits=1)) for q in P), " ")); end
            for v in cands; println(io, "cand\t", round.(net.nodes[v], digits=2)); end
        end
        field = [p for p in parcels if p.role == :peasant]
        strips = bo ? count(p -> p.kind == :lan, parcels) : 0
        mfa = isempty(field) ? 0.0 : sum(p.area for p in field)/length(field)
        eo = "$(count(net.entry_ok))/$(length(s.entries))"; co = "$(count(net.cross_ok))/$(length(s.crossings))"
        push!(rep, join((nm, bo ? "B" : "A+C", length(parcels), length(field), round(mfa, digits=0), strips, round(route_len(net), digits=0), round(max_turn100(net), digits=0), eo, co, length(cands), net.xing, round(gap, digits=1), round(ov, digits=1), round(dA, digits=3)), "\t"))
        println(rep[end], "\t", round(time()-t0, digits=1), " s"); flush(stdout)
    end
    write(joinpath(outdir, "report.tsv"), "site\tmethod\tparcels\tpeasant_parcels\tmean_field_m2\tB_strips\troute_m\tmax_turn_deg_per100m\tentries_ok\tcrossings_ok\tmarket_cands\troute_xings\tgap_m2\toverlap_m2\tareasum_minus_box_m2\n" * join(rep, "\n") * "\n")
end
end
