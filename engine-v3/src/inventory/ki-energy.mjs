// Energie KI [20c]: sztuka leży poza plecakiem (wiersz bez bag_slot i equipment_slot) albo w kole kuli (inventory_items.attributes.wheel).
import {randomInt} from 'node:crypto';
import {kiQualities,orbSlotKey} from '../client/item-categories.mjs';

export const kiStoreSize=60;
export const kiSellPrice=100;
export const kiMergeChancePct=70;
export const kiUpgradeChances=Object.freeze([80,70,60,50,40,30,20]);
export const kiRemovePct=50,kiSiphonRemovePct=90;
export const kiRemnants=Object.freeze([1,2,4,8,16,32,64]);
const day=86400000;
export const kiMaxTimeMs=7*day;
// Czas działania według jakości; 0 = bez limitu.
const qualityTime=[0,0,7*day,5*day,3*day,2*day,day];
const bonusCount=[1,2,2,3,4,5,6];
const qualityShare=[10,15,22,32,50,70,100];
// Jeden sygnał „gracz jest w grze” nie odejmuje więcej, więc przerwa (offline) nie zjada czasu.
export const kiTickCapMs=60000;

const races=['saiyan','earthling','namekian','frostDemon','majin'];
// Klucz bonusu → nazwa, wartość mityczna +0 (+7 to 2,75× tyle), jednostka i klucze statystyk, gdy jest ich kilka.
const b=(label,base,unit='%',keys)=>({label,base,unit,keys});
export const kiBonuses=Object.freeze({
 attack:b('Wartość ataku',3000,''),defense:b('Obrona',2000,''),hp:b('Maks. HP',10000,''),maxKi:b('Maks. KI',2000,''),
 attackValuePct:b('Atak',20/2.75),techniqueValuePct:b('Atak technik',20/2.75),allStatsPct:b('Wszystkie statystyki',20/2.75),
 strengthPct:b('Siła',25/2.75),kiPct:b('KI',25/2.75),intelligencePct:b('Inteligencja',25/2.75),endurancePct:b('Wytrzymałość',25/2.75),
 defensePct:b('Obrona',25/2.75),maxHpPct:b('Maks. HP',25/2.75),maxKiPct:b('Maks. KI',25/2.75),
 averageDamagePct:b('Średnie obrażenia',20/2.75),averageTechniqueDamagePct:b('Średnie obrażenia technik',20/2.75),
 critChance:b('Szansa na krytyk',4),techniqueCritChance:b('Szansa na krytyk technik',4),
 critDamage:b('Obrażenia krytyczne',8),techniqueCritDamage:b('Obrażenia krytyczne technik',8),
 armorPenetration:b('Przebicie pancerza',4),criticalDamageReduction:b('Redukcja krytyków',4),techniqueReductionPct:b('Redukcja technik',4),
 raceReduction:b('Redukcja obrażeń od 5 ras',4,'%',races.map(r=>'raceReduction_'+r)),
 raceDamage:b('Obrażenia przeciwko 5 rasom',4,'%',races.map(r=>'raceDamage_'+r)),
 stunChance:b('Ogłuszenie',2),bleedChance:b('Krwawienie',2),
 attackSpeedPct:b('Szybkość ataku',5),hpRegenPct:b('Regeneracja HP',5),kiRegenPct:b('Regeneracja KI',5),
 techniqueBasePct:b('Bazowy atak techniki',8),
 enemyStrengthReductionPct:b('Redukcja Siły wroga',4),enemySpeedReductionPct:b('Redukcja Szybkości wroga',4),
 enemyEnduranceReductionPct:b('Redukcja Wytrzymałości wroga',4),enemyIntelligenceReductionPct:b('Redukcja Inteligencji wroga',4),
 enemyKiReductionPct:b('Redukcja KI wroga',4),armorBoostPct:b('Wzmocnienie pancerza',4),
 mobExpPct:b('EXP z mobów',8),mobGoldPct:b('Złoto z mobów',8),trainingResultPct:b('Wynik treningu',8),
 trainingBaseBonusPercent:b('Bazowa wartość treningu',8),orbExpPct:b('EXP Kuli',8),
 dropChancePct:b('Drop',3),doubleMobDropChance:b('Podwójny łup',3),doublePvmExpPct:b('Podwójny EXP',3),kiParticlePct:b('Szansa na Uśpioną cząstkę',3),
 bossRespawnMinutes:b('Skrócenie odnowienia bossa',2,' min'),gloryBonus:b('Punkty chwały',3,'')
});
// „Redukcja statystyki wroga” to jedno miejsce w puli; przy losowaniu wybiera jedną z pięciu statystyk.
const enemyStat=['enemyStrengthReductionPct','enemySpeedReductionPct','enemyEnduranceReductionPct','enemyIntelligenceReductionPct','enemyKiReductionPct'];
const kind=(label,main,pool)=>({label,main,pool});
export const kiKinds=Object.freeze({
 ataku:kind('Ataku','attack',['attackValuePct','critChance','critDamage','armorPenetration','attackSpeedPct','averageDamagePct','bleedChance','strengthPct']),
 mocy:kind('Mocy','techniqueValuePct',['techniqueCritChance','techniqueCritDamage','averageTechniqueDamagePct','kiPct','intelligencePct','maxKi','maxKiPct','kiRegenPct']),
 ducha:kind('Ducha','defense',['defensePct','hp','maxHpPct','hpRegenPct','criticalDamageReduction','techniqueReductionPct','endurancePct','techniqueBasePct',enemyStat,'armorBoostPct']),
 mistrzostwa:kind('Mistrzostwa','trainingResultPct',['trainingBaseBonusPercent','mobExpPct','doublePvmExpPct','dropChancePct','doubleMobDropChance','mobGoldPct','bossRespawnMinutes','orbExpPct','kiParticlePct']),
 boga:kind('Boga','raceReduction',['defensePct','hp','maxHpPct','criticalDamageReduction','techniqueReductionPct','hpRegenPct','techniqueBasePct',enemyStat,'armorBoostPct']),
 zniszczenia:kind('Zniszczenia','raceDamage',['attackValuePct','critChance','critDamage','armorPenetration','bleedChance','stunChance','techniqueValuePct']),
 demonow:kind('Demonów','allStatsPct',['attack','defense','maxHpPct','critChance','criticalDamageReduction','averageDamagePct','techniqueReductionPct','attackSpeedPct',enemyStat,'armorBoostPct']),
 zaswiatow:kind('Zaświatów','averageDamagePct',['armorPenetration','criticalDamageReduction','techniqueCritDamage','techniqueReductionPct','stunChance','maxHpPct','gloryBonus','techniqueBasePct',enemyStat,'armorBoostPct'])
});
export const kiDefinitionId=key=>'energia-ki-'+key;
export const kiKindOf=definitionId=>{const key=String(definitionId).slice('energia-ki-'.length);return String(definitionId).startsWith('energia-ki-')&&Object.hasOwn(kiKinds,key)?key:null;};
export const kiQualityIndex=quality=>Math.max(0,kiQualities.indexOf(quality));
export const kiTradeable=quality=>kiQualities.indexOf(quality)>=kiQualities.indexOf('epic');

export function rollKi(key,quality,random=randomInt){
 const {main,pool}=kiKinds[key],left=[...pool],bonuses=[main],q=kiQualityIndex(quality);
 while(bonuses.length<bonusCount[q]&&left.length){
  const [picked]=left.splice(random(left.length),1);
  bonuses.push(Array.isArray(picked)?picked[random(picked.length)]:picked);
 }
 return {bonuses,...(qualityTime[q]?{timeMs:qualityTime[q]}:{})};
}
export function kiValue(key,quality,level=0){
 const {base,unit}=kiBonuses[key],value=base*qualityShare[kiQualityIndex(quality)]/100*(1+.25*level);
 return unit===''?Math.max(1,Math.round(value)):Math.round(value*100)/100;
}
// Jedna mapa statystyk z całego koła; te same bonusy z różnych energii się sumują.
export function wheelBonuses(wheel){
 const map={};
 for(const e of Object.values(wheel??{})){
  if(e.timeMs!==undefined&&e.timeMs<=0)continue;
  for(const key of e.bonuses??[]){
   const bonus=kiBonuses[key];if(!bonus)continue;
   for(const stat of bonus.keys??[key])map[stat]=Math.round(((map[stat]??0)+kiValue(key,e.quality,e.level))*100)/100;
  }
 }
 return map;
}
// Dane dla dymka i okna.
export function kiView(definitionId,quality,level,attributes){
 const key=kiKindOf(definitionId);if(!key)return null;
 return {kind:key,level,lines:(attributes?.bonuses??[]).filter(k=>kiBonuses[k]).map(k=>kiBonuses[k].label+' +'+String(kiValue(k,quality,level)).replace('.',',')+kiBonuses[k].unit),timeMs:attributes?.timeMs??null};
}

export async function assertKiRoom(c,characterId,definitionId,quality){
 const {rows:[r]}=await c.query('SELECT count(*)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND quality_id=$3 AND bag_slot IS NULL AND equipment_slot IS NULL',[characterId,definitionId,quality]);
 if(r.n>=kiStoreSize)throw Error('ki_store_full');
}
export async function insertKi(c,characterId,{definitionId,quality,level=0,attributes,bound=false}){
 await assertKiRoom(c,characterId,definitionId,quality);
 const {rows:[row]}=await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,upgrade_level,quantity,attributes) VALUES($1,$2,$3,$4,1,$5::jsonb) RETURNING id,bag_slot,quantity',
  [characterId,definitionId,quality,level,JSON.stringify({...(attributes??rollKi(kiKindOf(definitionId),quality)),...(bound&&{dragonBound:true})})]);
 return row;
}
// Energie z innych źródeł (łup, poczta, depozyt, stare wiersze w plecaku) przenoszą się do ekwipunku energii i dostają bonusy.
export async function settleKiItems(c,characterId){
 const {rows}=await c.query(`SELECT id,definition_id,quality_id,quantity,attributes FROM inventory_items WHERE character_id=$1 AND equipment_slot IS NULL
  AND definition_id=ANY($2::text[]) AND (bag_slot IS NOT NULL OR NOT attributes ? 'bonuses') FOR UPDATE`,[characterId,Object.keys(kiKinds).map(kiDefinitionId)]);
 for(const row of rows??[]){
  const key=kiKindOf(row.definition_id);
  const keep=row.attributes?.bonuses?row.attributes:{...row.attributes,...rollKi(key,row.quality_id)};
  await c.query('UPDATE inventory_items SET bag_slot=NULL,quantity=1,attributes=$2::jsonb WHERE id=$1',[row.id,JSON.stringify(keep)]);
  for(let i=1;i<Number(row.quantity);i++)await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,attributes) VALUES($1,$2,$3,1,$4::jsonb)',[characterId,row.definition_id,row.quality_id,JSON.stringify({...rollKi(key,row.quality_id),...(row.attributes?.dragonBound&&{dragonBound:true})})]);
 }
}

async function storedKi(c,characterId,itemId){
 const {rows:[item]}=await c.query('SELECT id,definition_id,quality_id,upgrade_level,attributes FROM inventory_items WHERE id=$1 AND character_id=$2 AND bag_slot IS NULL AND equipment_slot IS NULL FOR UPDATE',[itemId,characterId]);
 if(!item||!kiKindOf(item.definition_id))throw Error('Item not available');
 return item;
}
async function ownedOrb(c,characterId,orbId){
 const {rows:[orb]}=await c.query('SELECT id,definition_id,attributes FROM inventory_items WHERE id=$1 AND character_id=$2 FOR UPDATE',[orbId,characterId]);
 if(!orb||!orb.definition_id.startsWith('energia-ki-')||kiKindOf(orb.definition_id))throw Error('Item not available');
 return orb;
}
const saveWheel=(c,orbId,wheel)=>c.query("UPDATE inventory_items SET attributes=jsonb_set(attributes,'{wheel}',$2::jsonb) WHERE id=$1",[orbId,JSON.stringify(wheel)]);
// Zużywa jedną sztukę materiału z plecaka.
async function spend(c,characterId,definitionId){
 const {rows:[row]}=await c.query("SELECT id,quantity,attributes FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL ORDER BY attributes ? 'dragonBound',bag_slot LIMIT 1 FOR UPDATE",[characterId,definitionId]);
 if(!row)throw Error('ki_material_missing');
 if(BigInt(row.quantity)===1n)await c.query('DELETE FROM inventory_items WHERE id=$1',[row.id]);
 else await c.query('UPDATE inventory_items SET quantity=quantity-1 WHERE id=$1',[row.id]);
}
const roll=(random,pct)=>random(100)<pct;

export async function kiInsert(c,{characterId,itemId,orbId},now=Date.now){
 const orb=await ownedOrb(c,characterId,orbId),item=await storedKi(c,characterId,itemId),key=kiKindOf(item.definition_id);
 if(orb.attributes?.wheel?.[key])throw Error('ki_socket_taken');
 await c.query('DELETE FROM inventory_items WHERE id=$1',[item.id]);
 await c.query("UPDATE inventory_items SET attributes=attributes||jsonb_build_object('wheel',$2::jsonb,'wheelAt',$3::bigint) WHERE id=$1",
  [orb.id,JSON.stringify({...orb.attributes?.wheel,[key]:{...item.attributes,quality:item.quality_id,level:item.upgrade_level}}),now()]);
 return {kiAction:'insert',success:true};
}
export async function kiRemove(c,{characterId,orbId,kind:key,siphon},random=randomInt){
 const orb=await ownedOrb(c,characterId,orbId),entry=orb.attributes?.wheel?.[key];
 if(!entry)throw Error('Item not available');
 const {quality,level,...attributes}=entry,definitionId=kiDefinitionId(key);
 await assertKiRoom(c,characterId,definitionId,quality);
 if(siphon)await spend(c,characterId,'ki-siphon');
 const success=roll(random,siphon?kiSiphonRemovePct:kiRemovePct);
 const wheel={...orb.attributes.wheel};delete wheel[key];
 await saveWheel(c,orb.id,wheel);
 if(success)await insertKi(c,characterId,{definitionId,quality,level,attributes});
 return {kiAction:'remove',success};
}
export async function kiMerge(c,{characterId,itemId,otherId},random=randomInt){
 if(itemId===otherId)throw Error('ki_merge_pair');
 const a=await storedKi(c,characterId,itemId),other=await storedKi(c,characterId,otherId),q=kiQualityIndex(a.quality_id);
 if(a.definition_id!==other.definition_id||a.quality_id!==other.quality_id||q>=kiQualities.length-1)throw Error('ki_merge_pair');
 // Miejsce na lepszą sprawdzamy przed losowaniem, żeby pełna karta nie dawała darmowych powtórek.
 await assertKiRoom(c,characterId,a.definition_id,kiQualities[q+1]);
 const success=roll(random,kiMergeChancePct);
 await c.query('DELETE FROM inventory_items WHERE id=ANY($1::uuid[])',[[a.id,other.id]]);
 const bound=!!(a.attributes?.dragonBound||other.attributes?.dragonBound);
 const row=await insertKi(c,characterId,{definitionId:a.definition_id,quality:kiQualities[success?q+1:q],bound});
 return {kiAction:'merge',success,itemId:row.id};
}
// Ulepszenie (Cząstka czystej KI) albo wydłużenie (Nasycenie KI) energii z ekwipunku lub z koła.
export async function kiImprove(c,{characterId,itemId,orbId,kind:key,material},random=randomInt){
 let entry,save;
 if(itemId){
  const item=await storedKi(c,characterId,itemId);
  entry={...item.attributes,level:item.upgrade_level};
  save=({level,...attributes})=>c.query('UPDATE inventory_items SET upgrade_level=$2,attributes=$3::jsonb WHERE id=$1',[item.id,level,JSON.stringify(attributes)]);
 }else{
  const orb=await ownedOrb(c,characterId,orbId);
  entry=orb.attributes?.wheel?.[key];
  if(!entry)throw Error('Item not available');
  save=next=>saveWheel(c,orb.id,{...orb.attributes.wheel,[key]:next});
 }
 if(material==='ki-saturation'){
  if(entry.timeMs===undefined||entry.timeMs>=kiMaxTimeMs)throw Error('ki_time_full');
  await spend(c,characterId,material);
  await save({...entry,timeMs:Math.min(kiMaxTimeMs,entry.timeMs+day)});
  return {kiAction:'extend',success:true};
 }
 const level=entry.level??0;
 if(level>=kiUpgradeChances.length)throw Error('ki_max_level');
 await spend(c,characterId,'ki-pure-fragment');
 const success=roll(random,kiUpgradeChances[level]);
 await save({...entry,level:success?level+1:Math.max(0,level-1)});
 return {kiAction:'upgrade',success};
}
export async function kiBurn(c,{characterId,itemId},grantRemnants){
 const item=await storedKi(c,characterId,itemId),amount=kiRemnants[kiQualityIndex(item.quality_id)];
 await c.query('DELETE FROM inventory_items WHERE id=$1',[item.id]);
 await grantRemnants(c,characterId,amount,!!item.attributes?.dragonBound);
 return {kiAction:'burn',success:true,amount};
}

export function tickWheel(wheel,elapsedMs){
 const next={};
 for(const [key,e] of Object.entries(wheel)){
  if(e.timeMs===undefined){next[key]=e;continue;}
  const timeMs=e.timeMs-elapsedMs;if(timeMs>0)next[key]={...e,timeMs};
 }
 return next;
}
// Wołane przy zapytaniach gracza o jego postać: tylko właściciel sesji i tylko założona kula.
const wornWheel=`SELECT i.id,i.attributes FROM inventory_items i JOIN characters h ON h.id=i.character_id
 JOIN sessions s ON s.account_id=h.account_id AND s.token_hash=$2 AND s.expires_at>now()
 WHERE i.character_id=$1 AND i.equipment_slot=$3 AND i.attributes ? 'wheel'`;
// Czas ubywa tylko energiom z limitem. Dla reszty pominięty wheelAt nie szkodzi: energię z limitem wkłada kiInsert, który go ustawia.
const timed=orb=>!!orb&&Object.values(orb.attributes.wheel??{}).some(e=>e.timeMs!==undefined);
export async function tickKiEnergy(pool,characterId,tokenHash,now=Date.now()){
 const worn=[characterId,tokenHash,orbSlotKey];
 // Żądanie czeka na ten sygnał przed routingiem, więc bez czego odliczać kończy na jednym odczycie, bez transakcji.
 if(!timed((await pool.query(wornWheel,worn)).rows[0]))return;
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  // Koło czytamy drugi raz pod blokadą: mogło się zmienić od pierwszego odczytu.
  const {rows:[orb]}=await c.query(wornWheel+' FOR UPDATE OF i',worn);
  if(timed(orb)){
   const elapsed=Math.max(0,Math.min(kiTickCapMs,now-Number(orb.attributes.wheelAt??now)));
   await c.query("UPDATE inventory_items SET attributes=attributes||jsonb_build_object('wheel',$2::jsonb,'wheelAt',$3::bigint) WHERE id=$1",[orb.id,JSON.stringify(tickWheel(orb.attributes.wheel,elapsed)),now]);
  }
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
