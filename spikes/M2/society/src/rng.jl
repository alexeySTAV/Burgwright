# Counter-based PRNG (SplitMix64 finaliser). Keyed by (seed, stage, entity id, year, k); never by draw order.
@inline function mix64(z::UInt64)
    z = (z ⊻ (z >> 30)) * 0xbf58476d1ce4e5b9
    z = (z ⊻ (z >> 27)) * 0x94d049bb133111eb
    return z ⊻ (z >> 31)
end
@inline function hkey(seed::Integer, stage::Integer, id::UInt64, year::Integer, k::Integer=0)
    h = mix64(UInt64(seed) + 0x9e3779b97f4a7c15)
    h = mix64(h ⊻ (UInt64(stage) * 0xd1342543de82ef95 + 0x1))
    h = mix64(h ⊻ id)
    h = mix64(h ⊻ (UInt64(year + 100000) * 0xa24baed4963ee407))
    h = mix64(h ⊻ (UInt64(k) * 0x9fb21c651e98df25 + 0x7))
    return h
end
"uniform in [0,1)"
@inline rnd(seed, stage, id::UInt64, year=0, k=0) = Float64(hkey(seed, stage, id, year, k) >> 11) * 2.0^-53
@inline child(key::UInt64, b::Integer) = mix64(key ⊻ (UInt64(b) * 0x2545f4914f6cdd1d + 0x55))
