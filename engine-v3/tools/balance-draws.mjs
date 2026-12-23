// [46a] Co usuwa remisy w pakiecie: warianty zmęczenia, limitu, krzywej tury i minimum obrażeń.
// node tools/balance-draws.mjs [liczba powtórzeń]  (po npm run build)
import {fileURLToPath} from 'node:url';
import {K,loadEngines,fighterList,pvpMatrix,builds,races,scaled,reductionKeys} from './balance-sim.mjs';

const base={turnCurve:.25,fatigue:{from:6,pct:100}};
const v=(name,engine={},{rounds=30,hit,items}={})=>({name,engine:{...base,...engine},tune:{maxRounds:rounds,...hit&&{hit}},items});
const tired=(from,pct)=>({fatigue:{from,pct}}),doubled=(from,geo=2)=>({fatigue:{from,geo}});
export const drawVariants=[
 v('pakiet (od 6. rundy +100%, limit 30)'),
 v('zmęczenie od 4. rundy +100%',tired(4,100)),
 v('zmęczenie od 6. rundy +300%',tired(6,300)),
 v('zmęczenie od 6. rundy +1000%',tired(6,1000)),
 v('zmęczenie od 10. rundy +500%',tired(10,500)),
 v('zmęczenie od 6. rundy +500%',tired(6,500)),
 v('limit 50',{},{rounds:50}),
 v('zmęczenie od 6. rundy +300%, limit 50',tired(6,300),{rounds:50}),
 v('zmęczenie ×1,5 co rundę od 6.',doubled(6,1.5)),
 v('zmęczenie ×2 co rundę od 6.',doubled(6)),
 v('zmęczenie ×2 co rundę od 10.',doubled(10)),
 v('zmęczenie ×1,5 co rundę od 10.',doubled(10,1.5)),
 v('zmęczenie ×2 co rundę od 6., limit 40',doubled(6),{rounds:40}),
 v('krzywa tury 20%',{turnCurve:.2}),
 v('krzywa tury 35%',{turnCurve:.35}),
 v('krzywa tury rośnie co rundę o 10% od 10.',{capGrowth:{from:10,pct:10}}),
 v('bez leczenia od 6. rundy',{noHealFrom:6}),
 v('minimum obrażeń 30% zamiast 10%',{},{hit:{minimumDamagePct:30}}),
 v('minimum obrażeń 60%',{},{hit:{minimumDamagePct:60}}),
 v('pancerz słabszy (dzielnik 2→8)',{},{hit:{armorDivisor:8}}),
 v('×2 od 6. + minimum 30%',doubled(6),{hit:{minimumDamagePct:30}}),
 v('×2 od 8. + minimum 30%',doubled(8),{hit:{minimumDamagePct:30}}),
 v('×2 od 6. + redukcje na przedmiotach ×0,25',doubled(6),{items:scaled(reductionKeys,.25)}),
 v('×2 od 6. + minimum 30% + redukcje ×0,25',doubled(6),{hit:{minimumDamagePct:30},items:scaled(reductionKeys,.25)})
];

const geared=Object.keys(builds).filter(id=>id!=='czyste');
const share=(t,key)=>100*t[key]/t.fights;
// Cel z [46]: nic krótszego niż 5 rund, zero jednym ciosem, koniec przed limitem (remisy ≤1% w każdej parze buildów),
// nikt nie do pokonania (każdy build przegrywa co najmniej 20% walk z jakimś innym).
export function judge(r,clean){
 const pairs=geared.flatMap(a=>geared.map(b=>r.versus[a][b]));
 const unbeaten=geared.filter(a=>geared.every(b=>a===b||share(r.versus[a][b],'losses')<20));
 const out={short:share(r.total,'short'),oneShot:share(r.total,'oneShots'),draws:share(r.total,'draws'),worstDraws:Math.max(share(clean.total,'draws'),...pairs.map(t=>share(t,'draws'))),rounds:r.total.rounds/r.total.fights,unbeaten,
  cleanShort:share(clean.total,'short')};
 out.ok=!r.total.short&&!clean.total.short&&!r.total.oneShots&&!clean.total.oneShots&&out.worstDraws<=1&&!unbeaten.length;
 return out;
}
const n=x=>String(Math.round(x*10)/10).replace('.',',');
async function main(seeds){
 for(const level of [500,100]){
  const all=await fighterList(level),rows=[],builds_=[],race=[];
  for(const x of drawVariants){
   const changed=x.items?await fighterList(level,{items:x.items}):all;
   const {after}=await loadEngines(K,x.engine),options={seeds,after:true,tune:x.tune};
   const r=pvpMatrix(after,changed.filter(f=>f.buildId!=='czyste'),options);
   const clean=pvpMatrix(after,changed.filter(f=>f.buildId==='czyste'),options);
   const j=judge(r,clean),mirror=id=>n(share(r.versus[id][id],'draws'))+'%';
   rows.push(`| ${x.name} | ${n(j.draws)}% | ${mirror('wszystko')} | ${mirror('wytrzymalosc')} | ${n(j.worstDraws)}% | ${n(j.short)}% / ${n(j.cleanShort)}% | ${n(j.oneShot)}% | ${n(j.rounds)} | ${j.unbeaten.map(id=>builds[id].name).join(', ')||'nikt'} | ${j.ok?'TAK':'nie'} |`);
   const cells=(by,ids)=>ids.map(id=>Math.round(share(by[id],'wins'))+' / '+Math.round(share(by[id],'losses'))).join(' | ');
   builds_.push(`| ${x.name} | ${cells(r.byBuild,geared)} |`);race.push(`| ${x.name} | ${cells(r.byRace,Object.keys(races))} |`);
  }
  const head=names=>[`| Wariant | ${names.join(' | ')} |`,`|---|${names.map(()=>'---').join('|')}|`];
  console.log([`### Remisy, poziom ${level}`,'',...head(['Remisy ogółem','Para „najlepsze”','Para „Wytrzymałość”','Najgorsza para','Krótsze niż 5 (bonusy / czyste)','Jednym ciosem','Średnio rund','Nie do pokonania','Cały cel']),...rows,'',
   `#### Buildy, poziom ${level} (wygrane / przegrane, %)`,'',...head(geared.map(id=>builds[id].name)),...builds_,'',
   `#### Rasy, poziom ${level} (wygrane / przegrane, %)`,'',...head(Object.values(races).map(x=>x.name)),...race,''].join('\n'));
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main(Number(process.argv[2])||20);
