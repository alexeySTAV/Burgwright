using TOML
P = TOML.parsefile(joinpath(@__DIR__, "..", "..", "params.toml"))
for sec in sort(collect(keys(P))), k in sort(collect(keys(P[sec])))
    e = P[sec][k]; v = e["v"]; t = e["tag"]
    (v isa Bool || v isa String || (v isa Vector && !isempty(v) && v[1] isa String)) && continue
    occursin(r"years|knots|snapshots", k) && continue
    m = occursin("proxy", t) || occursin("by eye", t) || occursin("to be calibrated", t) || occursin("cal-S10h", t)
    m && println(sec, ".", k, "\t", v isa Vector ? "vec" : "sc", "\t", first(t, 60))
end
