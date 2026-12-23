// [46a] Co usuwa remisy w pakiecie: warianty zmęczenia, utraty życia obu stron na koniec rundy, limitu, krzywej tury i minimum obrażeń.
// node tools/balance-draws.mjs [liczba powtórzeń, domyślnie 100] [poziom]  (po npm run build)
// Progi oceny są czułe na ziarno, więc poniżej 100 powtórzeń nie wyciągaj z nich wniosków.
import {fileURLToPath} from 'node:url';
import {K,loadEngines,fighterList,pvpMatrix,builds,races,scaled,reductionKeys} from './balance-sim.mjs';

const base={turnCurve:.25,fatigue:{from:6,pct:100}};
const v=(name,engine={},{rounds=30,hit,items}={})=>({name,engine:{...base,...engine},tune:{maxRounds:rounds,...hit&&{hit}},items});
const tired=(from,pct)=>({fatigue:{from,pct}}),doubled=(from,geo=2)=>({fatigue:{from,geo}});
const only={fatigue:undefined,drain:{from:10,pct:2}};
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
 v('na koniec rundy od 10. obie strony tracą 1%, 2%, 4%… życia',{drain:{from:10,pct:1}}),
 v('na koniec rundy od 10. obie strony tracą 5%, 10%, 20%… życia',{drain:{from:10,pct:5}}),
 v('na koniec rundy od 6. obie strony tracą 1%, 2%, 4%… życia',{drain:{from:6,pct:1}}),
 v('bez mocniejszych ciosów, tylko utrata życia od 10. po 2%',only),
 v('utrata życia od 10. po 2% + minimum 30%',only,{hit:{minimumDamagePct:30}}),
 v('utrata życia od 10. po 2% + redukcje ×0,25',only,{items:scaled(reductionKeys,.25)}),
 v('utrata życia od 10. po 2% + minimum 30% + redukcje ×0,25',only,{hit:{minimumDamagePct:30},items:scaled(reductionKeys,.25)}),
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
// nikt nie do pokonania (każda postać build+rasa przegrywa co najmniej 20% walk z jakąś postacią innego buildu).
// Progi 1% i 20% to propozycja do akceptacji właściciela.
// first: jaki procent rozstrzygniętych walk dwóch identycznych postaci (build i rasa) wygrała strona ruszająca się pierwsza.
export function judge(r,clean){
 const pairs=geared.flatMap(a=>geared.map(b=>r.versus[a][b]));
 const build=id=>id.split(':')[0];
 const unbeaten=Object.entries(r.pairs).filter(([a,row])=>Object.entries(row).every(([b,t])=>build(a)===build(b)||share(t,'losses')<20)).map(([a])=>a);
 const firstOf=id=>{const own=Object.entries(r.pairs).filter(([a,row])=>(!id||build(a)===id)&&row[a]).map(([a,row])=>row[a]),sum=key=>own.reduce((n,t)=>n+t[key],0);const decided=sum('fights')-sum('draws');return decided?100*sum('first')/decided:null;};
 // Najsilniejsza postać: tyle przegrywa z najgorszym dla niej przeciwnikiem innego buildu.
 const worstLoss=Object.entries(r.pairs).map(([a,row])=>Math.max(0,...Object.entries(row).filter(([b])=>build(a)!==build(b)).map(([,t])=>share(t,'losses'))));
 const out={strongest:worstLoss.length?Math.min(...worstLoss):null,drained:share(r.total,'drained')||0,short:share(r.total,'short'),oneShot:share(r.total,'oneShots'),draws:share(r.total,'draws'),first:firstOf(),firstBest:firstOf('wszystko'),firstTough:firstOf('wytrzymalosc'),worstDraws:Math.max(share(clean.total,'draws'),...pairs.map(t=>share(t,'draws'))),rounds:r.total.rounds/r.total.fights,unbeaten,
  cleanShort:share(clean.total,'short')};
 out.ok=!r.total.short&&!clean.total.short&&!r.total.oneShots&&!clean.total.oneShots&&out.worstDraws<=1&&!unbeaten.length;
 return out;
}
const n=x=>x===null?'—':String(Math.round(x*10)/10).replace('.',',');
async function main(seeds,levels){
 for(const level of levels){
  const all=await fighterList(level),rows=[],builds_=[],race=[];
  for(const x of drawVariants){
   const changed=x.items?await fighterList(level,{items:x.items}):all;
   const {after}=await loadEngines(K,x.engine),options={seeds,after:true,tune:x.tune};
   const r=pvpMatrix(after,changed.filter(f=>f.buildId!=='czyste'),options);
   const clean=pvpMatrix(after,changed.filter(f=>f.buildId==='czyste'),options);
   const j=judge(r,clean),mirror=id=>n(share(r.versus[id][id],'draws'))+'%';
   rows.push(`| ${x.name} | ${n(j.draws)}% | ${mirror('wszystko')} | ${mirror('wytrzymalosc')} | ${n(j.worstDraws)}% | ${n(j.short)}% / ${n(j.cleanShort)}% | ${n(j.oneShot)}% | ${n(j.rounds)} | ${n(j.drained)}% | ${n(j.strongest)}% | ${n(j.first)}% | ${n(j.firstBest)}% | ${n(j.firstTough)}% | ${j.unbeaten.map(id=>{const [b,race_]=id.split(':');return builds[b].name+' ('+races[race_].name+')';}).join(', ')||'nikt'} | ${j.ok?'TAK':'nie'} |`);
   const cells=(by,ids)=>ids.map(id=>Math.round(share(by[id],'wins'))+' / '+Math.round(share(by[id],'losses'))).join(' | ');
   builds_.push(`| ${x.name} | ${cells(r.byBuild,geared)} |`);race.push(`| ${x.name} | ${cells(r.byRace,Object.keys(races))} |`);
  }
  const head=names=>[`| Wariant | ${names.join(' | ')} |`,`|---|${names.map(()=>'---').join('|')}|`];
  console.log([`### Remisy, poziom ${level}`,'',...head(['Remisy ogółem','Para „najlepsze”','Para „Wytrzymałość”','Najgorsza para','Krótsze niż 5 (bonusy / czyste)','Jednym ciosem','Średnio rund','Rozstrzyga utrata życia','Najsilniejsza postać przegrywa najwyżej','Lustra: wygrywa pierwszy','w tym „najlepsze”','w tym „Wytrzymałość”','Nie do pokonania','Cały cel']),...rows,'',
   `#### Buildy, poziom ${level} (wygrane / przegrane, %)`,'',...head(geared.map(id=>builds[id].name)),...builds_,'',
   `#### Rasy, poziom ${level} (wygrane / przegrane, %)`,'',...head(Object.values(races).map(x=>x.name)),...race,''].join('\n').replaceAll('—%','—'));
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main(Number(process.argv[2])||100,process.argv[3]?[Number(process.argv[3])]:[500,100]);
