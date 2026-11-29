// Read model only: mutation endpoints independently recheck every requirement.
export function projectQuestCatalog(rows,mapId){
 return rows.flatMap(row=>{
  const q=row.data,index=row.step_index??0,s=q.steps?.[index];
  if(row.completed||!s||(row.quest_id?s.mapId:q.mapId)!==mapId)return [];
  const pre=q.legacyPrerequisite;
  if(!row.quest_id&&pre&&(!row.prerequisite_completed||(pre.stage!==undefined&&row.prerequisite_step!==pre.stage)))return [];
  const count=s.count??0,counter=BigInt(row.counter??0);
  const counted=['kill','boss','story','climb'].includes(s.requirement);
  return [{id:row.id,name:q.name,started:!!row.quest_id,stepIndex:index,dialog:s.dialog??'',button:s.button??'',requirement:s.requirement,target:s.target??'',count,counter:counter.toString(),counterReady:counted?counter>=BigInt(count):null,scriptedDefeat:s.scriptedDefeat===true}];
 });
}
