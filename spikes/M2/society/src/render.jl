const ROLECOL = Dict(:lord => "#c0504d", :church => "#8064a2", :commons => "#9bbb59", :water => "#8fb8de", :peasant => "#e8d9a8")
const SCALE = 0.6
sx(x) = round((x + HALF) * SCALE, digits=1)
sy(y) = round((HALF - y) * SCALE, digits=1)
function render_svg(path, s::Site, parcels, g::Graph, ue, chosen, ent, manor)
    W = round(Int, 2HALF*SCALE)
    io = IOBuffer()
    println(io, """<svg xmlns="http://www.w3.org/2000/svg" width="$W" height="$W" viewBox="0 0 $W $W"><rect width="$W" height="$W" fill="#fff"/>""")
    for p in parcels
        col = ROLECOL[p.role]
        if p.role == :peasant
            col = ("#ead9a6", "#e2d098", "#efe2b8", "#dccb8e")[1 + p.owner % 4]
        end
        pts = join(("$(sx(q[1])),$(sy(q[2]))" for q in p.poly), " ")
        println(io, """<polygon points="$pts" fill="$col" stroke="#0004" stroke-width="0.4"/>""")
    end
    for rings in s.wpolys
        d = join((string("M", join(("$(sx(q[1])),$(sy(q[2]))" for q in r), "L"), "Z") for r in rings))
        println(io, """<path d="$d" fill="#4a90d9" fill-opacity="0.55" fill-rule="evenodd" stroke="#2a6db0" stroke-width="0.5"/>""")
    end
    for (pl, w) in s.rivers
        println(io, """<polyline points="$(join(("$(sx(q[1])),$(sy(q[2]))" for q in pl), " "))" fill="none" stroke="#2a6db0" stroke-width="$(round(max(1.0, w*SCALE*0.7), digits=1))" stroke-opacity="0.8"/>""")
    end
    for (u, v) in ue
        a = g.vx[u]; b = g.vx[v]
        br = any(x -> x[1] == v && x[3], g.adj[u])
        println(io, """<line x1="$(sx(a[1]))" y1="$(sy(a[2]))" x2="$(sx(b[1]))" y2="$(sy(b[2]))" stroke="$(br ? "#d00" : "#222")" stroke-width="$(br ? 3.0 : 2.0)"/>""")
    end
    for (p, kind, _) in s.crossings
        println(io, """<rect x="$(sx(p[1])-3)" y="$(sy(p[2])-3)" width="6" height="6" fill="#fff" stroke="#d00" stroke-width="1.2"/>""")
    end
    for v in chosen
        println(io, """<circle cx="$(sx(g.vx[v][1]))" cy="$(sy(g.vx[v][2]))" r="6" fill="#f90" stroke="#000" stroke-width="1"/>""")
    end
    for (e, _) in s.entries
        x = sx(e[1]); y = sy(e[2])
        println(io, """<polygon points="$x,$(y-7) $(x-6),$(y+5) $(x+6),$(y+5)" fill="#000"/>""")
    end
    m = manor; println(io, """<path d="M$(sx(m[1])-5),$(sy(m[2])) h10 M$(sx(m[1])),$(sy(m[2])-5) v10" stroke="#a00" stroke-width="2"/>""")
    println(io, """<text x="8" y="16" font-family="sans-serif" font-size="13">$(s.name)</text><line x1="8" y1="$(W-12)" x2="$(8+500*SCALE)" y2="$(W-12)" stroke="#000" stroke-width="2"/><text x="8" y="$(W-16)" font-family="sans-serif" font-size="11">500 m</text></svg>""")
    write(path, take!(io))
end
