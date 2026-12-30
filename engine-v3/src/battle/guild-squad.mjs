// Walki o planety: gildia walczy jako jedna postać, której statystyki są sumą statystyk wszystkich jej członków stojących na planecie.
// Techniki, szanse krytyczne i reszta bonusów pochodzą od najsilniejszego członka (reprezentanta); sumowane są liczby, które decydują o sile.
import {loadPlayerSnapshots} from './player-snapshot.mjs';
import {buildDuelParticipant} from './duel-participants.mjs';
import {storyEnemySnapshot} from './story-participants.mjs';
import {loadCombatLayoutMoves} from './combat-layout.mjs';
import {loadDuelTechniqueMoves} from './duel-techniques.mjs';
const attributeKeys=['strength','speed','endurance','intelligence','ki'];
// Obrońca planety (NPC): te same statystyki na każdej planecie, mnożone przez jej wartość w Zeni.
export const npcDefenderBase=Object.freeze({strength:10000,speed:10000,endurance:10000,intelligence:10000,ki:10000,attack:5000,defense:50000,hp:200000,maxKi:100000});
export function npcSnapshot(value,base=npcDefenderBase){
 const m=Number(value);
 if(!Number.isSafeInteger(m)||m<1)throw Error('invalid_planet_value');
 const b=base;
 return storyEnemySnapshot({race:'saiyan',strength:b.strength*m,speed:b.speed*m,endurance:b.endurance*m,intelligence:b.intelligence*m,ki:b.ki*m,attack:b.attack*m,defense:b.defense*m,hp:b.hp*m,maxKi:b.maxKi*m});
}
const power=s=>attributeKeys.reduce((sum,k)=>sum+(Number(s.attributes[k])||0),0);
// mode 'pvm' (boss kwatery): statystyki i układ walki PvM jak w walkach fabularnych; domyślnie 'pvp' (wojny o planety).
export async function loadSquad(c,characterIds,revisionId,mode='pvp'){
 if(!characterIds.length)throw Error('empty_squad');
 const snapshots=await loadPlayerSnapshots(c,characterIds,revisionId,{mode,squad:true,pve:mode==='pvm'});
 const members=characterIds.map((id,i)=>({id,snapshot:snapshots[i]}));
 members.sort((a,b)=>power(b.snapshot)-power(a.snapshot)||(a.id<b.id?-1:1));
 const lead=members[0],sum=pick=>members.reduce((total,m)=>total+(Number(pick(m.snapshot))||0),0);
 const snapshot={...structuredClone(lead.snapshot),
  attributes:Object.fromEntries(attributeKeys.map(k=>[k,sum(s=>s.attributes[k])])),
  attack:{min:sum(s=>s.attack?.min),max:sum(s=>s.attack?.max)},
  baseHp:sum(s=>s.baseHp??s.maxHp),baseKi:sum(s=>s.baseKi??s.maxKi),competitiveAttack:sum(s=>s.competitiveAttack),armor:sum(s=>s.armor),maxHp:sum(s=>s.maxHp),maxKi:sum(s=>s.maxKi)};
 // The leader's proc must never replace the squad's totals with one player's stats.
 if(snapshot.doubled)for(const k of ['competitiveAttack','armor','maxHp','maxKi'])snapshot.doubled[k]=sum(s=>s.doubled[k]);
 // [T-014] Drużyna to nie „sam na sam” (Pojedynek Umysłów).
 snapshot.squadSize=members.length;
 return {leadId:lead.id,snapshot,size:members.length};
}
const movesOf=async(c,squad,revisionId,mode='pvp')=>loadDuelTechniqueMoves(c,squad.leadId,revisionId,await loadCombatLayoutMoves(c,squad.leadId,revisionId,mode==='pvm'?'story':'pvp'));
// Uczestnicy do silnika pojedynków: napastnicy kontra obrona gildii (suma członków) albo obrońca NPC.
export async function squadParticipants(c,{attackerIds,defenderIds=null,npcValue=null,npcBase,revisionId,mode='pvp'}){
 const attackers=await loadSquad(c,attackerIds,revisionId,mode);
 if(defenderIds){
  const defenders=await loadSquad(c,defenderIds,revisionId,mode);
  return {player:buildDuelParticipant(attackers.snapshot,defenders.snapshot,await movesOf(c,attackers,revisionId,mode),{mode}),enemy:buildDuelParticipant(defenders.snapshot,attackers.snapshot,await movesOf(c,defenders,revisionId,mode),{mode}),attackerSize:attackers.size,defenderSize:defenders.size,attackerHp:attackers.snapshot.maxHp,defenderHp:defenders.snapshot.maxHp};
 }
 const npc=npcSnapshot(npcValue,npcBase);
 return {player:buildDuelParticipant(attackers.snapshot,npc,await movesOf(c,attackers,revisionId,mode),{mode,stacked:false}),enemy:buildDuelParticipant(npc,attackers.snapshot,[],{mode:'pvm'}),attackerSize:attackers.size,defenderSize:0,attackerHp:attackers.snapshot.maxHp,defenderHp:npc.maxHp};
}
// Obrażenia zadane przez każdą ze stron (uderzenia, techniki i krwawienie), do rozstrzygania remisu.
export function damageBySide(result){
 let player=0,enemy=0;
 for(const turn of result.log??[])for(const ev of turn.events??[]){
  const d=Number(ev.damage)||0;if(d<=0)continue;
  if(ev.kind==='hit'||ev.kind==='technique'){if(turn.side==='player')player+=d;else enemy+=d;}
  else if(ev.kind==='bleedTick'){if(turn.side==='enemy')player+=d;else enemy+=d;}
 }
 return {player,enemy};
}
// Zwycięzca: wygrana lub porażka z silnika; przy remisie ten, kto zadał więcej obrażeń procentowo, a przy równym wyniku obrońca (kto pierwszy przejął planetę).
export function planetWinner(result,{attackerHp,defenderHp}){
 if(result.outcome==='win')return 'attacker';
 if(result.outcome==='loss')return 'defender';
 const dealt=damageBySide(result),attackerPct=dealt.player/Math.max(1,defenderHp),defenderPct=dealt.enemy/Math.max(1,attackerHp);
 return attackerPct>defenderPct?'attacker':'defender';
}
