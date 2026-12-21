import {matchesQuestKill,baseMobId} from './quest-enemy-name.mjs';
import {questUpgradeDestination} from './quest-upgrade.mjs';
import {isDeferredQuestItem} from './deferred-quest-items.mjs';

// Existing characters retain the quest definition they accepted. Check its
// remaining objectives against the catalog that new gameplay will actually use.
export function reviewPendingQuestObjectives(remaining,definitions){
 const items=new Map(definitions.filter(d=>d.kind==='item').map(d=>[d.id,d.data]));
 const quests=new Map(definitions.filter(d=>d.kind==='quest').map(d=>[d.id,d.data]));
 const enemies=definitions.filter(d=>d.kind==='enemy');
 const enemyMap=new Map(enemies.map(d=>[d.id,d.data]));
 const issues=[];
 for(const row of remaining){
  const s=row.step,id=row.quest_id,index=Number(row.step_index);
  if(!s||typeof s!=='object')continue;
  const add=(code,target)=>issues.push({source:'quest_objective',quest_id:id,step_index:index,reason:code,definition_id:target,affected:String(row.affected)});
  const needItem=(item,allowDeferred=false)=>{
   if(!items.has(item)&&!(allowDeferred&&isDeferredQuestItem(id,index,item)))add('missing_required_item',item);
  };
  if(s.requirement==='item')needItem(s.target,true);
  if(s.requirement==='loot')needItem(s.target);
  if(s.drop&&!enemies.some(d=>d.id===s.drop.enemyId&&['mob','boss'].includes(d.data.mode)&&d.data.mapId===s.drop.mapId))add('missing_drop_enemy',s.drop.enemyId);
  if(s.requirement==='white-belt')needItem('starter-white-belt');
  for(const item of s.additionalItems??[])needItem(item.itemId);
  if(s.requirement==='boss'&&!enemies.some(d=>d.id===s.target&&d.data.mode==='boss'&&d.data.mapId===s.mapId))add('missing_required_boss',s.target);
  if(s.requirement==='kill'){
   const matching=enemies.filter(d=>{
    if(d.data.mode!=='mob')return false;
    const base=enemyMap.get(baseMobId(d.id,d.data.mapId,d.data.variant));
    return matchesQuestKill(s,{...d.data,baseName:base?.name});
   });
   if(!matching.length)add('missing_required_enemy',s.target);
   else for(const variant of s.killVariants??[])if(!matching.some(d=>d.data.variant===variant+1))add('missing_required_enemy_variant',s.target+':'+variant);
  }
  if(s.requirement==='upgrade'){
   const candidates=s.upgradePolicy?.selection==='any'?[...items]:[[s.target,items.get(s.target)]];
   if(!candidates.some(([itemId,data])=>data&&Array.from({length:10},(_,level)=>level).some(level=>questUpgradeDestination(s,{...data,id:itemId},level)!==null)))add('missing_required_upgrade_item',s.upgradePolicy?.selection==='any'?s.upgradePolicy.slots.join(','):s.target);
  }
  if(s.requirement==='quest'||s.requirement==='quest-victory'){
   const required=quests.get(s.requiredQuestId);
   if(!required)add('missing_required_quest',s.requiredQuestId);
   else if(s.requirement==='quest-victory'&&required.steps?.[s.requiredStepIndex]?.requirement!=='story')add('missing_required_quest_victory',s.requiredQuestId+':'+s.requiredStepIndex);
  }
 }
 return {ok:issues.length===0,issues};
}
export async function auditPendingQuestObjectives(c,revisionId,definitions){
 const {rows}=await c.query(`SELECT p.quest_id,(s.n-1)::int AS step_index,s.step,count(*)::text AS affected
 FROM character_quest_progress p
 JOIN content_definitions q ON q.revision_id=p.revision_id AND q.kind='quest' AND q.definition_id=p.quest_id
 CROSS JOIN LATERAL jsonb_array_elements(q.data->'steps') WITH ORDINALITY s(step,n)
 WHERE NOT p.completed AND s.n>p.step_index
 GROUP BY p.quest_id,s.n,s.step ORDER BY p.quest_id,s.n,s.step::text`);
 const catalog=definitions??(await c.query('SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1',[revisionId])).rows;
 return reviewPendingQuestObjectives(rows,catalog);
}
