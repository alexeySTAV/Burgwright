
# ---- S9e: render frame follows the town (amendment 53)
# Each era is drawn on the full sim box (+-HLF about box_center, the sim origin); render_era logs the bounds of its urban
# parcels (any household, or castle/institution) in FRAME_LOG. After all eras of a site are drawn, every svg of the site gets
# the SAME viewBox: the union of the urban bounds over eras plus FRAME_MARGIN, squared, clipped to the box (never larger).
const FRAME_LOG = Dict{String,NTuple{4,Float64}}()
const FRAME_MARGIN = 100.0
function urban_bounds(parcels, use, hh)
    x0 = y0 = Inf; x1 = y1 = -Inf
    for (i, p) in enumerate(parcels)
        (sum(@view hh[i, :]) > 0 || use[i] in (:castle, :institution)) || continue
        for q in p.poly; x0 = min(x0, q[1]); x1 = max(x1, q[1]); y0 = min(y0, q[2]); y1 = max(y1, q[2]); end
    end
    (x0, x1, y0, y1)
end
"re-frame the given era svgs (one site) to a common square viewBox; returns (frame in sim m, worst margin of urban bounds inside frame)"
function reframe(paths; half=800.0, sc=0.5)
    b = [FRAME_LOG[p] for p in paths]
    x0 = minimum(x[1] for x in b); x1 = maximum(x[2] for x in b); y0 = minimum(x[3] for x in b); y1 = maximum(x[4] for x in b)
    cx = (x0 + x1)/2; cy = (y0 + y1)/2; h = max(x1 - x0, y1 - y0)/2 + FRAME_MARGIN
    h = min(h, half); cx = clamp(cx, -half + h, half - h); cy = clamp(cy, -half + h, half - h)
    vx = (cx - h + half)*sc; vy = (half - (cy + h))*sc; vw = 2h*sc
    for p in paths
        t = read(p, String)
        m = match(r"<text x=\"6\" y=\"14\"[^>]*>([^<]*)</text>", t); lab = m === nothing ? "" : m.captures[1]
        t = replace(t, r"<text x=\"6\" y=\"14\".*</svg>\s*$"s => "")
        t = replace(t, r"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"\d+\" height=\"\d+\">" => "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"600\" height=\"600\" viewBox=\"$vx $vy $vw $vw\">"; count=1)
        k = vw/600; bx = vx + vw - 12k; by = vy + vw - 10k
        t *= """<text x="$(vx+6k)" y="$(vy+14k)" font-size="$(12k)" font-family="sans-serif">$lab</text><path d="M$(bx - 100sc),$by h$(100sc)" stroke="#000" stroke-width="$(2k)"/><text x="$(bx - 100sc)" y="$(by - 4k)" font-size="$(10k)" font-family="sans-serif">100 m</text></svg>"""
        write(p, t)
    end
    inside = minimum(min(x0 - (cx - h), (cx + h) - x1, y0 - (cy - h), (cy + h) - y1) for _ in 1:1)
    ((cx - h, cx + h, cy - h, cy + h), inside)
end
