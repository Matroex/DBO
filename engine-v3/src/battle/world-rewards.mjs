import {towerStatKeys,loadPowerTowerRules} from '../content/power-tower-rules.mjs';
import {mobPenaltyExperience} from '../../dist/domain/progression.js';
import {activeRebirthRules} from '../content/rebirth-rules.mjs';
import {addRebirthCounter} from '../character/rebirth-counters.mjs';
import {collectOrbProgress} from '../inventory/ki-orb.mjs';
import {revisionContent,revisionDefinitions} from '../content/content-cache.mjs';
import {rollPvpDrops} from '../../dist/domain/pvp-sources.js';
// A battle may still be pinned to a revision predating PvP jewelry.
async function appendPvpGear(c,row,items,{id,mapId,level},random,bonuses){
 if(!Number.isSafeInteger(level)||level<1)return;
 const rolls=rollPvpDrops(mapId,id,level,random,bonuses);
 if(!rolls.length)return;
 const known=await revisionDefinitions(c,row.revision_id,'item',rolls.map(x=>x.definitionId));
 for(const drop of rolls)if(known.has(drop.definitionId))items.push(drop);
}
import {effectsAt,loadEffects} from '../character/dragon-shop.mjs';
async function killEffects(c,row,kill){
 const rows=kill.batch?(kill.batch.effects??=await loadEffects(c,row.character_id,kill.at)):await loadEffects(c,row.character_id,kill.at);
 return effectsAt(rows,kill.at);
}
import {isParticleDrop,particleIdOf,loadParticleDefs,applyParticleBonus,collectedParticles,boostParticleRows} from '../character/particles.mjs';
import {recordDailyActivity} from '../character/daily-activities.mjs';
import {recordHunterProgress} from '../character/hunter-progress.mjs';
import {baseMobId} from '../content/quest-enemy-name.mjs';
import {addBattlePoints} from '../character/dashboard-metrics.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {loadSmithRules} from '../inventory/smith-experience.mjs';
import {smithProfessionProgress} from '../../dist/domain/smith-profession.js';
import {recordQuestKill} from '../content/quest-service.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {loadWorldEnemy} from './world-enemy.mjs';
import {rollBossLoot,rollEssenceQuality} from './world-boss.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {mobRewardXp,validateMobXpRules} from '../../dist/domain/mob-rewards.js';
import {rollMiniatureLoot,rollWorldMobLoot} from '../../dist/domain/world-loot.js';
import {rollLoot} from '../../dist/domain/loot.js';
import {loadChestRules,rollBossChests,rollChestDrops} from '../content/chest-rules.mjs';
import {dropCardRules,rollCardDrop} from '../content/card-rules.mjs';
import {loadHighTowerRules,towerChestId} from '../content/high-tower-rules.mjs';
import {towerCatalog,similarEnemy,completeTowerFloor} from './power-tower.mjs';
export function mergeWorldLoot(loot,items){
 for(const item of items){
  if(typeof item.definitionId!=='string'||typeof item.qualityId!=='string'||!Number.isSafeInteger(item.quantity)||item.quantity<1)throw Error('Invalid world loot');
  const old=loot.find(x=>x.definitionId===item.definitionId&&x.qualityId===item.qualityId&&(x.upgradeLevel??0)===(item.upgradeLevel??0));
  if(old){old.quantity+=item.quantity;if(!Number.isSafeInteger(old.quantity))throw Error('Loot overflow');}
  else loot.push({definitionId:item.definitionId,qualityId:item.qualityId,quantity:item.quantity,...item.upgradeLevel!=null&&{upgradeLevel:item.upgradeLevel}});
 }
}
const noLootBonuses={gearPct:0,chipPct:0,spiritPct:0,doublePct:0};
// Bonusy dropu z mobów jak dropChance w main; te same wartości pokazuje okno „Możliwy drop”.
export const mobLootBonuses=(equipment,spiritDrop,wishPct=0)=>({...(wishPct?{relativePct:wishPct}:{}),gearPct:sumEquipment(equipment,['dropChancePct']),chipPct:sumEquipment(equipment,['chipDropChancePct']),spiritPct:spiritDrop,doublePct:sumEquipment(equipment,['doubleMobDropChance'])});
export function playerLootBonuses(p,buff){
 return mobLootBonuses(p.equipment,p.spirit.drop,buff.drop+(buff.premiumDrop??0)+(p.stats.wishDropPct??0)+(p.guild.hq?.dropPct??0)+(p.formPool?.mobDropPct??0)+Number(p.rebirth?.loot??0));
}
// [43a] Tabele łupów z podniesioną szansą cząsteczek (bonus puli włączonej formy).
const boostTables=(tables,pct)=>pct?Object.fromEntries(Object.entries(tables).map(([k,t])=>[k,t&&{...t,rows:boostParticleRows(t.rows,pct)}])):tables;
export async function mobSmithDropPct(c,characterId,revisionId,equipment){
 const smith=(await c.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[characterId])).rows[0];
 return smithProfessionProgress(Number(smith?.experience??0),await loadSmithRules(c,revisionId)).smithDropBonus+sumEquipment(equipment,['smithDropChancePct']);
}
// Przedmioty fabularne: drop z etapu questa (kreator), tylko na tym etapie i maksymalnie jedna sztuka.
// Ustawienia dropu bierzemy z opublikowanej wersji tego samego etapu, więc działają też dla questów w trakcie.
export async function loadQuestDrops(c,characterId,revisionId){
 const {rows}=await c.query(`SELECT o.step->>'target' AS item,COALESCE(CASE WHEN pub.step->>'requirement'=o.step->>'requirement' AND pub.step->>'target'=o.step->>'target' THEN pub.step->'drop' END,o.step->'drop') AS drop
  FROM character_quest_progress p
  JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id
  CROSS JOIN LATERAL (SELECT d.data->'steps'->p.step_index AS step) o
  LEFT JOIN LATERAL (SELECT q.data->'steps'->p.step_index AS step FROM content_definitions q JOIN content_revisions r ON r.id=q.revision_id WHERE r.status='published' AND q.kind='quest' AND q.definition_id=p.quest_id) pub ON true
  WHERE p.character_id=$1 AND NOT p.completed AND o.step->>'requirement' IN ('item','loot')
   AND EXISTS(SELECT 1 FROM content_definitions i WHERE i.revision_id=$2 AND i.kind='item' AND i.definition_id=o.step->>'target')
   AND NOT EXISTS(SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id=o.step->>'target')
   AND NOT EXISTS(SELECT 1 FROM stored_items WHERE character_id=$1 AND definition_id=o.step->>'target')`,[characterId,revisionId]);
 return rows.filter(r=>r.drop);
}
export function rollQuestDrops(quests,enemy,bonuses,pendingLoot,random){
 const taken=new Set(pendingLoot.map(i=>i.definitionId)),drops=[];
 for(const {item,drop} of quests){
  if(drop.mapId!==enemy.mapId||drop.enemyId!==enemy.id||taken.has(item))continue;
  const rolled=rollLoot([{itemId:item,quantity:1,chancePct:drop.chancePct}],{...bonuses,doublePct:0},random);
  if(rolled.length){taken.add(item);drops.push(...rolled);}
 }
 return drops;
}
export async function materializeWorldLoot(c,row,drops,killAt){
 const items=[];
 let particleDefs=null,collected=null;
 for(const d of drops){
  if(d.itemId==='ki-particle'){
   // Liczymy w transakcji walki, niezależnie od terminu odbioru łupu.
   const claimed=await c.query(`INSERT INTO character_ki_particle_drops(character_id,drop_day,amount)
    VALUES($1,$2,1) ON CONFLICT(character_id,drop_day) DO UPDATE
    SET amount=character_ki_particle_drops.amount+1 WHERE character_ki_particle_drops.amount<150
    RETURNING amount`,[row.character_id,dayKey.format(new Date(killAt))]);
   if(!claimed.rowCount)continue;
  }
  // Cząsteczka nie jest przedmiotem: trafia do łupu jako wpis „particle:<id>”, a przy odbiorze do licznika postaci.
  if(isParticleDrop(d.itemId)){
   particleDefs??=await loadParticleDefs(c,row.revision_id);
   const id=particleIdOf(d.itemId);
   // Cząsteczka dropi dopiero postaci z techniką, która jej wymaga.
   if(!particleDefs.has(id)||!(collected??=await collectedParticles(c,row.character_id,row.revision_id)).has(id))continue;
   items.push({definitionId:d.itemId,qualityId:'particle',quantity:d.quantity});continue;
  }
  const item=(await revisionDefinitions(c,row.revision_id,'item',[d.itemId])).get(d.itemId);
  const qualityId=defaultItemQuality(item);
  if(!qualityId)throw Error('Missing or invalid loot item '+d.itemId);
  items.push({definitionId:d.itemId,qualityId,quantity:d.quantity});
 }
 return items;
}
async function calculateDungeonKill(c,row,kill,random){
 const buff=await killEffects(c,row,kill);
 const chests=[...rollChestDrops(await loadChestRules(c,row.revision_id),buff.premiumDrop,random),...rollCardDrop(await dropCardRules(c,row.revision_id),buff.premiumDrop,random)];
 if(kill.enemy.dungeonCommander&&!kill.enemy.dungeonFinal)return {xp:0n,gold:0n,items:await materializeWorldLoot(c,row,chests,kill.at)};
 const p=await snapshot(c,row,kill.batch);
 const tables=await revisionDefinitions(c,row.revision_id,'loot_table',['world_dungeon','world_hidden','world_dungeon_completion','world_miniature']);
 const get=id=>{const table=tables.get(id);if(!table)throw Error('Missing loot table '+id);return {...table,rows:boostParticleRows(table.rows,p.formPool?.particleDropPct)};};
 let drops;
 if(kill.enemy.dungeonFinal){
  // Skrzyń Wieży jest tyle, ile ustawiono w kreatorze (osobno dla trybu ręcznego); reszta tabeli losuje się jak dotąd.
  const rules=await loadHighTowerRules(c,row.revision_id),count=row.state.manualTower?rules.manualChests:rules.autoChests;
  drops=rollLoot(get('world_dungeon_completion').rows.filter(r=>r.itemId!==towerChestId),{...noLootBonuses,relativePct:buff.premiumDrop+(p.stats.wishDropPct??0)+(p.guild.hq?.dropPct??0)},random);
  if(count)drops.push({itemId:towerChestId,quantity:count});
 }else{
  const hidden=boostKiParticle(get('world_hidden'),p);
  const bonuses=playerLootBonuses(p,buff);
  drops=rollLoot(get('world_dungeon').rows,bonuses,random);
  if(kill.playerLevel>=(hidden.minimumPlayerLevel??100))drops.push(...rollLoot(hidden.rows,{...noLootBonuses,relativePct:buff.premiumDrop},random));
  drops.push(...rollMiniatureLoot(tables.get('world_miniature'),random,(p.guild.hq?.miniPct??0)+buff.mini+buff.premiumDrop+Number(p.rebirth?.miniBalls??0)));
 }
 const items=await materializeWorldLoot(c,row,[...drops,...chests],kill.at);
 await rollPvmZenkai(c,row,p,kill.playerLevel,random);
 return {xp:0n,gold:0n,items};
}
// [T-008] Węzeł drzewka: szansa na Zenkai Power po zabiciu w PvM, o sile jak za piętro Wieży.
export async function rollPvmZenkai(c,row,p,level,random){
 const chance=Number(p.rebirth?.zenkaiPvm??0);
 if(!(chance>0&&random()*100<chance))return;
 const stat=towerStatKeys[Math.min(4,Math.floor(random()*5))],{zenkaiPerLevel}=await loadPowerTowerRules(c,row.revision_id);
 const gain=Math.round(zenkaiPerLevel*level*(1+((p.formPool?.zenkaiPowerPct??0)+Number(p.rebirth?.pvmPoints??0))/100));
 await c.query(`INSERT INTO character_power_tower(character_id,zenkai_${stat}) VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET zenkai_${stat}=character_power_tower.zenkai_${stat}+EXCLUDED.zenkai_${stat}`,[row.character_id,gain]);
}
async function calculateTowerKill(c,row,kill,random){
 const batch=kill.batch,p=await snapshot(c,row,batch),buff=await killEffects(c,row,kill);
 const catalog=batch?batch.tower??=await towerCatalog(c,row.revision_id):await towerCatalog(c,row.revision_id);
 const {rules,tables}=catalog,{floor,towerBoss}=kill.enemy;
 const range=rules.drops.find(r=>floor>=r.fromFloor&&floor<=r.toFloor);
 const similar=await similarEnemy(c,row.revision_id,catalog,towerBoss?'boss':'mob',floor);
 const bonuses=playerLootBonuses(p,buff);
 let drops;
 if(towerBoss){
  const rows=boostParticleRows(range?.boss.length?range.boss:similar?.drops??[],p.formPool?.particleDropPct);
  drops=rollLoot(rows,{...bonuses,doublePct:p.skills.doubleBossDrop+sumEquipment(p.equipment,['doubleBossRewardsChance'])},random);
  const hidden=tables.hidden&&boostKiParticle(tables.hidden,p);
  if(hidden&&kill.playerLevel>=(hidden.minimumPlayerLevel??100))drops.push(...rollLoot(hidden.rows,{...noLootBonuses,relativePct:buff.premiumDrop+rules.bossHiddenDropBonusPct},random));
 }else{
  const smithBonusPct=await mobSmithDropPct(c,row.character_id,row.revision_id,p.equipment);
  drops=rollWorldMobLoot(boostTables(tables.hidden?{...tables,hidden:boostKiParticle(tables.hidden,p)}:tables,p.formPool?.particleDropPct),{mapId:similar?.mapId??'',name:similar?.name??'',playerLevel:kill.playerLevel,smithBonusPct,bonuses,customRows:boostParticleRows(range?.mob.length?range.mob:similar?.drops,p.formPool?.particleDropPct),miniPct:(p.guild.hq?.miniPct??0)+buff.mini+buff.premiumDrop+Number(p.rebirth?.miniBalls??0),hiddenPct:buff.premiumDrop},random);
 }
 applyParticleBonus(drops,sumEquipment(p.equipment,['particleDoubleChancePct']),sumEquipment(p.equipment,['particleTripleChancePct']),random);
 drops.push(...rollChestDrops(await loadChestRules(c,row.revision_id),buff.premiumDrop,random),...rollCardDrop(await dropCardRules(c,row.revision_id),buff.premiumDrop,random));
 const items=await materializeWorldLoot(c,row,drops,kill.at);
 if(towerBoss)await completeTowerFloor(c,{characterId:row.character_id,floor,level:kill.playerLevel,perLevel:rules.zenkaiPerLevel*(1+((p.formPool?.zenkaiPowerPct??0)+Number(p.rebirth?.pvmPoints??0))/100),random});
 return {xp:0n,gold:0n,items};
}
// „Szansa na Uśpioną cząstkę” z energii zwiększa szansę tego jednego łupu o tyle procent.
export function boostKiParticle(table,p){
 const pct=sumEquipment(p.equipment,['kiParticlePct'])+Number(p.rebirth?.orbPower??0);
 return pct?{...table,rows:table.rows.map(r=>r.itemId==='ki-particle'?{...r,chancePct:r.chancePct*(1+pct/100)}:r)}:table;
}
// EXP za bossa jak dbiGainExp(…,true) w main: premia gildii, sprzętu i ducha, potem szansa na podwojenie.
export function bossRewardXp(rules,exp,p,gear,random){
 let xp=Math.floor(Number(exp)*(1+(p.guild.education+gear('expBonusPct','experienceBonusPct')+rules.spiritFactor*p.spirit.exp)/100));
 const chance=p.skills.doublePvmExp+gear('doublePvmExpPct')+gear('chipDoublePvmExpPct');
 if(chance>0&&random()*100<chance)xp*=2;
 return BigInt(xp);
}
// Liczniki z wielu zabójstw jednego rozliczenia zapisujemy raz, a nie po każdym mobie.
export const createKillBatch=()=>({player:null,points:0n,daily:new Map(),hunter:new Map(),quest:new Map(),hq:{exp:0n,points:0,boss:0}});
const dayKey=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw'});
const count=(map,key,value)=>{const old=map.get(key);if(old)old.amount++;else map.set(key,{...value,amount:1});};
export async function flushKillBatch(c,row,batch){
 const characterId=row.character_id;
 // Zwracamy to, co się zmieniło: klient pobiera po rozliczeniu tylko te zasoby.
 const battlePoints=batch.points>0n?await addBattlePoints(c,characterId,batch.points):null;
 let quests=0;
 for(const d of batch.daily.values())await recordDailyActivity(c,{characterId,kind:d.kind,at:d.at,amount:d.amount});
 for(const h of batch.hunter.values())await recordHunterProgress(c,{characterId,type:h.type,target:h.target,at:h.at,amount:h.amount});
 for(const q of batch.quest.values())quests+=await recordQuestKill(c,{characterId,...q});
 const {exp,points,boss}=batch.hq;
 if(exp>0n||points||boss)await c.query('UPDATE guilds g SET guild_exp=guild_exp+$2,guild_points=guild_points+$3,boss_points=boss_points+$4 FROM guild_members m WHERE m.character_id=$1 AND g.id=m.guild_id',[characterId,exp.toString(),points,boss]);
 const orb=await collectOrbProgress(c,characterId,{guild:Number(exp)});
 return {battlePoints,quests,orb};
}
const snapshot=async(c,row,batch)=>batch?batch.player??=await loadPlayerSnapshot(c,row.character_id,row.revision_id):loadPlayerSnapshot(c,row.character_id,row.revision_id);
// W kwaterze postać dostaje 1/100 EXP, resztę gildia. Za członka gildii 1 punkt gildyjny, za bossa 5 punktów bossa.
async function shareHqXp(c,characterId,xp,boss,pointsBonus,batch,pointsPct=0){
 // Gracz dostaje zawsze co najmniej 1 EXP, żeby przy słabych potworach nie było zera.
 const own=xp>0n&&xp<100n?1n:xp/100n;
 if(batch){batch.hq.exp+=xp-own;batch.hq.points+=boss?0:(1+pointsBonus)*(100+pointsPct)/100;batch.hq.boss+=boss?5:0;return own;}
 await collectOrbProgress(c,characterId,{guild:Number(xp-own)});
 await c.query('UPDATE guilds g SET guild_exp=guild_exp+$2,guild_points=guild_points+$3,boss_points=boss_points+$4 FROM guild_members m WHERE m.character_id=$1 AND g.id=m.guild_id',[characterId,(xp-own).toString(),boss?0:(1+pointsBonus)*(100+pointsPct)/100,boss?5:0]);
 return own;
}
// World Boss: losowania z listy łupu i dokładnie jedna esencja bossa; bez EXP i złota.
async function calculateWorldBossKill(c,row,kill,random){
 const b=row.state.worldBoss,items=[],buff=await killEffects(c,row,kill);
 mergeWorldLoot(items,await materializeWorldLoot(c,row,rollBossLoot(b.loot,b.lootRolls,random),kill.at));
 const chests=await loadChestRules(c,row.revision_id);
 mergeWorldLoot(items,await materializeWorldLoot(c,row,[...rollChestDrops(chests,buff.premiumDrop,random),...rollBossChests(chests,b.id,random),...rollCardDrop(await dropCardRules(c,row.revision_id),buff.premiumDrop,random)],kill.at));
 mergeWorldLoot(items,[{definitionId:b.essence,qualityId:rollEssenceQuality(b.essenceChances,random),quantity:1}]);
 await addRebirthCounter(c,row.character_id,'worldBosses');
 return {xp:0n,gold:0n,items};
}
export async function calculateWorldKill(c,row,kill,random=Math.random){
 if(row.state?.worldBoss)return calculateWorldBossKill(c,row,kill,random);
 if(row.state?.mode==='dungeon')return calculateDungeonKill(c,row,kill,random);
 if(row.state?.mode==='tower')return calculateTowerKill(c,row,kill,random);
 const batch=kill.batch,p=await snapshot(c,row,batch),buff=await killEffects(c,row,kill);
 const e=await loadWorldEnemy(c,row.revision_id,kill.enemy.id,kill.enemy.level);
 const inHq=e.mapId==='kwatera';
 const gear=(...keys)=>sumEquipment(p.equipment,keys);
 const defs=await revisionContent(c,row.revision_id,'kill-tables',async()=>(await c.query("SELECT kind,definition_id,data FROM content_definitions WHERE revision_id=$1 AND (kind='loot_table' OR (kind='combat_rules' AND definition_id IN ('mob_xp','experience','rebirth')))",[row.revision_id])).rows);
 const rules=defs.find(d=>d.definition_id==='mob_xp')?.data;
 const tables=Object.fromEntries(defs.filter(d=>d.kind==='loot_table'&&d.definition_id.startsWith('world_')).map(d=>[d.definition_id.slice(6),d.data]));
 const boss=e.mode==='boss';
 // Bonus gildii „Poziomy potworów” podnosi poziom moba przy EXP i złocie, jak battleMobLevel w main.
 const mobLevel=e.level+(boss||inHq?0:p.guild.mobLevel??0);
 const baseXp=boss?bossRewardXp(validateMobXpRules(rules),e.exp,p,gear,random):mobRewardXp(validateMobXpRules(rules),mobLevel,kill.playerLevel,e.variant??1,{guildEducation:p.guild.education,gearExpPct:gear('expBonusPct','experienceBonusPct'),spiritExp:p.spirit.exp,skillMobPct:p.skills.mobExp,gearMobPct:gear('mobExpPct'),skillDoublePct:p.skills.doublePvmExp,gearDoublePct:gear('doublePvmExpPct'),chipDoublePct:gear('chipDoublePvmExpPct')},random);
 // „100% do zdobywanego doświadczenia” z kwatery.
 // [T-008] Po odrodzeniu połowa EXP od progu przesuwa się razem ze ścianą.
 let experienceRules=defs.find(d=>d.definition_id==='experience')?.data;
 const rebirthRules=activeRebirthRules(defs.find(d=>d.definition_id==='rebirth')?.data);
 if(rebirthRules&&experienceRules?.mobPenaltyLevel!==undefined)experienceRules={...experienceRules,mobPenaltyLevel:experienceRules.mobPenaltyLevel+rebirthRules.wallStep*(p.rebirth?.count??0)};
 const xp=mobPenaltyExperience(experienceRules,kill.playerLevel,baseXp*BigInt(100+(boss?0:buff.xp)+buff.premiumXp+buff.guildXp+(p.guild.hq?.expPct??0)+Math.round(p.formPool?.expPct??0)+(boss?0:Math.round(Number(p.rebirth?.mobs??0))))/100n);
 // Mnożnik „złoto z mobów” tylko dla zwykłych mobów; premie liczą się od obniżonej kwoty.
 const goldBase=boss?e.gold:(e.combat?.gold??e.stats.gold/e.level*mobLevel)*(rules.goldPct??50)/100;
 const goldValue=Math.floor(goldBase*(1+(gear('goldBonusPct','battleGoldBonusPct')+buff.guildGold+20*p.spirit.gold+(p.formPool?.goldPct??0)+Number(p.rebirth?.fish??0)+(boss?0:buff.gold+p.skills.mobGold+gear('mobGoldPct')))/100))+Math.trunc(gear('killGold'));
 if(!Number.isSafeInteger(goldValue)||goldValue<0)throw Error('Invalid world gold');
 const bonuses=playerLootBonuses(p,buff);
 const smithBonusPct=boss?0:await mobSmithDropPct(c,row.character_id,row.revision_id,p.equipment);
 if(tables.hidden)tables.hidden=boostKiParticle(tables.hidden,p);
 const particlePct=p.formPool?.particleDropPct;
 const drops=boss?rollLoot(boostParticleRows(e.drops??[],particlePct),{...bonuses,doublePct:p.skills.doubleBossDrop+gear('doubleBossRewardsChance')},random):rollWorldMobLoot(boostTables(inHq?{...tables,particles:undefined}:tables,particlePct),{mapId:e.mapId,name:e.name,playerLevel:kill.playerLevel,smithBonusPct,bonuses,customRows:boostParticleRows(e.drops,particlePct),miniPct:(p.guild.hq?.miniPct??0)+buff.mini+buff.premiumDrop+Number(p.rebirth?.miniBalls??0),hiddenPct:buff.premiumDrop},random);
 // Postęp questów zmienia się dopiero po rozliczeniu, więc przy wielu zabójstwach czytamy go raz.
 const questDrops=batch?batch.questDrops??=await loadQuestDrops(c,row.character_id,row.revision_id):await loadQuestDrops(c,row.character_id,row.revision_id);
 // Drop z bieżącej walki jest już w kill.pendingLoot, więc druga sztuka nie wypadnie.
 drops.push(...rollQuestDrops(questDrops,e,bonuses,kill.pendingLoot??[],random));
 applyParticleBonus(drops,gear('particleDoubleChancePct'),gear('particleTripleChancePct'),random);
 const chests=await loadChestRules(c,row.revision_id);
 drops.push(...rollChestDrops(chests,buff.premiumDrop,random),...rollCardDrop(await dropCardRules(c,row.revision_id),buff.premiumDrop,random));
 // Po wyczerpanym limicie dziennym registerBossVictory cofa całe rozliczenie, razem ze skrzynią.
 if(boss)drops.push(...rollBossChests(chests,e.id,random));
 const items=await materializeWorldLoot(c,row,drops,kill.at);
 await rollPvmZenkai(c,row,p,kill.playerLevel,random);
 if(!boss){
  await appendPvpGear(c,row,items,e,random,bonuses);
  const points=Math.trunc(1+p.spirit.battlePoints+gear('battlePointsBonus'));
  if(!Number.isSafeInteger(points)||points<0)throw Error('Invalid battle points reward');
  if(points>0){
   if(batch)batch.points+=BigInt(points);
   else await addBattlePoints(c,row.character_id,BigInt(points));
  }
 }
 const at=new Date(kill.at),day=dayKey.format(at);
 const daily={kind:boss?'bosses':'kills',at},hunter={type:boss?'boss':'kills',target:boss?e.id:baseMobId(e.id,e.mapId,e.variant)??e.id,at};
 const quest={mapId:e.mapId,enemyName:e.name,bossId:boss?e.id:null,variant:e.variant,enemyId:e.id,battleRevisionId:row.revision_id};
 if(batch){
  count(batch.daily,daily.kind+'|'+day,daily);count(batch.hunter,hunter.type+'|'+hunter.target+'|'+day,hunter);count(batch.quest,e.id+'|'+e.name+'|'+e.variant,quest);
 }else{
  await recordDailyActivity(c,{characterId:row.character_id,...daily});
  await recordHunterProgress(c,{characterId:row.character_id,...hunter});
  await recordQuestKill(c,{characterId:row.character_id,...quest});
 }
 return {xp:inHq?await shareHqXp(c,row.character_id,xp,boss,p.guild.hq?.guildPointsBonus??0,batch,buff.guildPointsPct):xp,gold:BigInt(goldValue),items};
}
