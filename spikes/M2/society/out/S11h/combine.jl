# SPDX-License-Identifier: GPL-3.0-or-later
# S11h: shared frame per site, markers, index.html. Run after run_var.jl for assets and pin. julia --project=. out/S11h/combine.jl
include(joinpath(@__DIR__, "..", "..", "src", "society.jl"))
using Serialization
const HL = Main.Society.HALF; sc = 0.5; half = 800.0
M = Dict(v => deserialize(joinpath(@__DIR__, v, "meta.jls")) for v in ("assets", "pin"))
dist(a, b) = round(hypot(a[1]-b[1], a[2]-b[2]), digits=0)
rows = String[]; cells = Dict{Tuple{String,String},String}()
for nm in ("Ludlow", "Salisbury")
    b = [M[v][nm].bounds for v in ("assets", "pin")]
    x0 = minimum(x[1] for x in b); x1 = maximum(x[2] for x in b); y0 = minimum(x[3] for x in b); y1 = maximum(x[4] for x in b)
    cx = (x0+x1)/2; cy = (y0+y1)/2; h = min(max(x1-x0, y1-y0)/2 + 100.0, half); cx = clamp(cx, -half+h, half-h); cy = clamp(cy, -half+h, half-h)
    vx = (cx-h+HL)*sc; vy = (HL-(cy+h))*sc; vw = 2h*sc; k = vw/600
    for v in ("assets", "pin")
        m = M[v][nm]; t = read(m.svg, String); lab = v
        t = replace(t, r"<text x=\"6\" y=\"14\".*</svg>\s*$"s => "")
        t = replace(t, r"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"\d+\" height=\"\d+\">" => "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"600\" height=\"600\" viewBox=\"$vx $vy $vw $vw\">"; count=1)
        px(p) = ((p[1]+HL)*sc, (HL-p[2])*sc)
        o = px((-m.bc[1], -m.bc[2])); mk = px(m.mkt); mn = px(m.manor); ch = px(m.csite)
        r = 7k
        t *= """<circle cx="$(o[1])" cy="$(o[2])" r="$(r)" fill="none" stroke="#000" stroke-width="$(2k)"/><text x="$(o[1]+r+2k)" y="$(o[2]-r)" font-size="$(11k)" font-family="sans-serif">origin</text>
<path d="M$(mk[1]-r),$(mk[2]) h$(2r) M$(mk[1]),$(mk[2]-r) v$(2r)" stroke="#d00" stroke-width="$(3k)"/><text x="$(mk[1]+r)" y="$(mk[2]+14k)" font-size="$(11k)" font-family="sans-serif" fill="#d00">market</text>
<rect x="$(mn[1]-r/2)" y="$(mn[2]-r/2)" width="$(r)" height="$(r)" fill="#fc0" stroke="#000" stroke-width="$(1.5k)"/><text x="$(mn[1]+r)" y="$(mn[2]+4k)" font-size="$(11k)" font-family="sans-serif">manor</text>
<polygon points="$(ch[1]),$(ch[2]-r) $(ch[1]+r),$(ch[2]+r) $(ch[1]-r),$(ch[2]+r)" fill="#09c" stroke="#000" stroke-width="$(1.5k)"/><text x="$(ch[1]+r)" y="$(ch[2]+r+8k)" font-size="$(11k)" font-family="sans-serif">church</text>
<text x="$(vx+6k)" y="$(vy+14k)" font-size="$(12k)" font-family="sans-serif">$nm 1850 $lab</text><path d="M$(vx+vw-12k-50),$(vy+vw-10k) h50" stroke="#000" stroke-width="$(2k)"/><text x="$(vx+vw-12k-50)" y="$(vy+vw-14k)" font-size="$(10k)" font-family="sans-serif">100 m</text></svg>"""
        write(joinpath(@__DIR__, "$(nm)_$(v).svg"), t); cells[(nm, v)] = t
        println(nm, " ", v, " market-origin ", dist(m.mkt, (-m.bc[1], -m.bc[2])), " m; manor-market ", dist(m.manor, m.mkt), " m; church-market ", dist(m.csite, m.mkt), " m")
    end
end
tsv = [split(l, "\t") for l in readlines(joinpath(@__DIR__, "..", "S11", "compare.tsv"))]
tbl = join(("<tr>" * join(((i == 1 || j == 1 ? "<th>" : "<td>") * (startswith(c, "# ") ? c[3:end] : c) * (i == 1 || j == 1 ? "</th>" : "</td>") for (j, c) in enumerate(r)), "") * "</tr>" for (i, r) in enumerate(tsv) if !startswith(r[1], "#")), "\n")
cap(nm, v) = "<figure>$(cells[(nm, v)])<figcaption>$nm $v</figcaption></figure>"
html = """<!doctype html><html><head><meta charset="utf-8"><title>S11h</title><style>body{font-family:sans-serif;margin:10px}.g{display:grid;grid-template-columns:600px 600px;gap:8px}figure{margin:0}figcaption{font-size:12px}svg{border:1px solid #999;width:600px;height:600px}table{border-collapse:collapse;font-size:12px;margin-top:14px}td,th{border:1px solid #aaa;padding:2px 6px;text-align:right}th{background:#eee}</style></head><body>
<div class="g">$(cap("Ludlow","assets"))$(cap("Ludlow","pin"))$(cap("Salisbury","assets"))$(cap("Salisbury","pin"))</div>
<table>
$tbl
</table></body></html>"""
write(joinpath(@__DIR__, "index.html"), html)
