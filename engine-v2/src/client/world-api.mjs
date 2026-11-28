// Browser-compatible transport; deliberately not attached to the legacy UI.
export function createWorldApi({baseUrl='',getToken,fetchImpl=globalThis.fetch}){
 const id=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 async function call(characterId,action,payload,resource='world-battle',method=action?'POST':'GET'){
  if(!id.test(characterId))throw Error('invalid_character');
  const token=await getToken();if(!token)throw Error('unauthorized');
  const path='/api/v1/characters/'+characterId+'/'+resource+(action?'/'+action:'');
  const res=await fetchImpl(baseUrl.replace(/\/$/,'')+path,{method,headers:{Authorization:'Bearer '+token,...(method==='POST'?{'Content-Type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(payload)}:{}),cache:'no-store'});
  const data=await res.json();
  if(!res.ok){const e=Error(data.error??'world_request_failed');e.status=res.status;throw e;}
  return data;
 }
 return {combatLayout:(id,mode)=>call(id,mode,undefined,'combat-layout','GET'),saveCombatLayout:(id,mode,moves)=>call(id,mode,{moves},'combat-layout'),techniques:id=>call(id,'techniques',undefined,'quests','GET'),upgradeCandidates:(id,questId,expectedStep)=>call(id,'upgrade-candidates',{questId,expectedStep},'quests'),questClaim:(id,questId,expectedStep,itemId)=>call(id,'claim',{questId,expectedStep,...(itemId===undefined?{}:{itemId})},'quests'),pickups:id=>call(id,'pickups',undefined,'quests','GET'),pickup:(id,pickupId)=>call(id,'pickup',{pickupId},'quests'),climbStart:(id,questId,expectedStep)=>call(id,'climb-start',{questId,expectedStep},'quests'),climbTick:(id,questId,expectedStep,sessionId,expectedTick,inputs)=>call(id,'climb-tick',{questId,expectedStep,sessionId,expectedTick,inputs},'quests'),position:id=>call(id,null,undefined,'world-position'),move:(id,x,y)=>call(id,'move',{x,y},'world-position'),portal:(id,portalId)=>call(id,'portal',{portalId},'world-position'),status:id=>call(id),start:(id,encounterId)=>call(id,'start',{encounterId}),settle:(id,battleId)=>call(id,'settle',{battleId}),stop:(id,battleId)=>call(id,'stop',{battleId}),claim:(id,battleId,sell=[])=>call(id,'claim',{battleId,sell})};
}
