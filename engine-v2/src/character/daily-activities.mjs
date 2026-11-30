import {loadUsableRules} from '../content/usable-rules.mjs';
import {buySenzuBag} from '../inventory/usable-items.mjs';
import {randomUUID} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
export const dailyTimeZone='Europe/Warsaw';
export const dailyGoals=Object.freeze([
 {id:0,title:'Pokonaj 10 mobów',goals:{kills:10}},
 {id:1,title:'Wykonaj zadanie',goals:{quests:1}},
 {id:2,title:'Wyzwanie wojownika',goals:{bosses:3,kills:15}}
]);
export function dailyTasks(row={}){
 const mask=Number(row.claimed_mask??0);
 return dailyGoals.map(t=>{
  const conditions=Object.entries(t.goals).map(([key,goal])=>({key,goal,value:Number(BigInt(row[key]??0)>BigInt(goal)?BigInt(goal):BigInt(row[key]??0))}));
  return {id:t.id,title:t.title,conditions,claimed:!!(mask&(1<<t.id)),ready:conditions.every(c=>c.value>=c.goal)};
 });
}
export async function recordDailyActivity(c,{characterId,kind,at=null}){
 if(!['kills','bosses','quests'].includes(kind))throw Error('invalid_daily_event');
 // Identifiers are selected exclusively from the allowlist above.
 await c.query(`INSERT INTO character_daily_activities(character_id,activity_day,${kind})
 VALUES($1,(COALESCE($2::timestamptz,clock_timestamp()) AT TIME ZONE $3)::date,1)
 ON CONFLICT(character_id,activity_day) DO UPDATE SET ${kind}=character_daily_activities.${kind}+1`,[characterId,at,dailyTimeZone]);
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
   const result=await fn(c,clock.day);await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async read(c,id,day){
  const {rows:[row]}=await c.query('SELECT kills,bosses,quests,claimed_mask FROM character_daily_activities WHERE character_id=$1 AND activity_day=$2',[id,day]);
  const {rows:[total]}=await c.query('SELECT points::text FROM character_daily_activity_totals WHERE character_id=$1',[id]);
  const {rows:[wallet]}=await c.query("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='dragon_coin'",[id]);
  const rules=await loadUsableRules(c),contents=rules.containers['senzu-bean-bag']??[];
  return {day,timeZone:dailyTimeZone,points:total?.points??'0',coins:wallet?.balance??'0',tasks:dailyTasks(row),shop:{enabled:rules.shop.enabled&&contents.length>0,price:rules.shop.price,contents}};
 }
 buy(accountId,id,operationId,expectedPrice=null){return this.access(accountId,id,async(c,day)=>{const receipt=await buySenzuBag(c,{characterId:id,operationId,expectedPrice});return {...await this.read(c,id,day),receipt};});}
 status(accountId,id){return this.access(accountId,id,(c,day)=>this.read(c,id,day));}
 claim(accountId,id,expectedDay,taskId){
  if(!Number.isInteger(taskId)||taskId<0||taskId>=dailyGoals.length||typeof expectedDay!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(expectedDay))throw Error('invalid_request');
  return this.access(accountId,id,async(c,day)=>{
   if(day!==expectedDay)throw Error('daily_day_conflict');
   const {rows:[row]}=await c.query('SELECT kills,bosses,quests,claimed_mask FROM character_daily_activities WHERE character_id=$1 AND activity_day=$2 FOR UPDATE',[id,day]);
   const task=dailyTasks(row)[taskId];if(task.claimed)return this.read(c,id,day);
   if(!task.ready)throw Error('daily_not_ready');
   const {rows:[rev]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!rev)throw Error('daily_reward_unavailable');
   const {rows:[item]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id='smith-symbol'",[rev.id]);
   const qualityId=defaultItemQuality(item?.data);if(!qualityId)throw Error('daily_reward_unavailable');
   await grantItem(c,{characterId:id,revisionId:rev.id,definitionId:'smith-symbol',qualityId,quantity:1,capacity:defaultBagCapacity});
   await changeWallet(c,{characterId:id,currencyId:'dragon_coin',delta:1n,operationId:randomUUID(),reason:'daily_activity:'+day+':'+taskId});
   const mask=row.claimed_mask|(1<<taskId);
   await c.query('UPDATE character_daily_activities SET claimed_mask=$3 WHERE character_id=$1 AND activity_day=$2',[id,day,mask]);
   if(mask===7)await c.query('INSERT INTO character_daily_activity_totals(character_id,points) VALUES($1,1) ON CONFLICT(character_id) DO UPDATE SET points=character_daily_activity_totals.points+1',[id]);
   return this.read(c,id,day);
  });
 }
}
