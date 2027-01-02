import {loadMapNames} from '../battle/world-map-names.mjs';
import {randomInt} from 'node:crypto';
import {orbAttributes} from '../inventory/ki-orb.mjs';
import {dragonReward} from '../character/streak.mjs';
import {travelling} from '../character/travel.mjs';
import {isMigratedNorthPickup} from './north-pickup.mjs';
import {matchesQuestKill,baseMobId} from './quest-enemy-name.mjs';
import {recordDailyActivity,countsDailyQuest} from '../character/daily-activities.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {projectQuestCatalog,liveStoryEnemy} from './quest-catalog.mjs';
import {deferredItemNames} from './deferred-quest-items.mjs';
import {unlockQuestTechnique,loadOwnedTechniques,raceAllowed} from '../character/technique-catalog.mjs';
import {ascendTechnique,ascensionOptions} from '../character/ascension.mjs';
import {applyQuestUpgrade,listQuestUpgradeItems} from './quest-upgrade.mjs';
import {collectMapPickup,listMapPickups} from './map-pickups.mjs';
import {ballIdPrefix} from '../character/dragon-balls.mjs';
import {initialTowerState,advanceTower,TOWER_TICK_MS} from '../battle/tower-climb.mjs';
import {initialKaioState,advanceKaio,kaioKinds} from '../battle/kaio-game.mjs';
import {recordBattle} from '../battle/repository.mjs';
import {loadStoryParticipants} from '../battle/story-participants.mjs';
import {resolveRecordedDuel} from '../battle/duel-service.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {loadSpiritTotal} from '../character/spirit.mjs';
import {validateWorldStep} from '../battle/world-movement.mjs';
import {defaultItemQuality} from './item-definition.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
import {grantOrMail} from '../character/mail.mjs';
import {requiredExperience,validateExperienceRules} from '../../dist/domain/progression.js';
import {grantExperience} from '../character/progression.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {randomUUID} from 'node:crypto';
import {ownValue} from '../../dist/domain/own.js';
import {allowedUpgrade} from './upgrade-limit.mjs';
// All mutations serialize on the character row; reads take one snapshot and no row lock. Unsupported legacy mechanics fail closed.
const attrs=['strength','speed','endurance','intelligence','ki'];
async function definition(c,revisionId,questId){
 const {rows:[r]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='quest' AND definition_id=$2",[revisionId,questId]);
 if(!r?.data?.steps?.length)throw Error('quest_missing');return r.data;
}
async function publishedStep(c,questId,index){
 const {rows:[r]}=await c.query("SELECT d.data->'steps'->$2::int AS step FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='quest' AND d.definition_id=$1",[questId,index]);
 return r?.step??null;
}
async function transaction(pool,accountId,characterId,fn,{begin='BEGIN',lock=' FOR UPDATE'}={}){
 if(!accountId)throw Error('unauthorized');
 const c=await pool.connect();
 try{
  await c.query(begin);
  const {rows:[hero]}=await c.query('SELECT id,level,race_id FROM characters WHERE id=$1 AND account_id=$2'+lock,[characterId,accountId]);
  if(!hero)throw Error('character_missing');
  const result=await fn(c,hero);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
const locked=(pool,accountId,characterId,fn)=>transaction(pool,accountId,characterId,fn);
// [M21] Odczyt: jeden spójny obraz bazy, bez blokady postaci, więc nie czeka na rozliczenie walki ani na inne odczyty.
// Gdy `pending.needed` widzi, że coś trzeba najpierw zapisać, zapis i odczyt idą jak mutacja, pod blokadą.
async function read(pool,accountId,characterId,fn,pending){
 const fresh=await transaction(pool,accountId,characterId,async(c,hero)=>pending&&await pending.needed(c,characterId)?null:{value:await fn(c,hero)},{begin:'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY',lock:''});
 if(fresh)return fresh.value;
 return locked(pool,accountId,characterId,async(c,hero)=>{await pending.write(c,characterId);return fn(c,hero);});
}
async function progress(c,characterId,questId){
 return (await c.query('SELECT * FROM character_quest_progress WHERE character_id=$1 AND quest_id=$2 FOR UPDATE',[characterId,questId])).rows[0];
}
async function checkLocation(c,characterId,mapId){
 const {rows:[r]}=await c.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[characterId]);
 if(r?.map_id!==mapId)throw Error('quest_wrong_map');
}
async function checkIdle(c,characterId){
 await settleSpiritJob(c,characterId,{onlyExpired:true});
 const battle=await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running' UNION ALL SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active'",[characterId]);
 if(battle.rowCount||await travelling(c,characterId))throw Error('quest_busy');
}
async function prerequisite(c,characterId,q){
 if(!q.legacyPrerequisite)return;
 const p=await progress(c,characterId,q.legacyPrerequisite.kind);
 if(!p?.completed)throw Error('quest_requirement_unmet');
 if(q.legacyPrerequisite.stage!==undefined&&p.step_index!==q.legacyPrerequisite.stage)throw Error('quest_requirement_unmet');
}
async function counter(c,p,index=p.step_index){
 const {rows:[r]}=await c.query('SELECT counter FROM character_quest_step_counters WHERE character_id=$1 AND quest_id=$2 AND step_index=$3',[p.character_id,p.quest_id,index]);
 return BigInt(r?.counter??0);
}
export async function consumeQuestItem(c,characterId,itemId,count,{upgrade=null}={}){
 if(typeof itemId!=='string'||!Number.isSafeInteger(count)||count<1)throw Error('quest_requirement_unsupported');
 const {rows}=await c.query('SELECT id,quantity,upgrade_level FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL ORDER BY bag_slot FOR UPDATE',[characterId,itemId]);
 const eligible=rows.filter(r=>upgrade===null||r.upgrade_level===upgrade);
 if(eligible.reduce((n,r)=>n+BigInt(r.quantity),0n)<BigInt(count))throw Error('quest_requirement_unmet');
 let remaining=count;
 for(const r of eligible){
  if(!remaining)break;
  const used=Math.min(remaining,Number(r.quantity));remaining-=used;
  if(used===Number(r.quantity))await c.query('DELETE FROM inventory_items WHERE id=$1 AND character_id=$2',[r.id,characterId]);
  else await c.query('UPDATE inventory_items SET quantity=quantity-$3 WHERE id=$1 AND character_id=$2',[r.id,characterId,used]);
 }
}
async function checkRequirement(c,p,s,hero){
 if(s.requirement==='item'){await consumeQuestItem(c,p.character_id,s.target,s.count);return;}
 // „Zdobądź”: przedmiot zostaje u gracza. Ten przycisk to zapas, gdy miał go już przed etapem.
 if(s.requirement==='loot'){if((await c.query('SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL LIMIT 1',[p.character_id,s.target])).rowCount)return;throw Error('quest_requirement_unmet');}
 if(s.requirement==='white-belt'){await consumeQuestItem(c,p.character_id,'starter-white-belt',1,{upgrade:0});return;}
 if(s.requirement==='spirit-point'){
  if(await loadSpiritTotal(c,p.character_id)>=s.count)return;
  throw Error('quest_requirement_unmet');
 }
 if(s.requirement==='none')return;
 if(s.requirement==='level'&&hero.level>=s.count)return;
 if(['kill','boss','story','climb','training',...kaioKinds].includes(s.requirement)&&await counter(c,p)>=BigInt(s.count))return;
 if(s.requirement==='quest'){
  const other=await progress(c,p.character_id,s.requiredQuestId);if(other?.completed)return;
 }
 if(s.requirement==='quest-victory'){
  const other=await progress(c,p.character_id,s.requiredQuestId);
  if(other&&await counter(c,other,s.requiredStepIndex)>0n)return;
 }
 if(!['none','level','kill','boss','story','climb','training','quest','quest-victory',...kaioKinds].includes(s.requirement))throw Error('quest_requirement_unsupported');
 throw Error('quest_requirement_unmet');
}
// Etapy z minigrą: wieża i planeta Kaio. Zaliczenie powstaje tylko z odtworzonych na serwerze ruchów.
function minigame(s){
 if(s?.requirement==='climb'&&s.target==='high-tower'&&s.count===1)return {initial:initialTowerState,advance:advanceTower};
 if(kaioKinds.includes(s?.requirement)&&s.count===1&&s.game)return {initial:()=>initialKaioState(s.requirement,s.game,randomInt(2147483646)),advance:advanceKaio};
 throw Error('quest_step_unsupported');
}
export {grant as grantReward};
// [43b] Odblokowania, z których gracz wybiera jedno: techniki zastępujące tę samą przemianę.
// shortcut: jeden wybór na etap; druga taka para w tym samym etapie wymagałaby listy wyborów.
async function choiceRewards(c,revisionId,rewards,characterId){
 const ids=rewards.filter(r=>r.type==='technique-unlock').map(r=>r.item);
 if(ids.length<2)return new Set();
 const {rows}=await c.query("SELECT definition_id,data,data->>'replaces' AS replaces FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=ANY($2::text[]) AND data ? 'replaces'",[revisionId,ids]);
 const pairs=rows.filter(r=>rows.some(o=>o!==r&&o.replaces===r.replaces));
 if(!pairs.length)return new Set();
 // Nie ma czego wybierać, gdy postać i tak nic nie dostanie: inna rasa albo ma już jedną z form.
 const {rows:[hero]}=await c.query("SELECT h.race_id,EXISTS(SELECT 1 FROM character_techniques t JOIN content_definitions d ON d.kind='technique' AND d.definition_id=t.technique_id JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE t.character_id=h.id AND d.data->>'replaces'=ANY($2::text[])) AS taken FROM characters h WHERE h.id=$1",[characterId,pairs.map(r=>r.replaces)]);
 return new Set(hero?.taken?[]:pairs.filter(r=>raceAllowed(r.data,hero?.race_id)).map(r=>r.definition_id));
}
// mail: nagroda przyznawana bez kliknięcia gracza, więc przy pełnym plecaku idzie pocztą zamiast odrzucać akcję.
export async function grant(c,p,reward,{mail=false}={}){
 const {type,amount}=reward;
 // Nagroda innej rasy przepada bez błędu: etap zalicza się jak zwykle.
 if(reward.race!==undefined&&!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND race_id=$2',[p.character_id,reward.race])).rowCount)return;
 // EXP liczy opublikowana krzywa, nie rewizja przypięta do questa: postacie są już na niej (migracja 219).
 const expRules=async()=>{
  const {rows:[def]}=await c.query("SELECT r.id,d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='experience' WHERE r.status='published'");
  return {revisionId:def?.id,rules:validateExperienceRules(def?.data)};
 };
 // Doświadczenie jako procent tego, co kosztuje cały bieżący poziom (np. 50% przy 1 000 000 do awansu = 500 000, 1000% = 10 000 000).
 if(type==='level-exp-pct'){
  if(!Number.isFinite(amount)||amount<0||amount>1000000)throw Error('quest_reward_unsupported');
  const {rows:[hero]}=await c.query('SELECT level FROM characters WHERE id=$1',[p.character_id]);
  const {revisionId,rules}=await expRules();
  const gain=requiredExperience(rules,hero.level)*BigInt(Math.round(amount*10000))/1000000n;
  if(gain>0n)await grantExperience(c,p.character_id,revisionId,gain);
  return;
 }
 if(type==='missing-exp-pct'){
  if(!Number.isFinite(amount)||amount<0||amount>100)throw Error('quest_reward_unsupported');
  const {rows:[hero]}=await c.query('SELECT level,experience FROM characters WHERE id=$1',[p.character_id]);
  const {revisionId,rules}=await expRules();
  const missing=requiredExperience(rules,hero.level)-BigInt(hero.experience);
  if(missing>0n)await grantExperience(c,p.character_id,revisionId,missing*BigInt(Math.round(amount*10000))/1000000n);
  return;
 }
 const bonusKey={'stat-defense':'questDefenseBonus','max-hp':'questMaxHp','max-ki':'questMaxKi','attack-speed-pct':'questAttackSpeedPct','technique-damage-pct':'questTechniqueDamagePct'}[type];
 if(bonusKey){
  if(!Number.isSafeInteger(amount)||(type!=='max-hp'&&amount<0))throw Error('quest_reward_unsupported');
  await c.query('INSERT INTO character_quest_bonuses(character_id,bonus_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,bonus_id) DO UPDATE SET value=character_quest_bonuses.value+excluded.value',[p.character_id,bonusKey,amount]);return;
 }
 if(!Number.isSafeInteger(amount)||amount<0)throw Error('quest_reward_unsupported');
 if(type==='none')return;
 if(type==='divine-ki'){
  // Postać bez Boskiej KI nie ma wiersza statystyki, więc nie UPDATE jak przy „stat-*”.
  await c.query("INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,'divineKi',$2) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=character_stats.value+excluded.value",[p.character_id,amount]);return;
 }
 if(type==='random-orb'){
  // „Losowa kula”: jedna z pięciu po 20%.
  const ids=Object.keys(orbAttributes);
  const give={characterId:p.character_id,revisionId:p.revision_id,definitionId:ids[randomInt(ids.length)],qualityId:'common',quantity:amount,bound:true};
  await (mail?grantOrMail(c,{...give,senderLabel:'Zadania'}):grantItem(c,{...give,capacity:defaultBagCapacity}));
  return;
 }
 if(type==='technique-unlock'){
  await unlockQuestTechnique(c,{characterId:p.character_id,revisionId:p.revision_id,techniqueId:reward.item,amount});return;
 }
 if(type==='item'){
  const {rows:[def]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[p.revision_id,reward.item]);
  const qualityId=defaultItemQuality(def?.data);
  if(!qualityId||amount<1)throw Error('quest_reward_unsupported');
  const enhancement=reward.enhancement??0;
  if(!Number.isSafeInteger(enhancement)||enhancement<0||enhancement>10||(enhancement&&def.data.stackable))throw Error('quest_reward_unsupported');
  const give={characterId:p.character_id,revisionId:p.revision_id,definitionId:reward.item,qualityId,quantity:amount,bound:true};
  if(mail){await grantOrMail(c,{...give,enhancement,senderLabel:'Zadania'});return;}
  const items=await grantItem(c,{...give,capacity:defaultBagCapacity});
  for(const item of items)if(enhancement)await c.query('UPDATE inventory_items SET upgrade_level=$3 WHERE id=$1 AND character_id=$2',[item.id,p.character_id,await allowedUpgrade(c,give.definitionId,enhancement)]);
  return;
 }
 if(type==='exp'){await grantExperience(c,p.character_id,(await expRules()).revisionId,BigInt(amount));return;}
 if(['gold','dragon-coins','premium'].includes(type)){
  if(amount)await changeWallet(c,{characterId:p.character_id,currencyId:{gold:'gold','dragon-coins':'dragon_coin',premium:'zeni'}[type],delta:type==='dragon-coins'?await dragonReward(c,p.character_id,amount):BigInt(amount),operationId:randomUUID(),reason:'quest_reward'});return;
 }
 if(type==='stat-all'||attrs.some(stat=>type==='stat-'+stat)){
  for(const stat of type==='stat-all'?attrs:[type.slice(5)]){
   const r=await c.query('UPDATE character_stats SET value=value+$3 WHERE character_id=$1 AND stat_id=$2',[p.character_id,stat,amount]);
   if(r.rowCount!==1)throw Error('quest_stat_missing');
  }return;
 }
 throw Error('quest_reward_unsupported');
}
const stepRewards=s=>s.rewards??[{type:s.rewardType??'none',item:s.rewardItem,amount:s.rewardAmount??0}];
// [b] „Wyniesienie techniki” wymaga wyboru gracza, więc przyznaje je tylko claim(), nigdy grant().
const ascension='technique-ascension';
async function advanceStep(c,p,total){
 const next=p.step_index+1;
 if(countsDailyQuest(p.quest_id,p.step_index,next===total))await recordDailyActivity(c,{characterId:p.character_id,kind:'quests'});
 return (await c.query('UPDATE character_quest_progress SET step_index=$3,completed=$4,updated_at=now() WHERE character_id=$1 AND quest_id=$2 RETURNING *',[p.character_id,p.quest_id,next,next===total])).rows[0];
}
// Etap „zdobądź”: odebranie przedmiotu z łupu samo zalicza etap. Wywoływane w transakcji odbioru, pod blokadą postaci.
export async function advanceLootQuests(c,characterId,itemIds){
 if(!itemIds.length)return;
 const {rows}=await c.query("SELECT p.*,d.data->'steps'->p.step_index AS step,jsonb_array_length(d.data->'steps') AS total_steps FROM character_quest_progress p JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id WHERE p.character_id=$1 AND NOT p.completed FOR UPDATE OF p",[characterId]);
 for(const p of rows){
  const s=p.step;
  if(s?.requirement!=='loot'||!itemIds.includes(s.target))continue;
  // Etap z wyborem (formy albo techniki) gracz odbiera sam, przyciskiem.
  if(stepRewards(s).some(r=>r.type===ascension))continue;
  if((await choiceRewards(c,p.revision_id,stepRewards(s),characterId)).size)continue;
  await c.query('INSERT INTO character_quest_step_claims(character_id,quest_id,step_index) VALUES($1,$2,$3)',[characterId,p.quest_id,p.step_index]);
  for(const reward of stepRewards(s))await grant(c,p,reward,{mail:true});
  await advanceStep(c,p,p.total_steps);
 }
}
// Dopisane etapy (kontynuacja fabuły) otwierają ukończony quest od pierwszego nowego etapu.
// Warunek wspólny dla sprawdzenia przy odczycie i dla samego otwarcia.
const extendedQuest=`p.character_id=$1 AND p.completed AND r.status='published'
   AND pub.revision_id=r.id AND pub.kind='quest' AND pub.definition_id=p.quest_id
   AND old.revision_id=p.revision_id AND old.kind='quest' AND old.definition_id=p.quest_id
   AND p.step_index=jsonb_array_length(old.data->'steps') AND jsonb_array_length(pub.data->'steps')>p.step_index`;
export async function reopenExtendedQuests(c,characterId){
 await c.query(`UPDATE character_quest_progress p SET revision_id=pub.revision_id,completed=false,updated_at=now()
  FROM content_revisions r,content_definitions pub,content_definitions old
  WHERE ${extendedQuest}`,[characterId]);
}
// [M21] UPDATE tylko wtedy, gdy publikacja (albo ukończenie starej wersji po niej) faktycznie coś otwiera.
const reopening={
 needed:async(c,characterId)=>(await c.query(`SELECT 1 FROM character_quest_progress p,content_revisions r,content_definitions pub,content_definitions old
  WHERE ${extendedQuest} LIMIT 1`,[characterId])).rows.length>0,
 write:reopenExtendedQuests
};
export class QuestService{
 constructor(pool,{loadMap=async()=>null,dragonBalls=null}={}){this.pool=pool;this.loadMap=loadMap;this.dragonBalls=dragonBalls;}
 async techniques(accountId,characterId){
  return read(this.pool,accountId,characterId,async c=>{
   const {rows:[r]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!r)throw Error('content_revision_missing');
   return loadOwnedTechniques(c,characterId,r.id);
  });
 }
 async ascension(accountId,characterId){
  return locked(this.pool,accountId,characterId,async c=>ascensionOptions(c,characterId));
 }
 async upgradeCandidates(accountId,characterId,questId,expectedStep){
  return locked(this.pool,accountId,characterId,async c=>{
   const p=await progress(c,characterId,questId);
   if(!p)throw Error('quest_not_started');
   if(p.completed||p.step_index!==expectedStep)throw Error('quest_step_conflict');
   const s=(await definition(c,p.revision_id,questId)).steps[expectedStep];
   if(s?.requirement!=='upgrade')throw Error('quest_step_unsupported');
   await checkLocation(c,characterId,s.mapId);
   return listQuestUpgradeItems(c,{characterId,revisionId:p.revision_id,step:s});
  });
 }
 async pickups(accountId,characterId){
  // Smocze Kule bez miejsca układa pierwszy odczyt: to zapis, więc wtedy pod blokadą.
  const balls=this.dragonBalls,placing=balls&&{needed:c=>balls.needsPlacing(c),write:c=>balls.ensure(c)};
  return read(this.pool,accountId,characterId,async c=>{
   const {rows:[r]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!r)throw Error('content_revision_missing');
   const list=await listMapPickups(c,{characterId,revisionId:r.id});
   return balls?[...list,...await balls.lying(c,{characterId,revisionId:r.id})]:list;
  },placing);
 }
 async pickup(accountId,characterId,pickupId){
  return locked(this.pool,accountId,characterId,async c=>{
   await checkIdle(c,characterId);
   const {rows:[r]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!r)throw Error('content_revision_missing');
   if(this.dragonBalls&&typeof pickupId==='string'&&pickupId.startsWith(ballIdPrefix))return this.dragonBalls.collect(c,{characterId,pickupId});
   return collectMapPickup(c,{characterId,revisionId:r.id,pickupId});
  });
 }
 async catalog(accountId,characterId){
  return read(this.pool,accountId,characterId,async (c,hero)=>{
   const {rows:[loc]}=await c.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[characterId]);
   // Quest rozpoczęty na starszej wersji zachowuje jej wymagania i nagrody, ale znacznik stoi tam, gdzie
   // ten sam etap ustawia aktualnie opublikowana wersja (kreator pokazuje właśnie ten punkt).
   // [M20] Dwie gałęzie po kluczu (revision_id,kind,definition_id): nierozpoczęte questy z opublikowanej
   // rewizji i przypięte z postępu. Do Node idą tylko questy tej mapy, z bieżącym etapem.
   const {rows}=await c.query(`WITH quests AS (
     SELECT d.definition_id AS id,d.revision_id,d.data,NULL::text AS quest_id,NULL::integer AS step_index,NULL::boolean AS completed
     FROM content_definitions d WHERE d.revision_id=(SELECT id FROM content_revisions WHERE status='published') AND d.kind='quest'
      AND NOT EXISTS(SELECT 1 FROM character_quest_progress p WHERE p.character_id=$1 AND p.quest_id=d.definition_id)
     UNION ALL
     SELECT d.definition_id,d.revision_id,d.data,p.quest_id,p.step_index,p.completed
     FROM character_quest_progress p JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id
     WHERE p.character_id=$1)
    SELECT d.id,d.revision_id,d.data-'steps' AS data,d.data->'steps'->COALESCE(d.step_index,0) AS step,
    CASE WHEN d.id='island-krillin' THEN d.data->'steps'->0 END AS first_step,
    CASE WHEN d.data->'steps'->COALESCE(d.step_index,0)->>'requirement'='quest'
     THEN (SELECT q.data->>'name' FROM quests q WHERE q.id=d.data->'steps'->COALESCE(d.step_index,0)->>'requiredQuestId') END AS required_quest_name,
    d.step_index,d.completed,d.quest_id,k.counter,pre.completed AS prerequisite_completed,pre.step_index AS prerequisite_step,
    pd.data->'steps'->d.step_index->'point' AS published_point,pd.data->'steps'->d.step_index AS published_step,COALESCE(pd.data->'steps'->d.step_index->>'mapId',pd.data->>'mapId') AS published_map
    FROM quests d
    LEFT JOIN content_definitions pd ON pd.kind='quest' AND pd.definition_id=d.id AND pd.revision_id<>d.revision_id AND pd.revision_id=(SELECT id FROM content_revisions WHERE status='published')
    LEFT JOIN character_quest_step_counters k ON k.character_id=$1 AND k.quest_id=d.quest_id AND k.step_index=d.step_index
    LEFT JOIN character_quest_progress pre ON pre.character_id=$1 AND pre.quest_id=d.data->'legacyPrerequisite'->>'kind'
    WHERE d.completed IS NOT TRUE AND COALESCE(d.data->'steps'->COALESCE(d.step_index,0)->>'mapId',d.data->>'mapId') IS NOT DISTINCT FROM $2
    ORDER BY d.id`,[characterId,loc?.map_id??null]);
   // Kształt definicji dla projekcji: etap pod swoim numerem (Krillin pokazuje też przeciwnika z pierwszego).
   for(const row of rows){
    const steps=[];
    if(row.first_step)steps[0]=row.first_step;
    steps[row.step_index??0]=row.step;
    row.data.steps=steps;
   }
   const inventory=(await c.query('SELECT definition_id,upgrade_level,SUM(quantity)::text AS quantity FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL GROUP BY definition_id,upgrade_level',[characterId])).rows;
   const progress=(await c.query('SELECT quest_id,completed FROM character_quest_progress WHERE character_id=$1',[characterId])).rows;
   const counters=(await c.query('SELECT quest_id,step_index,counter FROM character_quest_step_counters WHERE character_id=$1',[characterId])).rows;
   const spiritPoints=await loadSpiritTotal(c,characterId);
   // A scripted upgrade is ready only when a compatible bag instance exists.
   // Use the same pinned revision and candidate policy as the mutation endpoint.
   const upgradeReady=new Map();
   for(const row of rows){
    const step=row.data?.steps?.[row.step_index??0];
    if(row.quest_id&&!row.completed&&step?.requirement==='upgrade'&&step.mapId===loc?.map_id){
     const candidates=await listQuestUpgradeItems(c,{characterId,revisionId:row.revision_id,step});
     upgradeReady.set(row.id,candidates.length>0);
    }
   }
   const catalog=projectQuestCatalog(rows,loc?.map_id,{level:hero.level,race:hero.race_id,inventory,progress,counters,spiritPoints,upgradeReady});
   // Nazwy przedmiotów w nagrodach i kosztach (w main panel NPC pokazuje „Nagroda: Upominek Startowy”).
   const ids=[...new Set(catalog.flatMap(q=>[...q.rewards.filter(r=>r.type==='item'&&r.item).map(r=>r.item),...q.additionalItems.map(i=>i.itemId),...q.itemRequirements.map(i=>i.itemId)]))];
   const unlocks=catalog.flatMap(q=>q.rewards.filter(r=>r.type==='technique-unlock'));
   if(unlocks.length){
    const {rows:named}=await c.query("SELECT d.definition_id,d.data->>'name' AS name,d.data->>'formId' AS form,d.data->>'replaces' AS replaces FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='technique' AND d.definition_id=ANY($1::text[])",[unlocks.map(r=>r.item)]);
    for(const r of unlocks){const technique=named.find(n=>n.definition_id===r.item);r.itemName=technique?.name;r.itemFormId=technique?.form??undefined;}
    // „replaces” dostaje tylko nagroda, którą ta postać może wybrać.
    for(const q of catalog){
     const options=await choiceRewards(c,rows.find(row=>row.id===q.id)?.revision_id,q.rewards,characterId);
     for(const r of q.rewards)if(options.has(r.item))r.replaces=named.find(n=>n.definition_id===r.item)?.replaces;
    }
   }
   if(ids.length){
    const names=new Map((await c.query("SELECT d.definition_id,d.data->>'name' AS name,d.data->>'image' AS image FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=ANY($1::text[])",[ids])).rows.map(r=>[r.definition_id,r]));
    for(const q of catalog){for(const r of q.rewards)if(r.type==='item'&&names.has(r.item)){r.itemName=names.get(r.item).name;r.itemImage=names.get(r.item).image;}for(const i of q.additionalItems)if(names.has(i.itemId))i.name=names.get(i.itemId).name;for(const i of q.itemRequirements){i.name=names.get(i.itemId)?.name??ownValue(deferredItemNames,i.itemId);i.image=names.get(i.itemId)?.image;}}
   }
   // Cel podróży po zatwierdzeniu etapu, z nazwą mapy dla kafelka „Podróż: …”.
   const names=await loadMapNames(c,this.loadMap,catalog.filter(q=>q.travel).map(q=>q.travel.mapId));
   for(const q of catalog)if(q.travel)q.travel.name=names.get(q.travel.mapId)??null;
   return catalog;
  },reopening);
 }
 async list(accountId,characterId){
  return read(this.pool,accountId,characterId,async c=>{const rows=(await c.query(`SELECT p.quest_id,p.revision_id,p.step_index,p.completed,d.data->>'name' AS name,jsonb_array_length(d.data->'steps') AS total_steps,CASE WHEN NOT p.completed THEN d.data->'steps'->p.step_index->>'mapId' END AS map_id,CASE WHEN NOT p.completed THEN jsonb_build_object('requirement',d.data->'steps'->p.step_index->>'requirement','target',d.data->'steps'->p.step_index->>'target','count',d.data->'steps'->p.step_index->'count','point',d.data->'steps'->p.step_index->'point'->>'label') END AS step,COALESCE(k.counter,0)::text AS counter FROM character_quest_progress p LEFT JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id LEFT JOIN character_quest_step_counters k ON k.character_id=p.character_id AND k.quest_id=p.quest_id AND k.step_index=p.step_index WHERE p.character_id=$1 ORDER BY p.started_at,p.quest_id`,[characterId])).rows;const names=await loadMapNames(c,this.loadMap,rows.filter(r=>r.map_id).map(r=>r.map_id));for(const r of rows)r.map_name=r.map_id?names.get(r.map_id)??null:null;return rows;},reopening);
 }
 async start(accountId,characterId,questId){
  return locked(this.pool,accountId,characterId,async c=>{
   await lockWorldGameplay(c);
   const existing=await progress(c,characterId,questId);if(existing)return existing;
   const {rows:[r]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!r)throw Error('quest_missing');
   const q=await definition(c,r.id,questId);
   await checkIdle(c,characterId);await checkLocation(c,characterId,q.steps?.[0]?.mapId??q.mapId);await prerequisite(c,characterId,q);
   return (await c.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3) RETURNING *',[characterId,questId,r.id])).rows[0];
  });
 }
 async climbStart(accountId,characterId,questId,expectedStep){
  return locked(this.pool,accountId,characterId,async c=>{
   const p=await progress(c,characterId,questId);
   if(!p)throw Error('quest_not_started');
   if(p.completed||p.step_index!==expectedStep)throw Error('quest_step_conflict');
   const s=(await definition(c,p.revision_id,questId)).steps[expectedStep];
   const game=minigame(s);
   await checkIdle(c,characterId);await checkLocation(c,characterId,s.mapId);
   if(await counter(c,p)>0n)throw Error('quest_step_conflict');
   const sessionId=randomUUID(),state=game.initial();
   await c.query('INSERT INTO character_tower_sessions(character_id,quest_id,step_index,session_id,state) VALUES($1,$2,$3,$4,$5) ON CONFLICT(character_id,quest_id,step_index) DO UPDATE SET session_id=excluded.session_id,state=excluded.state,started_at=clock_timestamp()',[characterId,questId,expectedStep,sessionId,JSON.stringify(state)]);
   return {sessionId,state};
  });
 }
 async climbTick(accountId,characterId,questId,expectedStep,sessionId,expectedTick,inputs){
  if(!Number.isSafeInteger(expectedTick)||expectedTick<0||!Array.isArray(inputs)||inputs.length<1||inputs.length>100||inputs.some(x=>!Number.isInteger(x)||x<0||x>15))throw Error('invalid_climb_input');
  return locked(this.pool,accountId,characterId,async c=>{
   const p=await progress(c,characterId,questId);
   if(!p)throw Error('quest_not_started');
   if(p.completed||p.step_index!==expectedStep)throw Error('quest_step_conflict');
   const s=(await definition(c,p.revision_id,questId)).steps[expectedStep];
   const game=minigame(s);
   await checkIdle(c,characterId);await checkLocation(c,characterId,s.mapId);
   const {rows:[row]}=await c.query('SELECT *,EXTRACT(EPOCH FROM (clock_timestamp()-started_at))*1000 AS elapsed FROM character_tower_sessions WHERE character_id=$1 AND quest_id=$2 AND step_index=$3 FOR UPDATE',[characterId,questId,expectedStep]);
   if(!row||row.session_id!==sessionId)throw Error('climb_session_conflict');
   let state=row.state;
   if(state.cleared)return {sessionId,state};
   if(state.tick!==expectedTick||state.tick+inputs.length>Math.floor(Number(row.elapsed)/TOWER_TICK_MS))throw Error('climb_tick_conflict');
   for(const input of inputs){state=game.advance(state,input);if(state.cleared)break;}
   await c.query('UPDATE character_tower_sessions SET state=$2 WHERE session_id=$1',[sessionId,JSON.stringify(state)]);
   if(state.cleared){
    await c.query('INSERT INTO character_quest_step_counters(character_id,quest_id,step_index,counter) VALUES($1,$2,$3,1)',[characterId,questId,expectedStep]);
    if(s.climb?.rewardOnClear===true){
     const options=await choiceRewards(c,p.revision_id,s.rewards??[],characterId);
     // Formę do wyboru daje dopiero „Odbierz etap”.
     for(const reward of s.rewards??[])if(!options.has(reward.item)&&reward.type!==ascension)await grant(c,p,reward,{mail:true});
    }
   }
   return {sessionId,state};
  });
 }
 async fight(accountId,characterId,questId,expectedStep){
  return locked(this.pool,accountId,characterId,async c=>{
   const p=await progress(c,characterId,questId);
   if(!p)throw Error('quest_not_started');
   if(p.completed||p.step_index!==expectedStep)throw Error('quest_step_conflict');
   const q=await definition(c,p.revision_id,questId),s=q.steps[p.step_index];
   if(s?.requirement!=='story'||s.scriptedDefeat||!Number.isSafeInteger(s.count)||s.count<1)throw Error('quest_step_unsupported');
   await checkIdle(c,characterId);await checkLocation(c,characterId,s.mapId);
   if(await counter(c,p)>=BigInt(s.count))throw Error('quest_step_conflict');
   const live={...s,enemy:liveStoryEnemy(s,await publishedStep(c,questId,p.step_index))};
   const participants=await loadStoryParticipants(c,{characterId,revisionId:p.revision_id,step:live});
   const result=await resolveRecordedDuel(c,{characterId,revisionId:p.revision_id,mode:'story',...participants});
   if(result.outcome==='win')await c.query('INSERT INTO character_quest_step_counters(character_id,quest_id,step_index,counter) VALUES($1,$2,$3,1) ON CONFLICT(character_id,quest_id,step_index) DO UPDATE SET counter=LEAST(character_quest_step_counters.counter+1,$4::bigint)',[characterId,questId,expectedStep,s.count]);
   return {...result,opponent:{name:live.enemy.name,race:live.enemy.race,level:live.enemy.level}};
  });
 }
 async claim(accountId,characterId,questId,expectedStep,itemId=null,choice=null){
  return locked(this.pool,accountId,characterId,async(c,hero)=>{
   const p=await progress(c,characterId,questId);if(!p)throw Error('quest_not_started');
   if(p.completed||p.step_index!==expectedStep)throw Error('quest_step_conflict');
   const q=await definition(c,p.revision_id,questId),s=q.steps[p.step_index];if(!s)throw Error('quest_missing');
   // Special side effects cannot be silently discarded.
   if((s.legacyPickup&&!isMigratedNorthPickup(questId,expectedStep,s))||(s.climb&&s.requirement!=='climb')||(s.scriptedDefeat&&(s.scriptedDefeat!==true||s.requirement!=='none')))throw Error('quest_step_unsupported');
   await checkIdle(c,characterId);await checkLocation(c,characterId,s.mapId);if(s.requirement==='upgrade')await applyQuestUpgrade(c,{characterId,revisionId:p.revision_id,step:s,itemId});else{if(itemId!==null)throw Error('quest_upgrade_item_unavailable');await checkRequirement(c,p,s,hero);}
   for(const item of s.additionalItems??[])await consumeQuestItem(c,characterId,item.itemId,item.quantity);
   const rewards=stepRewards(s),options=await choiceRewards(c,p.revision_id,rewards,characterId);
   if(options.size&&!options.has(choice))throw Error('quest_choice_required');
   // shortcut: jeden `choice` na etap, więc wyniesienia nie łączy się w etapie z wyborem form.
   const ascends=rewards.some(r=>r.type===ascension&&(r.race===undefined||r.race===hero.race_id));
   if(!options.size&&!ascends&&choice!==null)throw Error('quest_choice_unavailable');
   await c.query('INSERT INTO character_quest_step_claims(character_id,quest_id,step_index) VALUES($1,$2,$3)',[characterId,questId,expectedStep]);
   const atClear=s.requirement==='climb'&&s.climb?.rewardOnClear===true;
   if(ascends)await ascendTechnique(c,characterId,choice);
   for(const r of rewards)if(r.type!==ascension&&(options.has(r.item)?r.item===choice:!atClear))await grant(c,p,r);
   if(s.scriptedDefeat)await recordBattle(c,{characterId,revisionId:p.revision_id,mode:'story',outcome:'loss',rounds:0,result:{scriptedDefeat:true,questId,stepIndex:expectedStep,outcome:'loss'}});
   if(s.teleport){
    await lockWorldGameplay(c);
    const t=s.teleport,map=await this.loadMap(c,t.mapId);
    if(!map||map.id!==t.mapId||t.mode!=='spawn'||map.geometry?.complete!==true)throw Error('quest_step_unsupported');
    // Prefer the canonical spawn; legacy zero coordinates are placeholders, not arrivals.
    const spawn=map.spawn;
    if(!spawn||!Number.isFinite(spawn.x)||!Number.isFinite(spawn.y))throw Error('quest_step_unsupported');
    let point;try{point=validateWorldStep(map.geometry,spawn,spawn,1);}catch{throw Error('quest_step_unsupported');}
    const moved=await c.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=$1',[characterId,map.id,point.x,point.y]);
    if(moved.rowCount!==1)throw Error('quest_wrong_map');
   }
   return advanceStep(c,p,q.steps.length);
  });
 }
}
// Tylko z zakończenia treningu; licznik rośnie o godziny na etapie, który właśnie trwa.
export async function recordQuestTraining(c,{characterId,hours}){
 const {rows}=await c.query("SELECT p.quest_id,p.step_index,d.data->'steps'->p.step_index AS step FROM character_quest_progress p JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id WHERE p.character_id=$1 AND NOT p.completed",[characterId]);
 for(const p of rows){
  const s=p.step;
  if(s?.requirement!=='training')continue;
  await c.query('INSERT INTO character_quest_step_counters(character_id,quest_id,step_index,counter) VALUES($1,$2,$3,LEAST($4::bigint,$5::bigint)) ON CONFLICT(character_id,quest_id,step_index) DO UPDATE SET counter=LEAST(character_quest_step_counters.counter+$4::bigint,$5::bigint)',[characterId,p.quest_id,p.step_index,hours,s.count]);
 }
}
// Trusted battle settlement only, called inside existing character transaction.
// No client endpoint accepts counters or kill reports.
export async function recordQuestKill(c,{characterId,mapId,enemyName,bossId=null,variant,enemyId,battleRevisionId,amount=1}){
 const {rows}=await c.query("SELECT p.*,d.data->'steps'->p.step_index AS step FROM character_quest_progress p JOIN content_definitions d ON d.revision_id=p.revision_id AND d.kind='quest' AND d.definition_id=p.quest_id WHERE p.character_id=$1 AND NOT p.completed",[characterId]);
 let baseName,baseLoaded=false,changed=0;
 for(const p of rows){
  const s=p.step;
  if(!s||s.mapId!==mapId||(s.killVariants?.length&&!s.killVariants.includes(variant-1)))continue;
  if(s.requirement==='kill'&&!bossId&&s.killVariants?.length!==0&&variant>1&&!baseLoaded){
   baseLoaded=true;
   const base=baseMobId(enemyId,mapId,variant);
   if(base&&battleRevisionId){
    const {rows:[family]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='enemy' AND definition_id=$2",[battleRevisionId,base]);
    if(family?.data?.mode==='mob'&&family.data.mapId===mapId&&family.data.variant===1)baseName=family.data.name;
   }
  }
  if(!(!bossId&&matchesQuestKill(s,{mapId,name:enemyName,variant,baseName})||s.requirement==='boss'&&bossId&&s.target===bossId))continue;
  changed+=(await c.query('INSERT INTO character_quest_step_counters(character_id,quest_id,step_index,counter) VALUES($1,$2,$3,LEAST($5::bigint,$4::bigint)) ON CONFLICT(character_id,quest_id,step_index) DO UPDATE SET counter=LEAST(character_quest_step_counters.counter+$5::bigint,$4::bigint) WHERE character_quest_step_counters.counter IS DISTINCT FROM LEAST(character_quest_step_counters.counter+$5::bigint,$4::bigint)',[characterId,p.quest_id,p.step_index,s.count,amount])).rowCount;
 }
 return changed;
}
