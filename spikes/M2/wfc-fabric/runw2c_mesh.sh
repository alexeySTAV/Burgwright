#!/bin/sh
# throwaway: W2c field mesh, six cases -> out/W2c
cd /home/alexey/probe/Burgwright/spikes/M2/wfc-fabric
for p in town:s0 town:s1 town:s2 town:s3 town:s4 river-town:s0; do timeout 120 node mesh_field.ts ${p%:*} ${p#*:} out/W2c | cut -c1-360 || echo FAIL $p; done
