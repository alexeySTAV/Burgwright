# Known failures

Every test or check that is currently red, and the card that owns its fix. CI triage reports
only failures **not** on this list; a red test with no owner is a finding.

| Test / job | Since (SHA or date) | Symptom (one line) | Owning card | Expected fixed by |
|------------|---------------------|--------------------|-------------|-------------------|
| sweep (built-cover): built cover of core and suburb districts lies in §6.6's ranges | 5314579 (CI 48560674968) | town: core built cover median 0.278 outside [0.35,0.5] (0.292, 0.278, 0.264, 0.295, 0.277) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (baroque): baroque-residenz: walls kept, palace, fan, regular Neustadt | 5314579 (CI 48560674968) | baroque-residenz s4 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (landfirst): landfirst: block conservation (INV-T3; the old-code losses keep lots of their use) | 5314579 (CI 48560674968) | city s0: block town.0.b10 is only unbuildable gardens | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-baroque-residenz-a): baroque-residenz s4: generates, zero violations, valid | 5314579 (CI 48560674968) | baroque-residenz s4 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-baroque-residenz-a): baroque-residenz s10: generates, zero violations, valid | 5314579 (CI 48560674968) | baroque-residenz s10 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-planned-city-a): planned-city s0: generates, zero violations, valid | 5314579 (CI 48560674968) | planned-city s0: orientation peaks [80]° do not include two >= 15° apart holding >= 10% each (mod 90°) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-planned-city-a): planned-city s10: generates, zero violations, valid | 5314579 (CI 48560674968) | planned-city s10: orientation peaks [80]° do not include two >= 15° apart holding >= 10% each (mod 90°) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-haussmann-city-a): haussmann-city s18: generates, zero violations, valid | 5314579 (CI 48560674968) | haussmann-city s18 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-haussmann-city-a): haussmann-city shard 0: block shape (§6.4), built cover (§6.5), density (§8.2) | 5314579 (CI 48560674968) | haussmann-city: no seed generated a planned layer | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-grid-port-a): grid-port s12: generates, zero violations, valid | 5314579 (CI 48560674968) | grid-port s12 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-grid-port-a): grid-port s16: generates, zero violations, valid | 5314579 (CI 48560674968) | grid-port s16 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (lots-sound): lots-sound: port-town | 5314579 (CI 48560674968) | port-town: 1 hair-tail lots | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (landvalue-town): landvalue port-town: rank bands (§6.5.1 step 8) | 5314579 (CI 48560674968) | port-town s0: rank 4 beyond 0.6 R_core 37% (>= 80) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (landvalue-town): landvalue city: rank bands (§6.5.1 step 8) | 5314579 (CI 48560674968) | city s2: rank 1 beyond 0.6 R_core 3.5% | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-planned-city-b): planned-city s9: generates, zero violations, valid | 5314579 (CI 48560674968) | planned-city s9: orientation peaks [80]° do not include two >= 15° apart holding >= 10% each (mod 90°) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-planned-city-b): planned-city s15: generates, zero violations, valid | 5314579 (CI 48560674968) | planned-city s15: orientation peaks [0]° do not include two >= 15° apart holding >= 10% each (mod 90°) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-haussmann-city-b): haussmann-city s17: generates, zero violations, valid | 5314579 (CI 48560674968) | haussmann-city s17 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-haussmann-city-b): haussmann-city s19: generates, zero violations, valid | 5314579 (CI 48560674968) | haussmann-city s19 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-open-town-1900-b): open-town-1900 s7: generates, zero violations, valid | 5314579 (CI 48560674968) | open-town-1900 s7: orientation peaks [0]° do not include two >= 15° apart holding >= 10% each (mod 90°) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (landfirst-plots): landfirst: reserves, plots and calibration on city s0–s2 | 5314579 (CI 48560674968) | 9 failing asserts | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-open-town-1900-a): open-town-1900 s10: generates, zero violations, valid | 5314579 (CI 48560674968) | open-town-1900 s10: orientation peaks [80]° do not include two >= 15° apart holding >= 10% each (mod 90°) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-open-town-1900-a): open-town-1900 s18: generates, zero violations, valid | 5314579 (CI 48560674968) | open-town-1900 s18 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-ring-city-a): ring-city s16: generates, zero violations, valid | 5314579 (CI 48560674968) | ring-city s16: orientation peaks [80]° do not include two >= 15° apart holding >= 10% each (mod 90°) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-ring-city-b): ring-city s5: generates, zero violations, valid | 5314579 (CI 48560674968) | ring-city s5 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (m3a-sweep-ring-city-b): ring-city s11: generates, zero violations, valid | 5314579 (CI 48560674968) | ring-city s11 violations | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (percees-b): haussmann-city s19: percées cut through the old core, margins re-lotted, landmarks kept | 5314579 (CI 48560674968) | haussmann-city s19 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (planned-bridges): at least one demand=grid bridge over the seeds | 5314579 (CI 48560674968) | The expression evaluated to a falsy value: | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (planned-lots): a suburb lot is demolished by the planned layer in at least one seed | 5314579 (CI 48560674968) | ≥ 1 demolished suburb lot over the seeds | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (planned-lots): yard lots are exercised over the whole file (all presets pooled, §6.5) | 5314579 (CI 48560674968) | ≥ 1 yard lot over the presets and seeds | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (planned-network): open-town-1900: planned network, zero violations; radial bearings differ from grid | 5314579 (CI 48560674968) | open-town-1900 s0 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (planned-ring): open-town-1900: no ring below 20 000, avenues in the extension | 5314579 (CI 48560674968) | open-town-1900 s0 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (planned-townscape): open-town-1900: one villa quarter, parks >= 2 ha, a church | 5314579 (CI 48560674968) | open-town-1900 s0 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (streetnet): streetnet: port-town | 5314579 (CI 48560674968) | port-town s7: junction of degree 5 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (town): port-town × s0…s19: valid, on target, kinds present | 5314579 (CI 48560674968) | lots 1084 vs target 1481 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (town): served streets and bridges: exercised over all town presets and seeds | 5314579 (CI 48560674968) | town presets: 30 of 2932 edges unserved (limit 1%) | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (wealth): city × 20: §13 Wealth: gap, rank, noxious, households, courtyard | 5314579 (CI 48560674968) | city s10: rank 1–2 vs rank 3 0.02 over 68 blocks | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (wealth): city × 20: §13 Wealth: frontage deciles ≥ 1.5, richest decile off the busiest frontage | 5314579 (CI 48560674968) | city s14: top-decile median V 0.59 vs p90 0.58 | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (percees-a): test/percees-a.test.ts | 5314579 (CI 48560674968) | file killed at the 3000 s test-timeout; rc=1, no pass/fail counts | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (households): job | 5314579 (CI 48560674968) | rc=1, 11 pass 5 fail; failing test names not in --log-failed output | M2 parked queue (unowned) | M2 frontage-first spike outcome |
| sweep (landfirst-repair): job | 5314579 (CI 48560674968) | rc=124, killed at the 2700 s deadline; no test result line | M2 parked queue (unowned) | M2 frontage-first spike outcome |
