# X2 K0 measures per step (600 m window centred on the panel; reference = K0 real p50 / ours p50)

frac = (value - real p50) / (ours p50 - real p50): 0 = real median, 1 = our median. Per-window raw values first, then mean frac over the 3 windows.

| measure | real p50 | ours p50 | Ludlow a | Ludlow b | Ludlow c | Ludlow d | Ludlow e | Ludlow f | Shrewsbury a | Shrewsbury b | Shrewsbury c | Shrewsbury d | Shrewsbury e | Shrewsbury f | Stamford a | Stamford b | Stamford c | Stamford d | Stamford e | Stamford f |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| len_total | 320.23 | 130.94 | 254.64 | 179.12 | 170.40 | 154.55 | 158.39 | 123.36 | 329.28 | 213.36 | 202.74 | 180.55 | 185.77 | 169.80 | 327.77 | 207.15 | 192.68 | 177.53 | 182.92 | 163.04 |
| foot_share | 0.40 | 0.00 | 0.39 | 0.13 | 0.13 | 0.13 | 0.11 | 0.08 | 0.43 | 0.13 | 0.11 | 0.12 | 0.11 | 0.11 | 0.40 | 0.06 | 0.06 | 0.07 | 0.06 | 0.07 |
| faces_all_n | 51.00 | 3.00 | 37.00 | 16.00 | 3.00 | 3.00 | 4.00 | 1.00 | 40.00 | 12.00 | 1.00 | 1.00 | 1.00 | 1.00 | 52.00 | 15.00 | 1.00 | 0.00 | 1.00 | 1.00 |
| face_all_p50 | 1078.43 | 6357.74 | 927.10 | 2294.12 | 3469.58 | 1824.88 | 4512.44 | 7200.00 | 1935.72 | 7751.71 | 9995.86 | 7237.58 | 7200.00 | 7200.00 | 1504.41 | 2368.02 | 2253.14 | nan | 7200.00 | 7200.00 |
| face_all_cv | 1.70 | 0.39 | 1.57 | 1.20 | 1.07 | 1.08 | 0.84 | 0.00 | 1.68 | 0.47 | 0.00 | 0.00 | 0.00 | 0.00 | 1.70 | 1.22 | 0.00 | nan | 0.00 | 0.00 |
| junctions_per_km | 14.62 | 5.73 | 14.07 | 9.77 | 5.38 | 5.93 | 5.44 | 4.05 | 17.55 | 12.89 | 9.73 | 10.92 | 10.62 | 9.32 | 13.98 | 10.19 | 6.63 | 7.04 | 6.53 | 6.81 |
| deg3_share | 0.18 | 0.05 | 0.18 | 0.15 | 0.08 | 0.30 | 0.27 | 0.02 | 0.20 | 0.15 | 0.11 | 0.45 | 0.42 | 0.06 | 0.14 | 0.13 | 0.09 | 0.38 | 0.35 | 0.04 |
| stroke_mean_m | 52.54 | 104.42 | 47.01 | 72.45 | 65.26 | 88.32 | 82.64 | 80.75 | 40.05 | 58.63 | 54.06 | 63.11 | 60.80 | 63.67 | 54.38 | 63.20 | 59.28 | 76.09 | 74.83 | 71.58 |
| junc_angle_near90_share | 0.48 | 0.66 | 0.50 | 0.49 | 0.50 | 0.42 | 0.41 | 0.39 | 0.48 | 0.48 | 0.49 | 0.36 | 0.36 | 0.35 | 0.53 | 0.54 | 0.58 | 0.34 | 0.35 | 0.34 |

## Mean frac toward ours (mean over the windows where the measure is defined; nan = no closed face in any window)

| measure | a | b | c | d | e | f |
|---|---|---|---|---|---|---|
| len_total | +0.09 | +0.64 | +0.70 | +0.79 | +0.76 | +0.89 |
| foot_share | -0.02 | +0.74 | +0.75 | +0.74 | +0.77 | +0.79 |
| faces_all_n | +0.17 | +0.76 | +1.03 | +1.03 | +1.02 | +1.04 |
| face_all_p50 | +0.07 | +0.58 | +0.79 | +0.65 | +0.99 | +1.16 |
| face_all_cv | +0.04 | +0.56 | +1.02 | +0.88 | +1.08 | +1.30 |
| junctions_per_km | -0.07 | +0.41 | +0.83 | +0.75 | +0.80 | +0.89 |
| deg3_share | +0.07 | +0.27 | +0.67 | -1.52 | -1.28 | +1.09 |
| stroke_mean_m | -0.10 | +0.24 | +0.13 | +0.45 | +0.39 | +0.38 |
| junc_angle_near90_share | +0.13 | +0.12 | +0.24 | -0.59 | -0.59 | -0.66 |

steps: a real; b no footway/path/steps; c + block-closing chords <120 m dropped; d + edges straightened to chords between junctions; e + market ring road round a lawn; f + town rim in view
