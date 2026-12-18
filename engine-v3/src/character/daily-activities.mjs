import {legacyDailyRules,validateDailyRules,pinDailyDay,dailyTimeZone} from '../content/daily-rules.mjs';
import {loadUsableRules} from '../content/usable-rules.mjs';
import {buySenzuBag} from '../inventory/usable-items.mjs';
import {randomUUID} from 'node:crypto';
import {addMedalProgress} from './medals.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
export {dailyTimeZone};
export const dailyGoals=Object.freeze(legacyDailyRules().tasks);
export function dailyTasks(row={},rules=legacyDailyRules()){
 const mask=Number(row.claimed_mask??0);
 return rules.tasks.map(t=>{
  const conditions=Object.entries(t.goals).map(([key,goal])=>({key,goal,value:Number(BigInt(row[key]??0)>BigInt(goal)?BigInt(goal):BigInt(row[key]??0))}));
  return {id:t.id,title:t.title,conditions,reward:t.reward,claimed:!!(mask&(1<<t.id)),ready:conditions.every(c=>c.value>=c.goal)};
 });
}
export async function recordDailyActivity(c,{characterId,kind,at=null,amount=1}){
 if(!['kills','bosses','quests'].includes(kind))throw Error('invalid_daily_event');
 if(kind!=='quests')await addMedalProgress(c,characterId,kind,amount);
 const {rows:[clock]}=await c.query("SELECT (COALESCE($1::timestamptz,clock_timestamp()) AT TIME ZONE $2)::date::text AS day",[at,dailyTimeZone]);
 const pin=await pinDailyDay(c,clock.day);
 // Existing imported rows retain the original legacy rule set.
 await c.query(`INSERT INTO character_daily_activities(character_id,activity_day,${kind},reward_revision_id,rules)
 VALUES($1,$2,$5,$3,$4::jsonb)
 ON CONFLICT(character_id,activity_day) DO UPDATE SET ${kind}=character_daily_activities.${kind}+$5`,[characterId,clock.day,pin.revisionId,JSON.stringify(pin.rules),amount]);
}
// Original combined quest chains have intermediate completion milestones.
export function countsDailyQuest(id,step,completed){
 if(completed)return true;
 const milestones={'lagoon-white-belt':[1],'island-master-training':[1,3],'mountain-wanderer':[1]};
 return Object.hasOwn(milestones,id)&&milestones[id].includes(step);
}
export class DailyActivityService{
 constructor(pool){this.pool=pool;}
 async access(accountId,characterId,fn){
  const c=await this.pool.connect();
  try{await c.query('BEGIN');
   const owner=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
   if(!owner.rowCount)throw Error('character_missing');
   const {rows:[clock]}=await c.query("SELECT (clock_timestamp() AT TIME ZONE $1)::date::text AS day",[dailyTimeZone]);
   const pin=await pinDailyDay(c,clock.day);
   const result=await fn(c,clock.day,pin);await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async read(c,id,day,pin){
  const {rows:[row]}=await c.query('SELECT kills,bosses,quests,claimed_mask,rules,reward_revision_id FROM character_daily_activities WHERE character_id=$1 AND activity_day=$2',[id,day]);
  const {rows:[total]}=await c.query('SELECT points::text FROM character_daily_activity_totals WHERE character_id=$1',[id]);
  const {rows:[wallet]}=await c.query("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='dragon_coin'",[id]);
  const rules=await loadUsableRules(c),contents=rules.containers['senzu-bean-bag']??[];
  const dailyRules=row?validateDailyRules(row.rules):pin.rules;
  const rewardRevision=row?.reward_revision_id??pin.revisionId;
  const ids=[...new Set(dailyRules.tasks.flatMap(t=>t.reward.items.map(i=>i.itemId)))];
  const {rows:rewardDefs}=await c.query("SELECT definition_id,data->>'name' AS name FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=ANY($2::text[])",[rewardRevision,ids]);
  const names=new Map(rewardDefs.map(d=>[d.definition_id,d.name]));
  const tasks=dailyTasks(row,dailyRules).map(t=>({...t,reward:{...t.reward,items:t.reward.items.map(i=>({...i,name:names.get(i.itemId)??i.itemId}))}}));
  return {day,timeZone:dailyTimeZone,points:total?.points??'0',coins:wallet?.balance??'0',tasks,completePoints:dailyRules.completePoints,displayTarget:dailyRules.displayTarget,shop:{enabled:rules.shop.enabled&&contents.length>0,price:rules.shop.price,contents}};
 }
 buy(accountId,id,operationId,expectedPrice=null){return this.access(accountId,id,async(c,day,pin)=>{const receipt=await buySenzuBag(c,{characterId:id,operationId,expectedPrice});return {...await this.read(c,id,day,pin),receipt};});}
 status(accountId,id){return this.access(accountId,id,(c,day,pin)=>this.read(c,id,day,pin));}
 claim(accountId,id,expectedDay,taskId){
  if(!Number.isInteger(taskId)||taskId<0||taskId>=dailyGoals.length||typeof expectedDay!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(expectedDay))throw Error('invalid_request');
  return this.access(accountId,id,async(c,day,pin)=>{
   if(day!==expectedDay)throw Error('daily_day_conflict');
   const {rows:[row]}=await c.query('SELECT kills,bosses,quests,claimed_mask,rules,reward_revision_id FROM character_daily_activities WHERE character_id=$1 AND activity_day=$2 FOR UPDATE',[id,day]);
   const rules=row?validateDailyRules(row.rules):pin.rules;
   const task=dailyTasks(row,rules)[taskId];if(task.claimed)return this.read(c,id,day,pin);
   if(!task.ready)throw Error('daily_not_ready');
   const revisionId=row.reward_revision_id;
   for(const reward of task.reward.items){
    const {rows:[item]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,reward.itemId]);
    const qualityId=defaultItemQuality(item?.data);if(!qualityId)throw Error('daily_reward_unavailable');
    await grantItem(c,{characterId:id,revisionId,definitionId:reward.itemId,qualityId,quantity:reward.quantity,capacity:defaultBagCapacity});
   }
   if(task.reward.coins>0)await changeWallet(c,{characterId:id,currencyId:'dragon_coin',delta:BigInt(task.reward.coins),operationId:randomUUID(),reason:'daily_activity:'+day+':'+taskId});
   const mask=row.claimed_mask|(1<<taskId);
   await c.query('UPDATE character_daily_activities SET claimed_mask=$3 WHERE character_id=$1 AND activity_day=$2',[id,day,mask]);
   if(mask===7&&rules.completePoints>0)await c.query('INSERT INTO character_daily_activity_totals(character_id,points) VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET points=character_daily_activity_totals.points+EXCLUDED.points',[id,rules.completePoints]);
   return this.read(c,id,day,pin);
  });
 }
}
