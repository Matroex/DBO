import {legacyQuestSpot} from './legacy-quest-spots.mjs';
// Quest rozpoczęty na starszej wersji zachowuje jej nagrody i wymagania, ale przeciwnik fabularny ma
// zawsze statystyki z opublikowanej wersji tego samego etapu (łatka balansu działa też w trakcie questa).
export const liveStoryEnemy=(step,published)=>step?.requirement==='story'&&!step.scriptedDefeat&&published?.requirement==='story'&&published.enemy?published.enemy:step?.enemy;
// Read model only: mutation endpoints independently recheck every requirement.
function requirementStatus(s,counter,context,questId){
 if(!context)return null;
 const {level,inventory=[],progress=[],counters=[],spiritPoints=0}=context;
 const count=s.count??0;
 const quantity=(id,upgrade)=>inventory.filter(i=>i.definition_id===id&&(upgrade===undefined||i.upgrade_level===upgrade)).reduce((n,i)=>n+BigInt(i.quantity),0n);
 let ready=null;
 switch(s.requirement){
 case 'none':ready=true;break;
 case 'level':ready=Number(level)>=count;break;
 case 'kill':case 'boss':case 'story':case 'climb':case 'training':case 'catch-monkey':case 'hit-grasshopper':ready=counter>=BigInt(count);break;
 case 'item':ready=quantity(s.target)>=BigInt(count);break;
 case 'loot':ready=quantity(s.target)>=1n;break;
 case 'upgrade':ready=context.upgradeReady?.get(questId)??null;break;
 case 'white-belt':ready=quantity('starter-white-belt',0)>=1n;break;
 case 'spirit-point':ready=spiritPoints>=count;break;
 case 'quest':ready=progress.some(q=>q.quest_id===s.requiredQuestId&&q.completed===true);break;
 case 'quest-victory':ready=counters.some(q=>q.quest_id===s.requiredQuestId&&q.step_index===s.requiredStepIndex&&BigInt(q.counter)>0n);break;
 }
 // Additional item costs may overlap the primary requirement. Sum them before comparison.
 const costs=new Map();
 if(s.requirement==='item')costs.set(s.target,BigInt(count));
 for(const i of s.additionalItems??[])costs.set(i.itemId,(costs.get(i.itemId)??0n)+BigInt(i.quantity));
 if(s.requirement==='white-belt'&&costs.has('starter-white-belt'))costs.set('starter-white-belt',costs.get('starter-white-belt')+1n);
 if([...costs].some(([id,n])=>quantity(id)<n))ready=false;
 return ready;
}
// Przedmioty do oddania na etapie, z ilością w plecaku (nazwę i grafikę dokłada serwis).
function itemRequirements(s,inventory){
 if(!s)return [];
 const list=[];
 if(s.requirement==='item'||s.requirement==='loot')list.push({itemId:s.target,need:s.count||1});
 if(s.requirement==='white-belt')list.push({itemId:'starter-white-belt',need:1,upgrade:0});
 for(const i of s.additionalItems??[])list.push({itemId:i.itemId,need:i.quantity});
 return list.map(({upgrade,...item})=>({...item,have:inventory?Number(inventory.filter(i=>i.definition_id===item.itemId&&(upgrade===undefined||i.upgrade_level===upgrade)).reduce((n,i)=>n+BigInt(i.quantity),0n)):0}));
}
export function projectQuestCatalog(rows,mapId,context){
 return rows.flatMap(row=>{
  const q=row.data,index=row.step_index??0,s=q.steps?.[index];
  if(row.completed||!s||(s.mapId??q.mapId)!==mapId)return [];
  const pre=q.legacyPrerequisite;
  if(!row.quest_id&&pre&&(!row.prerequisite_completed||(pre.stage!==undefined&&row.prerequisite_step!==pre.stage)))return [];
  const count=s.count??0,counter=BigInt(s.requirement==='spirit-point'?Math.min(count,Math.floor(context?.spiritPoints??0)):row.counter??0);
  // Przeciwnik do karty z lupą; Krillin zostaje widoczny także po wygranej.
  const enemy=s.requirement==='story'?liveStoryEnemy(s,row.published_step):row.id==='island-krillin'?q.steps[0]?.enemy:null;
  const counted=['kill','boss','story','climb','training','spirit-point','catch-monkey','hit-grasshopper'].includes(s.requirement);
  // Tylko wymaganie bieżącego etapu; cele dalszych etapów nie są zapowiadane.
  const needed=itemRequirements(s,context?.inventory);
  const moved=row.published_point&&row.published_map===(s.mapId??q.mapId)?row.published_point:null;
  const point=moved&&Number.isFinite(moved.x)&&Number.isFinite(moved.y)&&moved.x>=0&&moved.y>=0?{x:moved.x,y:moved.y,label:typeof moved.label==='string'?moved.label:'',targetKind:typeof moved.targetKind==='string'?moved.targetKind:null}:s.point&&Number.isFinite(s.point.x)&&Number.isFinite(s.point.y)&&s.point.x>=0&&s.point.y>=0?{x:s.point.x,y:s.point.y,label:typeof s.point.label==='string'?s.point.label:'',targetKind:typeof s.point.targetKind==='string'?s.point.targetKind:null}:legacyQuestSpot(row.id,index,s,mapId);
  return [{id:row.id,name:q.name,mapId:s.mapId??q.mapId,point,started:!!row.quest_id,stepIndex:index,dialog:s.dialog??'',button:s.button??'',requirement:s.requirement,target:s.target??'',count,counter:counter.toString(),counterReady:counted?counter>=BigInt(count):null,scriptedDefeat:s.scriptedDefeat===true,requirementReady:requirementStatus(s,counter,context,row.id),rewards:(s.rewards??[{type:s.rewardType??'none',item:s.rewardItem,amount:s.rewardAmount??0}]).filter(r=>r.type!=='none'&&(r.race===undefined||r.race===context?.race)).map(r=>({type:r.type,item:r.item??null,amount:r.amount,enhancement:r.enhancement??0})),rewardOnClear:s.requirement==='climb'&&s.climb?.rewardOnClear===true,...(s.requirement==='climb'&&s.climb?.startButton?{climbButton:s.climb.startButton}:{}),additionalItems:(s.additionalItems??[]).map(i=>({itemId:i.itemId,quantity:i.quantity})),itemRequirements:needed,...(enemy?{enemy}:{}),...(s.teleport?.mapId?{travel:{mapId:s.teleport.mapId}}:{}),...(s.requirement==='quest'?{requiredQuestName:row.required_quest_name??null}:{})}];
 });
}
