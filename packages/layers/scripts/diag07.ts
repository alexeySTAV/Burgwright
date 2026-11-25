// M3a dev only: node scripts/diag07.ts <preset> <seed> — INV-07 components, with node kinds and nearest foreign node.
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const [what, seed] = process.argv.slice(2);
const r: any = generate({ preset: what, seed } as any, { registries: reg });
console.log(r.ok, Object.keys(r)); const m = r.settlement ?? r.model ?? r.result;
console.log(JSON.stringify(r.violations).slice(0,300));
const nodes = m.streetNodes, edges = m.streetEdges;
const par = new Map<string,string>(Object.keys(nodes).filter(k=>nodes[k].demolishedBy===undefined&&nodes[k].supersededBy===undefined).map(k=>[k,k]));
const f=(x:string):string=>{while(par.get(x)!==x)x=par.get(x)!;return x;};
for (const e of Object.values<any>(edges)) { if (e.demolishedBy!==undefined||!par.has(e.from)||!par.has(e.to)) continue; par.set(f(e.from),f(e.to)); }
const comps=new Map<string,string[]>(); for (const id of par.keys()){const q=f(id);(comps.get(q)??comps.set(q,[]).get(q)!).push(id);}
const list=[...comps.values()].sort((a,b)=>b.length-a.length);
console.log("sizes",list.map(c=>c.length).slice(0,6));
const main=new Set(list[0]);
for (const c of list.slice(1)) {
  console.log("COMP",c.length);
  let best=1e18, bp="";
  for (const id of c){ const n=nodes[id]; console.log(" ",id,n.type,n.at.map((x:number)=>x.toFixed(0)).join(","),n.demolishedBy??"");
    for (const o of main){ const q=nodes[o]; const d=Math.hypot(q.at[0]-n.at[0],q.at[1]-n.at[1]); if(d<best){best=d;bp=id+"->"+o+" "+q.type+" "+q.at.map((x:number)=>x.toFixed(0))+" "+(q.demolishedBy??"");} } }
  console.log(" nearest main",best.toFixed(1),bp);
  const s=new Set(c);
  for (const e of Object.values<any>(edges)) if (s.has(e.from)||s.has(e.to)) console.log("  edge",e.id,e.from,e.to,e.crossing??"",e.widthM,e.demolishedBy??"", JSON.stringify(e.tags??{}));
}
