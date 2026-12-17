# S2 sheet: era maps (svg -> png via rsvg-convert) and the review board. Re-render without re-simulating:
#   julia --project=. src/sheet.jl      (reads out/S2/<site>/<year>.svg, makes png + sheets + board.html)
if !isdefined(Main, :Society)
    using Pkg; Pkg.activate(joinpath(@__DIR__, ".."))
    include(joinpath(@__DIR__, "Society.jl"))
end
using JSON3
const BCOL = ["#6a2a8a", "#b0407a", "#d9803a", "#e8c35a", "#7a8a92"]
const ERAS = [1250, 1450, 1650, 1850, 1930]
const SHEET_SITES = ["CeskyKrumlov","KutnaHora","Ludlow","Prachatice","Salisbury","Shrewsbury","Stamford","SteinamRhein","Tabor","Totnes","York"]
const BOH = Set(["CeskyKrumlov","KutnaHora","Prachatice","Tabor"])
function meancol(h)
    tot = sum(h); tot == 0 && return "#ccc"; m = sum(h[b]*b for b in 1:5)/tot; lo = clamp(floor(Int, m), 1, 4); f = m - lo
    c(s) = parse.(Int, (s[2:3], s[4:5], s[6:7]), base=16); a = c(BCOL[lo]); b = c(BCOL[lo+1])
    "#" * join((string(round(Int, (1-f)*a[k] + f*b[k]), base=16, pad=2) for k in 1:3))
end
const HLF = 500.0
"era map: colour = mean band of the households (purple top .. grey poor), opacity = persons per built ha / era max density; urban use is the route-frontage band (width 2 x depth x share of the band filled)"
function render_era(path, nm, y, s, parcels, use, hh, uphi, gphi, fc, net, mp, station, depth, dmax)
    sc = 0.5; HL = Society.HALF; W = round(Int, 2HL*sc); sx(x) = round((x+HL)*sc, digits=1); sy(y) = round((HL-y)*sc, digits=1); io = IOBuffer()   # S9e: whole sim box (was +-HLF = 500 m)
    println(io, """<svg xmlns="http://www.w3.org/2000/svg" width="$W" height="$W"><defs>""")
    for (i, p) in enumerate(parcels); println(io, """<clipPath id="c$i"><polygon points="$(join(("$(sx(q[1])),$(sy(q[2]))" for q in p.poly), " "))"/></clipPath>"""); end
    println(io, """</defs><rect width="$W" height="$W" fill="#fff"/>""")
    isdefined(Main, :FRAME_LOG) && (Main.FRAME_LOG[path] = urban_bounds(parcels, use, hh))   # S9e: bounds of built parcels, for the per-site frame
    routes = join((string("M", join(("$(sx(q[1])),$(sy(q[2]))" for q in P), "L")) for P in net.polys), " ")
    for (i, p) in enumerate(parcels)
        u = use[i]; pts = join(("$(sx(q[1])),$(sy(q[2]))" for q in p.poly), " ")
        base = u == :water ? "#8fb8de" : u == :commons ? "#cfe0b0" : u in (:castle, :institution) ? "#333" : "#f0e6c4"
        println(io, """<polygon points="$pts" fill="$base" stroke="#0002" stroke-width="0.3"/>""")
        (u in (:castle, :institution, :water)) && continue
        tot = uphi[i] + gphi[i]; tot > 0 || continue
        persons = sum(hh[i,b]*[7.0,5.8,4.8,4.3,3.6][b] for b in 1:5)
        op = persons > 0 ? clamp(0.35 + 0.65*persons/(p.area*(1-p.wet)*tot/1e4)/dmax, 0.35, 1.0) : 0.25
        col = u == :noxious ? "#8a4b14" : u == :industrial ? "#444" : persons > 0 ? meancol(hh[i,:]) : "#bbb"
        if u == :garden || fc[i] <= 0
            w = 2depth*sc*min(1.0, tot/max(fc[i], 1e-9)); fcol = "#bcd9a0"; op = 0.8
            println(io, """<g clip-path="url(#c$i)"><path d="$routes" fill="none" stroke="$fcol" stroke-opacity="$op" stroke-width="$(round(w, digits=1))"/></g>""")
        else
            w = 2depth*sc*min(1.0, tot/max(fc[i], 1e-9))
            println(io, """<g clip-path="url(#c$i)"><path d="$routes" fill="none" stroke="$col" stroke-opacity="$(round(op, digits=2))" stroke-width="$(round(w, digits=1))"/></g>""")
            u == :noxious && println(io, """<polygon points="$pts" fill="none" stroke="#a30" stroke-width="1.6"/>""")
            u == :industrial && println(io, """<polygon points="$pts" fill="none" stroke="#000" stroke-width="1.6" stroke-dasharray="4 2"/>""")
        end
    end
    for rings in s.wpolys
        d = join((string("M", join(("$(sx(q[1])),$(sy(q[2]))" for q in r), "L"), "Z") for r in rings))
        println(io, """<path d="$d" fill="#4a90d9" fill-opacity="0.5" fill-rule="evenodd"/>""")
    end
    println(io, """<path d="$routes" fill="none" stroke="#222" stroke-width="0.8"/>""")
    println(io, """<path d="M$(sx(mp[1])-6),$(sy(mp[2])) h12 M$(sx(mp[1])),$(sy(mp[2])-6) v12" stroke="#d00" stroke-width="2.5"/>""")
    y >= 1850 && println(io, """<circle cx="$(sx(station[1]))" cy="$(sy(station[2]))" r="4" fill="#06c"/>""")
    println(io, """<text x="6" y="14" font-size="12" font-family="sans-serif">$nm $y</text><path d="M$(W-60),$(W-10) h50" stroke="#000" stroke-width="2"/><text x="$(W-60)" y="$(W-14)" font-size="10" font-family="sans-serif">100 m</text></svg>""")
    write(path, take!(io))
end

"reference panel for a site without a historic image: built_extent_1930 over the water, labelled"
function noref_svg(path, nm)
    s = Society.load_site(joinpath(Society.SITEDIR, nm * ".json")); meta = JSON3.read(read(joinpath(Society.SITEDIR, nm * ".json"), String))
    sc = 0.5; W = 500; sx(x) = round((x+HLF)*sc, digits=1); sy(y) = round((HLF-y)*sc, digits=1); io = IOBuffer()
    println(io, """<svg xmlns="http://www.w3.org/2000/svg" width="$W" height="$W"><rect width="$W" height="$W" fill="#f4f4f4"/>""")
    for rings in s.wpolys
        d = join((string("M", join(("$(sx(q[1])),$(sy(q[2]))" for q in r), "L"), "Z") for r in rings))
        println(io, """<path d="$d" fill="#4a90d9" fill-opacity="0.5" fill-rule="evenodd"/>""")
    end
    println(io, """<polygon points="$(join(("$(sx(q[1])),$(sy(q[2]))" for q in meta.built_extent_1930.polygon), " "))" fill="#d9803a" fill-opacity="0.3" stroke="#a50" stroke-width="1.5"/>""")
    println(io, """<text x="6" y="14" font-size="12" font-family="sans-serif">$nm: no historic reference (built_extent_1930 only)</text></svg>""")
    write(path, take!(io))
end

function sheet_main(root; strip = ["Ludlow", "Shrewsbury", "Tabor", "KutnaHora"])
    root = normpath(root); refdir = normpath(joinpath(@__DIR__, "..", "ref", "cache"))
    for nm in SHEET_SITES, y in ERAS; run(`rsvg-convert -o $(joinpath(root, nm, "$y.png")) $(joinpath(root, nm, "$y.svg"))`); end
    for nm in strip, sd in (2, 3); run(`rsvg-convert -o $(joinpath(root, "$(nm)_s$sd", "1850.png")) $(joinpath(root, "$(nm)_s$sd", "1850.svg"))`); end
    hasref(nm) = isfile(joinpath(refdir, nm * ".png"))
    for nm in SHEET_SITES; hasref(nm) || (noref_svg(joinpath(root, nm, "noref.svg"), nm); run(`rsvg-convert -o $(joinpath(root, nm, "noref.png")) $(joinpath(root, nm, "noref.svg"))`)); end
    refimg(nm, up) = hasref(nm) ? """<figure><img src="$(up)../../ref/cache/$nm.png" width="500"><figcaption>$nm reference c.1880s (same scale)</figcaption></figure>""" :
                                  """<figure><img src="$(up)$nm/noref.png" width="500"><figcaption>no historic reference (built_extent_1930 only)</figcaption></figure>"""
    css = "<style>body{font-family:sans-serif;margin:8px}figure{display:inline-block;margin:2px;vertical-align:top}figcaption{font-size:11px}img{border:1px solid #999}h2{margin:14px 0 2px}.row{white-space:nowrap}.lg span{display:inline-block;padding:1px 6px;margin-right:4px;color:#fff;font-size:12px}</style>"
    leg = """<div class="lg"><span style="background:#6a2a8a">top</span><span style="background:#b0407a">upper-mid</span><span style="background:#d9803a">mid</span><span style="background:#e8c35a;color:#000">lower-mid</span><span style="background:#7a8a92">poor</span><span style="background:#8a4b14">noxious</span><span style="background:#444">industrial</span><span style="background:#333">institution/castle</span><span style="background:#bcd9a0;color:#000">garden</span> colour = mean band of the households in the frontage band; opacity = density; red cross = market; blue dot = station (1850+). All maps 500 px = 1000 m. Reference images are local (gitignored cache).</div>"""
    for nm in SHEET_SITES
        sh = "<html><head>$css</head><body><h2>$nm</h2>$leg<div class=row>" * join(("""<figure><img src="$y.png" width="500"><figcaption>$y</figcaption></figure>""" for y in ERAS[1:4]), "") * refimg(nm, "../") * """<figure><img src="1930.png" width="500"><figcaption>1930</figcaption></figure></div></body></html>"""
        write(joinpath(root, nm, "sheet.html"), sh)
    end
    b = "<html><head>$css</head><body><h1>S2 board (seed 1; sites in alphabetical order)</h1>$leg"
    for nm in SHEET_SITES
        b *= "<h2><a href=\"$nm/sheet.html\">$nm</a></h2><div class=row>" * join(("""<figure><img src="$nm/$y.png" width="300"><figcaption>$y</figcaption></figure>""" for y in ERAS[1:4]), "")
        b *= replace(refimg(nm, ""), "width=\"500\"" => "width=\"300\"") * """<figure><img src="$nm/1930.png" width="300"><figcaption>1930</figcaption></figure></div>"""
    end
    b *= "<h1>Seed strip, 1850 (seeds 1, 2, 3)</h1><div class=row>"
    for nm in strip
        b *= "<div>" * join(("""<figure><img src="$(sd == 1 ? nm : nm * "_s$sd")/1850.png" width="300"><figcaption>$nm seed $sd</figcaption></figure>""" for sd in 1:3), "") * "</div>"
    end
    write(joinpath(root, "board.html"), b * "</body></html>")
end
if abspath(PROGRAM_FILE) == (@__FILE__); sheet_main(joinpath(@__DIR__, "..", "out", "S2")); end
