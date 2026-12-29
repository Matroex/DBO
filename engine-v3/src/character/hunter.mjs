// Łowca głów: daily questy. Losowanie, przyjęcie, postęp i nagrody liczy serwer; dzień zmienia się o 00:00.
import {ShopService,npcHandler,published} from './shop.mjs';
import {hunterTimeZone} from './hunter-progress.mjs';
import {emptyHunterRules,validateHunterRules} from '../content/hunter-rules.mjs';
import {grantReward,consumeQuestItem} from '../content/quest-service.mjs';
import {baseMobId} from '../content/quest-enemy-name.mjs';
import {recordDailyActivity} from './daily-activities.mjs';
import {publishedRevisionId,revisionItems} from '../content/content-cache.mjs';
import {loadMapsById} from '../battle/world-map-names.mjs';

const pick=(list,random)=>list.length?list[Math.floor(random()*list.length)]:null;
// Potwory/bossy, które naprawdę stoją na mapach odwiedzonych przez postać. Warianty (Silny/Super) to jeden cel.
export function hunterTargets(mode,maps,enemies){
 const out=new Map();
 for(const map of maps){
  const marker=mode==='boss'?map.boss:map.mobs;if(!marker)continue;
  for(const e of enemies){
   if(e.mode!==mode||e.mapId!==map.id||marker.encounterIds&&!marker.encounterIds.includes(e.id))continue;
   const base=mode==='mob'?baseMobId(e.id,e.mapId,e.variant):null,target=base??e.id;
   if(!out.has(target))out.set(target,{target,targetName:(base&&enemies.find(x=>x.id===base)?.name)||e.name,mapName:map.name??map.id});
  }
 }
 return [...out.values()];
}

export class HunterService extends ShopService{
 npcField='hunterId';
 tooFar='hunter_too_far';
 constructor(pool,{loadMap,random=Math.random}){super(pool,{loadMap});this.random=random;}
 async npc(c,hunterId){
  const {rows:[row]}=await c.query(published+"d.kind='combat_rules' AND d.definition_id='headhunters'");
  const rules=validateHunterRules(row?.data??emptyHunterRules());
  const hunter=rules.hunters.find(h=>h.id===hunterId);
  if(!hunter)throw Error('hunter_unavailable');
  return {rules,hunter};
 }
 async today(c){return (await c.query('SELECT (clock_timestamp() AT TIME ZONE $1)::date::text AS day',[hunterTimeZone])).rows[0].day;}
 async definitions(c,kind,ids=null){
  const {rows}=await c.query(published+'d.kind=$1 AND ($2::text[] IS NULL OR d.definition_id=ANY($2::text[]))',[kind,ids]);
  return new Map(rows.map(r=>[r.definition_id,r.data]));
 }
 async items(c){return revisionItems(c,await publishedRevisionId(c));}
 // [M24] Cele na czas jednego żądania: mapy i wrogów czytamy raz, dopiero gdy ktoś o nie zapyta.
 targetsFor(c,characterId){
  let world;const lists={};
  const read=async()=>{
   const {rows}=await c.query('SELECT map_id FROM character_visited_maps WHERE character_id=$1 ORDER BY map_id',[characterId]);
   const maps=await loadMapsById(c,this.loadMap,rows.map(r=>r.map_id));
   return {maps,enemies:[...await this.definitions(c,'enemy')].map(([id,data])=>({id,...data}))};
  };
  return async mode=>{const {maps,enemies}=await(world??=read());return lists[mode]??=hunterTargets(mode,maps,enemies);};
 }
 // Dzisiejsze wiersze postaci; brakujące (lub nieaktualne, nieprzyjęte) zadania są losowane na nowo.
 async rows(c,characterId,quests,day,targets){
  const {rows}=await c.query('SELECT quest_id,data,progress::text,accepted,claimed FROM character_hunter_quests WHERE character_id=$1 AND day=$2',[characterId,day]);
  const have=new Map(rows.map(r=>[r.quest_id,r])),items=await this.items(c);
  for(const q of quests){
   const row=have.get(q.id);
   if(row?.accepted)continue;
   const mode={kills:'mob',boss:'boss'}[q.type];
   if(row&&row.data.type===q.type){
    if(mode&&(await targets(mode)).some(t=>t.target===row.data.target))continue;
    if(q.type==='deliver'&&q.pool.some(p=>p.itemId===row.data.target))continue;
    if(!mode&&q.type!=='deliver')continue;
   }
   let roll={type:q.type};
   if(mode){const found=pick(await targets(mode),this.random);roll=found?{...roll,...found}:null;}
   else if(q.type==='deliver'){const found=pick(q.pool.filter(p=>items.has(p.itemId)),this.random);roll=found?{...roll,target:found.itemId}:null;}
   if(!roll){have.delete(q.id);continue;}
   await c.query('INSERT INTO character_hunter_quests(character_id,day,quest_id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(character_id,day,quest_id) DO UPDATE SET data=EXCLUDED.data',[characterId,day,q.id,JSON.stringify(roll)]);
   have.set(q.id,{quest_id:q.id,data:roll,progress:'0',accepted:false,claimed:false});
  }
  return {have,items};
 }
 // Przyjęte zadanie ma zamrożoną treść; nieprzyjęte bierze aktualną z kreatora.
 frozen(q,row,items){
  if(row.accepted)return row.data;
  const count=q.type==='deliver'?q.pool.find(p=>p.itemId===row.data.target).quantity:q.count;
  return {...row.data,count,button:q.button,story:q.story,rewards:q.rewards,...(q.type==='deliver'?{targetName:items.get(row.data.target)?.name??row.data.target}:{})};
 }
 async view(c,characterId,{rules,hunter},targets=this.targetsFor(c,characterId)){
  const day=await this.today(c),{have,items}=await this.rows(c,characterId,rules.quests,day,targets);
  const bag=new Map((await c.query('SELECT definition_id,sum(quantity)::text AS total FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL AND upgrade_level=0 GROUP BY definition_id',[characterId])).rows.map(r=>[r.definition_id,r.total]));
  const quests=rules.quests.map(q=>{
   const row=have.get(q.id);
   if(!row)return {id:q.id,type:q.type,button:q.button.replace('{x} ',''),story:q.story,available:false};
   const data=this.frozen(q,row,items),count=data.count;
   const progress=q.type==='deliver'&&!row.claimed?Math.min(count,Number(bag.get(data.target)??0)):Number(row.progress);
   return {id:q.id,type:data.type,button:q.button.replaceAll('{x}',String(count)),story:data.story,available:true,count,progress:row.claimed?count:progress,accepted:row.accepted,claimed:row.claimed,
    targetName:data.targetName??null,mapName:data.mapName??null,rewards:data.rewards.map(r=>({...r,name:r.item?items.get(r.item)?.name??r.item:null,image:r.item?items.get(r.item)?.image??null:null}))};
  });
  return {hunter,day,quests};
 }
 async act(c,characterId,shop,{questId,day},apply){
  if(day!==await this.today(c))throw Error('hunter_day_conflict');
  const q=shop.rules.quests.find(x=>x.id===questId);
  if(!q)throw Error('hunter_quest_unavailable');
  const targets=this.targetsFor(c,characterId),{have,items}=await this.rows(c,characterId,[q],day,targets),row=have.get(q.id);
  if(!row)throw Error('hunter_quest_unavailable');
  await apply(row,this.frozen(q,row,items),day);
  return this.view(c,characterId,shop,targets);
 }
 // Wykrzyknik przy portrecie: czy zostało dziś coś do zrobienia. Tylko odczyt, niczego nie losuje.
 async pending(accountId,characterId){
  const c=await this.pool.connect();
  try{
   if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId])).rowCount)throw Error('not_found');
   const {rows:[rule]}=await c.query(published+"d.kind='combat_rules' AND d.definition_id='headhunters'");
   const {hunters,quests}=validateHunterRules(rule?.data??emptyHunterRules());
   if(!hunters.length)return false;
   const day=await this.today(c);
   const {rows}=await c.query('SELECT quest_id,claimed FROM character_hunter_quests WHERE character_id=$1 AND day=$2',[characterId,day]);
   const claimed=new Map(rows.map(r=>[r.quest_id,r.claimed]));
   if(quests.some(q=>claimed.get(q.id)===false))return true;
   // Jeszcze nielosowane: liczą się tylko te, dla których jest dziś jakiś cel.
   const fresh=quests.filter(q=>!claimed.has(q.id));
   if(fresh.some(q=>q.type==='training'||q.type==='pvp'))return true;
   const items=fresh.some(q=>q.type==='deliver')?await this.items(c):null,targets=this.targetsFor(c,characterId);
   for(const q of fresh){
    if(q.type==='deliver'?q.pool.some(p=>items.has(p.itemId)):(await targets(q.type==='boss'?'boss':'mob')).length)return true;
   }
   return false;
  }finally{c.release();}
 }
 accept(accountId,characterId,hunterId,input){
  return this.locked(accountId,characterId,hunterId,(c,shop)=>this.act(c,characterId,shop,input,async(row,data,day)=>{
   if(!row.accepted)await c.query('UPDATE character_hunter_quests SET accepted=true,data=$4::jsonb WHERE character_id=$1 AND day=$2 AND quest_id=$3',[characterId,day,input.questId,JSON.stringify(data)]);
  }));
 }
 claim(accountId,characterId,hunterId,input){
  return this.locked(accountId,characterId,hunterId,(c,shop)=>this.act(c,characterId,shop,input,async(row,data,day)=>{
   if(row.claimed)return;
   if(!row.accepted)throw Error('hunter_not_ready');
   if(data.type==='deliver'){
    try{await consumeQuestItem(c,characterId,data.target,data.count,{upgrade:0});}
    catch(e){throw e.message==='quest_requirement_unmet'?Error('hunter_not_ready'):e;}
   }else if(Number(row.progress)<data.count)throw Error('hunter_not_ready');
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   for(const reward of data.rewards)await grantReward(c,{character_id:characterId,revision_id:revision.id},reward);
   await c.query('UPDATE character_hunter_quests SET claimed=true,progress=$4 WHERE character_id=$1 AND day=$2 AND quest_id=$3',[characterId,day,input.questId,data.count]);
   await recordDailyActivity(c,{characterId,kind:'quests'});
  }));
 }
}

export function parseHunter(action,input){
 return input&&typeof input==='object'&&Object.keys(input).length===2&&typeof input.questId==='string'&&/^[a-z0-9-]{1,64}$/.test(input.questId)&&typeof input.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input.day)?input:null;
}
export function hunterStatusHandler(auth,service){
 return async(req,path)=>{
  const m=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/hunter-status$/i.exec(path);if(!m)return null;
  if(req.method!=='GET')return {status:405,body:{error:'method_not_allowed'},headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return {status:401,body:{error:'unauthorized'}};
  try{return {status:200,body:{pending:await service.pending(account.id,m[1])}};}
  catch(e){if(e.message==='not_found')return {status:404,body:{error:'not_found'}};throw e;}
 };
}
export const hunterHandler=(auth,service)=>npcHandler(auth,service,{segment:'hunter',actions:['accept','claim'],parse:parseHunter});
