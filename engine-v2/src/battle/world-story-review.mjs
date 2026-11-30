// Optimistic monotone story simulation. It does not invent combat victories or
// rewards in the database: it only computes which milestones could be reached.
const MAX_WORK=300000,MAX_WARNINGS=300,MAX_ROUNDS=2000;
const isStep=s=>s&&typeof s==='object'&&typeof s.mapId==='string';
const portalKey=p=>p.portalId??('xy:'+p.x+':'+p.y);
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function reviewStoryProgression(maps,definitions,{starterMapId='laguna',maxLevel=null}={}){
 const mapById=new Map(maps.map(m=>[m.id,m]));
 const quests=new Map(definitions.filter(d=>d.kind==='quest'&&Array.isArray(d.data?.steps)&&d.data.steps.length>0).map(d=>[d.id,d.data]));
 const reached=new Set(mapById.has(starterMapId)?[starterMapId]:[]),progress=new Map(),victories=new Map();
 const warnings=[];let warningCount=0,work=0,rounds=0,limited=false;
 const warn=(code,id,step=null,target=null)=>{warningCount++;if(warnings.length<MAX_WARNINGS)warnings.push({code,id,step,target});};
 if(!reached.size){warn('story_starter_map_missing',starterMapId);return {status:'inconclusive',rounds,reachableMaps:[],questCount:quests.size,completedQuests:0,warnings,warningCount,truncated:false};}
 const complete=id=>quests.has(id)&&progress.get(id)===quests.get(id).steps.length;
 const hasVictory=(id,i)=>victories.get(id)?.has(i)===true;
 const levelOK=n=>maxLevel===null||n===undefined||n<=maxLevel;
 function portalBlock(p){
  if(p.questId||p.requirement||p.gate)return 'unsupported_legacy_gate';
  if(!mapById.has(p.to))return 'missing_destination';
  if(!levelOK(p.requiredLevel))return 'required_level';
  if(p.requiredQuestId!==undefined){
   if(!quests.has(p.requiredQuestId))return 'missing_gate_quest';
   if(p.requiredQuestStep===undefined){if(!complete(p.requiredQuestId))return 'required_quest_completion';}
   else if(!Number.isInteger(p.requiredQuestStep)||p.requiredQuestStep<0||p.requiredQuestStep>quests.get(p.requiredQuestId).steps.length)return 'invalid_gate_step';
   else if(!progress.has(p.requiredQuestId)||progress.get(p.requiredQuestId)<p.requiredQuestStep)return 'required_quest_step';
  }
  return null;
 }
 function startBlock(q){
  if(!reached.has(q.steps[0]?.mapId??q.mapId))return 'quest_start_map_unreachable';
  const p=q.legacyPrerequisite;
  if(p&&(!complete(p.kind)||(p.stage!==undefined&&progress.get(p.kind)!==p.stage)))return 'quest_prerequisite_unreachable';
  return null;
 }
 function stepBlock(s){
  if(!isStep(s))return 'invalid_story_step';
  if(!reached.has(s.mapId))return 'quest_step_map_unreachable';
  if(s.requirement==='level'&&!levelOK(s.count))return 'quest_level_unreachable';
  if(s.requirement==='quest'&&!complete(s.requiredQuestId))return 'quest_completion_unreachable';
  if(s.requirement==='quest-victory'&&!hasVictory(s.requiredQuestId,s.requiredStepIndex))return 'quest_victory_unreachable';
  if(s.teleport&&(s.teleport.mode!=='spawn'||!finite(mapById.get(s.teleport.mapId)?.spawn)))return 'quest_teleport_unavailable';
  return null;
 }
 let changed=true;
 outer:while(changed){
  if(rounds++>=MAX_ROUNDS){limited=true;break;}
  changed=false;
  for(const m of maps){
   if(++work>MAX_WORK){limited=true;break outer;}
   if(!reached.has(m.id))continue;
   for(const p of m.portals??[]){
    if(++work>MAX_WORK){limited=true;break outer;}
    if(!reached.has(p.to)&&!portalBlock(p)){reached.add(p.to);changed=true;}
   }
  }
  for(const [id,q] of quests){
   if(++work>MAX_WORK){limited=true;break outer;}
   if(!progress.has(id)){
    if(startBlock(q))continue;
    progress.set(id,0);changed=true;
   }
   const i=progress.get(id),step=q.steps[i];if(i>=q.steps.length||!isStep(step)||!reached.has(step.mapId))continue;
   // Victory counter can be set before claim; a teleport blocked at claim does
   // not prevent a separate quest from depending on that already won fight.
   if(step.requirement==='story'&&!hasVictory(id,i)){
    if(!victories.has(id))victories.set(id,new Set());victories.get(id).add(i);changed=true;
   }
   if(stepBlock(step))continue;
   progress.set(id,i+1);changed=true;
   if(step.teleport)reached.add(step.teleport.mapId);
  }
 }
 if(limited)warn('story_analysis_budget_exhausted',starterMapId);
 else{
  for(const [id,q] of quests){
   if(!progress.has(id)){const code=startBlock(q);warn(code??'quest_start_unreachable',id,null,code==='quest_prerequisite_unreachable'?q.legacyPrerequisite?.kind:(q.steps[0]?.mapId??q.mapId));continue;}
   const i=progress.get(id);if(i>=q.steps.length)continue;
   const step=q.steps[i],code=stepBlock(step)??'quest_step_unreachable';
   warn(code,id,i,code==='quest_teleport_unavailable'?step?.teleport?.mapId:step?.requiredQuestId??step?.mapId??null);
  }
  for(const m of maps){
   if(!reached.has(m.id))warn('story_map_unreachable',m.id);
   for(const p of m.portals??[]){
    const reason=portalBlock(p);
    if(reason)warn('portal_'+reason,m.id,null,portalKey(p));
   }
  }
 }
 return {status:limited?'inconclusive':'sampled',rounds,reachableMaps:[...reached].sort(),questCount:quests.size,startedQuests:progress.size,completedQuests:[...quests.keys()].filter(complete).length,warnings,warningCount,truncated:warningCount>warnings.length,limitations:'Optimistic map-level reachability. Assumes combat, item, level (unless capped), upgrade and other non-story requirements can be met. Does not track travel return paths, consumable scarcity, physical collision or individual saved progress.'};
}
