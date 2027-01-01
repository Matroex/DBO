import {medalMetrics,medalBonuses,medalTierNames,medalIsActive,validateMedalRules} from './medal-rules.mjs';
import {deliverMail} from './mail.mjs';
import {ownValue} from '../../dist/domain/own.js';
let cache={at:0,medals:[]};
export function resetMedalCache(){cache={at:0,medals:[]};}
// Opublikowana definicja medali; krótko trzymana w pamięci, bo liczniki rosną przy każdym zabójstwie.
async function publishedMedals(c){
 if(Date.now()-cache.at<15000)return cache.medals;
 const {rows:[r]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='medals'");
 let medals=[];try{medals=r?validateMedalRules(r.data).medals.filter(medalIsActive):[];}catch{medals=[];}
 cache={at:Date.now(),medals};return medals;
}
export const medalBonusText=(m,tier)=>{const b=medalBonuses[m.bonus],v=m.tiers[tier-1].value;return '+'+v+(b.unit==='%'?'':' ')+b.label;};
// Zwiększa licznik i przyznaje wyższy stopień medalu (z raportem w Poczcie). c: klient w transakcji albo pula.
export async function addMedalProgress(c,characterId,metric,delta=1){
 if(!Object.hasOwn(medalMetrics,metric))throw Error('invalid_medal_metric');
 const add=BigInt(Math.trunc(Number(delta)));if(add<=0n)return;
 // Zapisane stopnie wracają tym samym zapytaniem, więc bez awansu nie ma upsertu. Stopnie tylko rosną: odczyt
 // spóźniony przy równoległych przyrostach daje co najwyżej zbędny upsert, który odrzuci warunek tier<EXCLUDED.tier.
 const {rows:[counter]}=await c.query(`WITH counter AS (INSERT INTO medal_counters(character_id,metric,value) VALUES($1,$2,$3) ON CONFLICT(character_id,metric) DO UPDATE SET value=medal_counters.value+EXCLUDED.value RETURNING value)
  SELECT value,(SELECT json_object_agg(medal_id,tier) FROM character_medals WHERE character_id=$1) AS held FROM counter`,[characterId,metric,add.toString()]);
 if(!counter)return;
 const value=BigInt(counter.value),divisor=BigInt(medalMetrics[metric].divisor);
 for(const m of (await publishedMedals(c)).filter(x=>x.metric===metric)){
  let tier=0;for(const t of m.tiers){if(value>=BigInt(t.required)*divisor)tier++;else break;}
  if(!tier||tier<=(ownValue(counter.held,m.id)??0))continue;
  const {rows:[won]}=await c.query('INSERT INTO character_medals(character_id,medal_id,tier) VALUES($1,$2,$3) ON CONFLICT(character_id,medal_id) DO UPDATE SET tier=EXCLUDED.tier,earned_at=now() WHERE character_medals.tier<EXCLUDED.tier RETURNING tier',[characterId,m.id,tier]);
  if(won)await deliverMail(c,{recipientId:characterId,senderLabel:'Medale',kind:'report',subject:('Zdobyłeś medal: '+m.name).slice(0,200),body:'Medal „'+m.name+'” — stopień: '+medalTierNames[tier-1]+'.\nBonus: '+medalBonusText(m,tier)+'.'});
 }
}
// Zdobyte medale postaci (niezdobytych nie widać). Aktywny jest zawsze najwyższy stopień.
export async function characterMedals(c,characterId){
 const {rows}=await c.query('SELECT medal_id,tier FROM character_medals WHERE character_id=$1 ORDER BY earned_at,medal_id',[characterId]);
 if(!rows.length)return [];
 const defs=new Map((await publishedMedals(c)).map(m=>[m.id,m]));
 return rows.flatMap(r=>{const m=defs.get(r.medal_id);if(!m)return [];const t=m.tiers[r.tier-1];return [{id:m.id,name:m.name,tier:r.tier,tierName:medalTierNames[r.tier-1],image:t.image??m.tiers.findLast(x=>x.image)?.image??null,bonus:medalBonusText(m,r.tier)}];});
}
// Suma bonusów z medali (klucz bonusu → wartość) do ekwipunku postaci.
export async function medalBonusTotals(c,characterId){
 return medalTotals(c,(await c.query('SELECT medal_id,tier FROM character_medals WHERE character_id=$1',[characterId])).rows);
}
export async function medalTotals(c,rows){
 if(!rows.length)return {};
 const defs=new Map((await publishedMedals(c)).map(m=>[m.id,m]));const totals={};
 for(const r of rows){const m=defs.get(r.medal_id);if(m)totals[m.bonus]=(totals[m.bonus]??0)+m.tiers[r.tier-1].value;}
 return totals;
}
