// [46a] Zestawienie PvP z gry: czy cel z [46] jest spełniony i kto wygrywa. [46b] Wszystko liczy kod gry.
// node tools/balance-bonuses.mjs [liczba powtórzeń, domyślnie 100] [poziom] [wzorcowe]  (po npm run build)
// „wzorcowe”: suma statystyk jak u postaci wzorcowej [55] (starter + trening na poziom) zamiast 20 × poziom.
// Progi oceny są czułe na ziarno, więc poniżej 100 powtórzeń nie wyciągaj z nich wniosków.
import {fileURLToPath} from 'node:url';
import {fighterList,pvpMatrix,builds,races,scaled,reductionKeys,attackKeys,referencePerLevel} from './balance-sim.mjs';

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
const v=(name,{items,noRegen,naked}={})=>({name,items,noRegen,naked});
const every=scaled([...new Set([...reductionKeys,...attackKeys,...Object.values(builds).flatMap(b=>b.priority)])],.25);
export const bonusVariants=[
 v('gra'),
 v('redukcje z przedmiotów ×¼',{items:scaled(reductionKeys,.25)}),
 v('premie ataku z przedmiotów ×½',{items:scaled(attackKeys,.5)}),
 v('wszystkie premie z przedmiotów ×¼',{items:every}),
 v('Pakt Smoka bez regeneracji i kradzieży życia',{noRegen:true}),
 v('postacie bez żadnych przedmiotów (diagnoza)',{naked:true})
];
const calm=moves=>moves.map(m=>m.kind==='transformation'&&m.effects?{...m,effects:Object.fromEntries(Object.entries(m.effects).filter(([k])=>k!=='regenHp'&&k!=='lifesteal'))}:m);
const n=x=>x===null?'—':String(Math.round(x*10)/10).replace('.',',');
export async function run(x,level,seeds,statPerLevel){
 let all=await fighterList(level,{items:x.items,naked:x.naked,...statPerLevel&&{statPerLevel}});
 if(x.noRegen)all=all.map(f=>f.race==='nameczanin'?{...f,moves:calm(f.moves)}:f);
 const r=pvpMatrix(all.filter(f=>f.buildId!=='czyste'),{seeds}),clean=pvpMatrix(all.filter(f=>f.buildId==='czyste'),{seeds});
 // Dominacja: najlepszy wynik jednej postaci przeciwko wszystkim innym buildom.
 const top=Object.entries(r.pairs).map(([a,row])=>{const other=Object.entries(row).filter(([b])=>b.split(':')[0]!==a.split(':')[0]).map(([,t])=>t);return [a,100*other.reduce((s,t)=>s+t.wins,0)/other.reduce((s,t)=>s+t.fights,0)];}).sort((a,b)=>b[1]-a[1])[0];
 return {r,j:judge(r,clean),top};
}
async function main(seeds,levels,reference){
 for(const level of levels){
  const rows=[],detail=[];
  for(const x of reference?bonusVariants.slice(0,1):bonusVariants){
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
