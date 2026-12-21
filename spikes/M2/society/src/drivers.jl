# Exogenous drivers per site (S-R1 tables) and era tables. Tags: [F]/[S]/[K] from sim-site-histories.md, proxy = stand-in.
using TOML
const PARAMS = TOML.parsefile(joinpath(@__DIR__, "..", "params.toml"))
haskey(ENV, "S_FLOOD") && (PARAMS["flood"]["on"]["v"] = ENV["S_FLOOD"] == "1")      # run switches (explicit per run)
haskey(ENV, "S_FOUND") && (PARAMS["founding"]["on"]["v"] = ENV["S_FOUND"] == "1")
haskey(ENV, "S_ASSETS") && (PARAMS["assets"]["on"]["v"] = ENV["S_ASSETS"] == "1")   # S11c
haskey(ENV, "S_RANKFULL") && (PARAMS["founding"]["rank_full"]["v"] = ENV["S_RANKFULL"] == "1")
# S10j: S_ALLON=1 = the calibrated model's switches (as targets.jl tjob: nuclei_lv, nuclei_hh, hinterland, old_core on, money.bind on; [safety] stays as in params.toml = off).
# S_OFF=a,b = then switch those mechanisms off (nuclei_lv nuclei_hh hinterland money old_core founding flood; money off = bind and instrument false = back to the cap). Unset = no change.
get(ENV, "S_ALLON", "") == "1" && (for k in ("nuclei_lv","nuclei_hh","hinterland","old_core"); PARAMS[k]["on"]["v"] = true; end; PARAMS["money"]["bind"]["v"] = true)
for k in split(get(ENV, "S_OFF", ""), ","; keepempty = false)
    k == "founder_road" ? (PARAMS["founding"]["founder_road"]["v"] = false) : k == "money" ? (PARAMS["money"]["bind"]["v"] = false; PARAMS["money"]["instrument"]["v"] = false) : (PARAMS[String(k)]["on"]["v"] = false)
end
pv(sec, key) = PARAMS[sec][key]["v"]

struct Shock; year::Int; frac::Float64; tau::Float64; label::String; end
struct Drv
    name::String; nation::Symbol            # :eng or :boh (Stein am Rhein: :boh = continental, proxy)
    anchors::Vector{Tuple{Int,Float64}}     # (year, persons); population 0 before the first anchor (not yet founded)
    shocks::Vector{Shock}
    railway::Int; enclosure::Int            # enclosure 0 = n/a
    castle::Bool; note::String
end
eng_shocks() = [Shock(1349, pv("shocks","plague_eng_1349"), 25, "Black Death [F]"), Shock(1361, pv("shocks","plague_later_eng"), 15, "1361-2 [F]"), Shock(1471, pv("shocks","plague_later_eng"), 15, "1471 [F]")]
boh_shocks() = [Shock(1380, pv("shocks","plague_boh_1380"), 15, "1380 epidemic [F weak]")]
tyw() = Shock(1634, pv("shocks","tyw_boh"), 30, "Thirty Years War [F]")
const DRIVERS = Dict{String,Drv}(
 "CeskyKrumlov" => Drv("CeskyKrumlov", :boh, [(1253,500.0),(1300,1500.0),(1500,2000.0),(1600,2100.0),(1800,4800.0),(1869,6900.0),(1930,8000.0)],
    boh_shocks(), 1892, 0, true, "foundation c.1253 [F], 1300 proxy, 1585 2000 [F], 1800 [S], 1930 [S]; TYW no effect [F]"),
 "KutnaHora" => Drv("KutnaHora", :boh, [(1260,1000.0),(1289,4000.0),(1300,8000.0),(1500,10000.0),(1800,7000.0),(1869,16565.0),(1930,15500.0)],
    vcat(boh_shocks(), [Shock(1422, 0.25, 15, "1421-24 Hussites, expulsions, fires [F]"), Shock(1713, 0.15, 10, "1713 plague [F]"), tyw()]), 1871, 0, false, "mining from 1260 [F]; 1300/1500 proxy; 1871 railway [K]"),
 "Prachatice" => Drv("Prachatice", :boh, [(1100,150.0),(1300,1500.0),(1500,2500.0),(1800,3400.0),(1869,4911.0),(1930,5926.0)],
    vcat(boh_shocks(), [Shock(1421, 0.40, 30, "Hussite conquest, most inhabitants killed [F]"), tyw()]), 1893, 0, false, "village at 1100 [F] (150 proxy); town 1312 [F]; 1300/1500 proxy"),
 "Tabor" => Drv("Tabor", :boh, [(1420,2500.0),(1500,3000.0),(1800,4700.0),(1869,6717.0),(1930,12600.0)],
    vcat(boh_shocks(), [Shock(1532, 0.10, 10, "fire 1532 [F]"), Shock(1559, 0.10, 10, "fire 1559 [F]"), Shock(1621, 0.10, 15, "siege 1620-21 [F]"), Shock(1648, 0.10, 15, "Swedes 1648 [F]"), tyw()]), 1871, 0, false, "founded 1420 [F]; 1930 town-only proxy 12,600 (19,425 with villages [F])"),
 "Ludlow" => Drv("Ludlow", :eng, [(1120,300.0),(1300,2000.0),(1500,2000.0),(1800,3897.0),(1930,5642.0)],
    vcat(eng_shocks(), [Shock(1459, 0.05, 10, "1459 Lancastrian capture [F]")]), 1852, 1800, true, "castle 1075 [F], planned town 12th c. (1120 proxy); 1300 [K]; 1801/1931 [F]; enclosure proxy"),
 "Salisbury" => Drv("Salisbury", :eng, [(1227,1500.0),(1300,7000.0),(1500,6000.0),(1800,7400.0),(1930,26000.0)],
    eng_shocks(), 1847, 1800, false, "new city 1220-27 [F]; 1300/1500 [K]; 1930 [S]"),
 "Shrewsbury" => Drv("Shrewsbury", :eng, [(1100,2000.0),(1300,4000.0),(1500,4000.0),(1800,14739.0),(1930,32000.0)],
    vcat(eng_shocks(), [Shock(1394, 0.05, 10, "fire 1394 [F]"), Shock(1551, 0.08, 10, "sweating sickness 1551 [F]")]), 1848, 1800, true, "Domesday borough, 252 burgesses [K] -> 2000 proxy; 1300/1500 [K]"),
 "Stamford" => Drv("Stamford", :eng, [(1100,1000.0),(1300,4000.0),(1500,1500.0),(1800,4022.0),(1930,9000.0)],
    eng_shocks(), 1848, 1871, true, "Danelaw borough [F], ~140 burgesses [K] -> 1000 proxy; 1300/1500 [K]; enclosure c.1871 [K weak]"),
 "SteinamRhein" => Drv("SteinamRhein", :boh, [(1100,250.0),(1300,800.0),(1500,1200.0),(1798,1148.0),(1850,1469.0),(1930,2100.0)],
    boh_shocks(), 1875, 0, false, "small priory settlement c.1100 [K] (250 proxy); 1300 proxy; swiss: continental shares (proxy)"),
 "Totnes" => Drv("Totnes", :eng, [(1100,500.0),(1300,1800.0),(1500,1800.0),(1800,2503.0),(1930,4500.0)],
    eng_shocks(), 1847, 1800, true, "~100 burgesses [K] -> 500; 1300/1500 [K]; 1801 [F]"),
 "York" => Drv("York", :eng, [(1100,8500.0),(1300,15000.0),(1500,9000.0),(1800,16846.0),(1930,84000.0)],
    vcat(eng_shocks(), [Shock(1644, 0.05, 10, "siege 1644 [F]")]), 1839, 1800, true, "8-9k after 1069 [K]; 1300/1500 [K]; 1930 84,000 site [S]"),
)

# S9d (amendment 53): who founded the town, and the castle date where the seat predates it. Source: docs/research/sim-site-histories.md (founder per site); pool sites [K] recalled.
# kind: :planted_lord (castle/lordly town), :planted_bishop (cathedral city), :organic (no founder choosing a site). castle_year 0 = none before the town.
const FOUNDING = Dict{String,Tuple{Symbol,Int}}(
 "CeskyKrumlov" => (:planted_lord, 1250),   # [F] castle c.1250 by a Vitkovci branch, town deed 1253 (anchor 1253): seat predates
 "Prachatice" => (:planted_lord, 0),        # [F] new settlement end 13th c., town 1312 (lordly/royal foundation, no earlier castle)
 "Ludlow" => (:planted_lord, 1075),         # [F] castle c.1075 Roger de Lacy, planned town 12th c.
 "Salisbury" => (:planted_bishop, 0),       # [F] 1220 Bp Poore moves the cathedral, charter 1227
 "KutnaHora" => (:organic, 0), "Tabor" => (:organic, 0), "Shrewsbury" => (:organic, 0), "Stamford" => (:organic, 0),
 "SteinamRhein" => (:organic, 0), "Totnes" => (:organic, 0), "York" => (:organic, 0),
 "Beverley" => (:organic, 0), "Freistadt" => (:planted_lord, 0), "Richmond" => (:planted_lord, 1071), "Telc" => (:planted_lord, 0))   # pool [K]: Freistadt c.1220s ducal foundation, Richmond castle 1071 Alan Rufus, Telc lords of Telc c.1300
founding_of(nm) = get(FOUNDING, nm, (:organic, 0))

# piecewise-linear interpolation, flat outside
function interp(xs, ys, x)
    x <= xs[1] && return float(ys[1]); x >= xs[end] && return float(ys[end])
    i = findlast(<=(x), xs); t = (x - xs[i]) / (xs[i+1] - xs[i]); (1-t)*ys[i] + t*ys[i+1]
end
interpv(xs, vs, x) = [interp(xs, [v[j] for v in vs], x) for j in eachindex(vs[1])]

function trend(d::Drv, y)
    a = d.anchors; y < a[1][1] && return 0.0
    y >= a[end][1] && return a[end][2]
    i = findlast(p -> p[1] <= y, a); t = (y - a[i][1]) / (a[i+1][1] - a[i][1])
    exp((1-t)*log(a[i][2]) + t*log(a[i+1][2]))
end
function shockf(d::Drv, y)
    f = 1.0
    for s in d.shocks; y >= s.year && (f *= 1 - s.frac*exp(-(y - s.year)/s.tau)); end
    f
end
popdrv(d::Drv, y) = trend(d, y) * shockf(d, y)

"band shares (sum 1, top..poor) for a nation, year and town size"
function band_shares(d::Drv, y, pop)
    nat = d.nation
    xs = pv("bands", "shares_$(nat)_years"); vs = pv("bands", "shares_$(nat)")
    sh = interpv(xs, vs, y) ./ 100
    if nat == :eng && pop < pv("bands", "smalltown_pop")
        mv = (sh[1] + sh[2]) / 2; sh[1] /= 2; sh[2] /= 2; sh[5] += mv
    end
    sh ./ sum(sh)
end
dens_max(y) = interp(pv("density","years"), pv("density","max"), y)
thr_urban(y) = interp(pv("conversion","thr_years"), pv("conversion","thr_urban"), y)

"largest-remainder integer split of n by weights, each x_i <= cap_i; assumes n <= sum(cap)"
function apport(n::Int, w::Vector{Float64}, cap::Vector{Int})
    x = zeros(Int, length(w)); rem = n
    while rem > 0
        act = [i for i in eachindex(w) if x[i] < cap[i] && w[i] > 0]
        isempty(act) && (act = [i for i in eachindex(w) if x[i] < cap[i]])
        isempty(act) && break
        sw = sum(w[i] for i in act)
        q = Dict(i => (sw > 0 ? rem * w[i]/sw : rem/length(act)) for i in act)
        got = 0
        for i in act; a = min(floor(Int, q[i]), cap[i] - x[i]); x[i] += a; got += a; end
        rem -= got
        rem == 0 && break
        fr = sort(act, by = i -> (-(q[i] - floor(q[i])), i))
        for i in fr
            rem == 0 && break
            if x[i] < cap[i]; x[i] += 1; rem -= 1; end
        end
    end
    x
end

# S10e1 (amendment 54): [money] instrument. Logs only; nothing here feeds back into the loop.
const MLOG = (par = String[], band = String[])
empty_mlog!() = (empty!(MLOG.par); empty!(MLOG.band))
income_b(y) = Float64.(pv("money","income")) .* interp(pv("money","real_years"), pv("money","real_idx"), y)    # GBP per household per year, 1688 pounds
build_m2(y) = pv("money","build_frac") * income_b(y)[3]                                                        # GBP per m2 of floor

# S10e2 (amendment 57): floor area per household (m2) and quality multiplier per band (sim order b1 top .. b5 poor), per era; research table (rows B5..B1), interpolated between era knots
function floor_q(y)
    ys = pv("money","fq_years"); F = pv("money","floor_b"); Q = pv("money","q_b")
    interpv(ys, F, y), interpv(ys, Q, y)
end
