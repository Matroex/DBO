import {defaultItemQuality} from './item-definition.mjs';
import {freeze} from './content-cache.mjs';
export const dailyRuleId='daily_activities';
export const dailyTimeZone='Europe/Warsaw';
const defaults={"tasks":[{"id":0,"title":"Pokonaj 10 mobów","goals":{"kills":10},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":1,"title":"Wykonaj zadanie","goals":{"quests":1},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}},{"id":2,"title":"Wyzwanie wojownika","goals":{"bosses":3,"kills":15},"reward":{"coins":1,"items":[{"itemId":"smith-symbol","quantity":1}]}}],"completePoints":1,"displayTarget":30};
export const legacyDailyRules=()=>structuredClone(defaults);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const need=x=>{if(!x)throw Error('invalid_content_definition');};
export function validateDailyRules(data){
 need(record(data)&&Object.keys(data).length===3&&int(data.completePoints,0,1000000)&&int(data.displayTarget,1,1000000)&&Array.isArray(data.tasks)&&data.tasks.length===3);
 for(const [i,t] of data.tasks.entries()){
  need(record(t)&&Object.keys(t).length===4&&t.id===i&&typeof t.title==='string'&&t.title.trim()&&t.title.length<=200&&record(t.goals));
  need(Object.keys(t.goals).length>=1&&Object.entries(t.goals).every(([k,v])=>['kills','bosses','quests'].includes(k)&&int(v,1,1000000)));
  const reward=t.reward;
  need(record(reward)&&Object.keys(reward).length===2&&int(reward.coins,0,1000000)&&Array.isArray(reward.items)&&reward.items.length<=20&&(reward.coins>0||reward.items.length>0));
  const seen=new Set();
  for(const item of reward.items){
   need(record(item)&&Object.keys(item).length===2&&typeof item.itemId==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(item.itemId)&&int(item.quantity,1,1000000)&&!seen.has(item.itemId));
   seen.add(item.itemId);
  }
 }
 return structuredClone(data);
}
export function dailyReferenceIssues(rules,items){
 return rules.tasks.flatMap(t=>t.reward.items.filter(i=>!defaultItemQuality(items.get(i.itemId))).map(i=>({step:t.id,code:'missing_daily_reward',target:i.itemId})));
}
// First activity/read fixes a single published revision for the day across characters.
// The explicit table lock is taken BEFORE reading the catalog, matching publication's SHARE lock.
// Zatwierdzony wpis dnia nigdy się nie zmienia. Wpisu z tej samej transakcji (own) nie pamiętamy, bo może się wycofać.
const pinned=new Map();
export async function pinDailyDay(c,day){
 const cached=pinned.get(day);
 if(cached)return cached;
 await c.query('LOCK TABLE daily_activity_day_rules IN ROW EXCLUSIVE MODE');
 let {rows:[row]}=await c.query('SELECT revision_id,rules,coalesce(xmin=pg_current_xact_id_if_assigned()::xid,false) AS own FROM daily_activity_day_rules WHERE activity_day=$1',[day]);
 if(!row){
  const {rows:[rev]}=await c.query("SELECT r.id,d.data FROM content_revisions r LEFT JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='daily_activities' WHERE r.status='published'");
  if(!rev)throw Error('daily_reward_unavailable');
  const rules=validateDailyRules(rev.data??legacyDailyRules());
  await c.query('INSERT INTO daily_activity_day_rules(activity_day,revision_id,rules) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING',[day,rev.id,JSON.stringify(rules)]);
  ({rows:[row]}=await c.query('SELECT revision_id,rules FROM daily_activity_day_rules WHERE activity_day=$1',[day]));
 }
 const pin={revisionId:row.revision_id,rules:validateDailyRules(row.rules)};
 if(row.own===false){if(pinned.size>=7)pinned.clear();pinned.set(day,freeze(pin));}
 return pin;
}
