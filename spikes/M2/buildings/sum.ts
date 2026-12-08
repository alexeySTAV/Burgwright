// prints the headline metrics of out/*.metrics.json (iteration 2) next to out/iter2-*.metrics.json
import { readFileSync } from "node:fs";
const H = new URL(".", import.meta.url).pathname;
for (const c of ["town-s1", "city-s0"]) {
  const a = JSON.parse(readFileSync(`${H}out/iter2-${c}.metrics.json`, "utf8")), b = JSON.parse(readFileSync(`${H}out/${c}.metrics.json`, "utf8"));
  console.log(c, "it2->it3");
  for (const k of ["buildings", "plots", "short3_notShed", "asp5_notNamed", "aspMax", "shortMin", "orphanM2", "plotsNarrower3_3", "builtPlotsPct", "seconds"]) console.log(" ", k, a[k], "->", b[k]);
  console.log("  cover", JSON.stringify(Object.fromEntries(Object.entries(a.coverByRank).map(([k, v]: any) => [k, v.coverPct]))), "->", JSON.stringify(Object.fromEntries(Object.entries(b.coverByRank).map(([k, v]: any) => [k, v.coverPct]))));
  console.log("  rank12 cover", b.coverRank12Pct, "built frontage rank1-2", b.builtFrontagePctRank12, "unbuilt", JSON.stringify(b.unbuilt), "pends", b.pends, "retyped", b.retypedShallow);
  console.log("  frontShare", JSON.stringify(b.frontShare)); console.log("  typeMix", JSON.stringify(b.typeMix)); console.log("  samples", JSON.stringify(b.sample));
}
