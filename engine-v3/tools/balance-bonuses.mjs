// [46a] Propozycje naliczania bonusów po wdrożeniu nowego uniku [46c].
// node tools/balance-bonuses.mjs [liczba powtórzeń, domyślnie 100] [poziom] [wzorcowe]  (po npm run build)
// „wzorcowe”: suma statystyk jak u postaci wzorcowej [55] (starter + trening na poziom) zamiast 20 × poziom.
import {fileURLToPath} from 'node:url';
import {K,loadEngines,fighterList,pvpMatrix,builds,races,scaled,reductionKeys,attackKeys,referencePerLevel} from './balance-sim.mjs';
import {judge} from './balance-draws.mjs';

const package_={turnCurve:.25},drain={drain:{from:10,pct:2}};
const v=(name,engine,{after=true,items,noRegen,naked,rounds=30,ceiling}={})=>({name,engine,after,items,noRegen,naked,tune:{maxRounds:rounds,...ceiling&&{ceiling}}});
const full={...package_,...drain},low=scaled(reductionKeys,.25),half=scaled(attackKeys,.5);
const every=scaled([...new Set([...reductionKeys,...attackKeys,...Object.values(builds).flatMap(b=>b.priority)])],.25);
export const bonusVariants=[
 v('gra po [46c], bonusy bez zmian',{plain:true},{after:false,rounds:21}),
 v('krzywa redukcji [46]',{},{rounds:21}),
 v('PAKIET: krzywa + limit tury + utrata życia',full),
 v('pakiet + redukcje z przedmiotów ×¼',full,{items:low}),
 v('pakiet + premie ataku z przedmiotów ×½',full,{items:half}),
 v('pakiet + wszystkie premie z przedmiotów ×¼',full,{items:every}),
 v('pakiet + malejące zyski z przedmiotów',full,{ceiling:1}),
 v('pakiet + Pakt Smoka bez regeneracji i kradzieży życia',full,{noRegen:true}),
 v('pakiet, postacie bez żadnych przedmiotów (diagnoza)',full,{naked:true})
];
const geared=Object.keys(builds).filter(id=>id!=='czyste');
const calm=moves=>moves.map(m=>m.kind==='transformation'&&m.effects?{...m,effects:Object.fromEntries(Object.entries(m.effects).filter(([k])=>k!=='regenHp'&&k!=='lifesteal'))}:m);
const n=x=>String(Math.round(x*10)/10).replace('.',',');
export async function run(x,level,seeds,statPerLevel){
 const state={naked:x.naked,...statPerLevel&&{statPerLevel}};
 let all=await fighterList(level,{items:x.items,...state});
 if(x.tune.ceiling){const bare=await fighterList(level,{...state,naked:true});all=all.map((f,i)=>({...f,bare:bare[i]}));}
 if(x.noRegen)all=all.map(f=>f.race==='nameczanin'?{...f,moves:calm(f.moves),longMoves:calm(f.longMoves)}:f);
 const engine=(await loadEngines(K,x.engine)).after,options={seeds,after:x.after,tune:x.tune};
 const r=pvpMatrix(engine,all.filter(f=>f.buildId!=='czyste'),options),clean=pvpMatrix(engine,all.filter(f=>f.buildId==='czyste'),options);
 // Dominacja: najlepszy wynik jednej postaci przeciwko wszystkim innym buildom.
 const top=Object.entries(r.pairs).map(([a,row])=>{const other=Object.entries(row).filter(([b])=>b.split(':')[0]!==a.split(':')[0]).map(([,t])=>t);return [a,100*other.reduce((s,t)=>s+t.wins,0)/other.reduce((s,t)=>s+t.fights,0)];}).sort((a,b)=>b[1]-a[1])[0];
 return {r,j:judge(r,clean),top};
}
async function main(seeds,levels,reference){
 for(const level of levels){
  const rows=[],detail=[];
  // Kontrola wzorcowa: gra dzisiaj, pakiet i diagnoza bez przedmiotów.
  for(const x of reference?[0,2,8].map(i=>bonusVariants[i]):bonusVariants){
   const {r,j,top:[id,best]}=await run(x,level,seeds,reference?referencePerLevel(level):undefined),[b,race]=id.split(':');
   rows.push(`| ${x.name} | ${n(j.short)}% | ${n(j.oneShot)}% | ${n(j.draws)}% | ${n(j.rounds)} | ${n(j.drained)}% | ${n(j.strongest)}% | ${n(best)}% (${builds[b].name}, ${races[race].name}) | ${j.ok?'TAK':'nie'} |`);
   const wins=(by,ids)=>ids.map(i=>Math.round(100*by[i].wins/by[i].fights)).join(' | ');
   detail.push(`| ${x.name} | ${wins(r.byBuild,geared)} | ${wins(r.byRace,Object.keys(races))} |`);
  }
  console.log([`### Poziom ${level}`,'','| Wariant | Krótsze niż 5 | Jednym ciosem | Remisy | Średnio rund | Rozstrzyga utrata życia | Najsilniejsza przegrywa najwyżej | Najlepsza postać wygrywa | Cały cel |','|---|---|---|---|---|---|---|---|---|',...rows,'',
   `| Wygrane % | ${geared.map(id=>builds[id].name).join(' | ')} | ${Object.values(races).map(x=>x.name).join(' | ')} |`,`|---|${[...geared,...Object.keys(races)].map(()=>'---').join('|')}|`,...detail,''].join('\n'));
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main(Number(process.argv[2])||100,process.argv[3]?[Number(process.argv[3])]:[500,100],process.argv[4]==='wzorcowe');
