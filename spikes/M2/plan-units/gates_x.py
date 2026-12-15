# throwaway: three new gates over refs, F3c and G1b-d (and G1c-split). usage: python3 -I gates_x.py refdir > out/G1c-split/metrics-x.json
import sys, json, glob, os
refdir = sys.argv[1]; sys.argv = ['x']; sys.path.insert(0, '.')
import metrics as M
res = {}
for n, (la, lo) in M.REFS.items():
    res[n] = M.extra_metrics(M.load_osm(f'{refdir}/{n}.osm', la, lo)['streets'])
for tag, d in (('F3c', 'out/G0'), ('G1b-d', 'out/G1b-d'), ('G1c-split', 'out/G1c-split')):
    for f in sorted(glob.glob(f'{d}/graph-town-s*.json')):
        res[f'{tag}-{os.path.basename(f)[11:-5]}'] = M.extra_metrics(M.load_json(f)['streets'])
json.dump(res, sys.stdout, indent=0)
