const pattern=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/quests(?:\/(start|claim|fight|climb-start|climb-tick|game-start|game-tick|pickup|pickups|upgrade-candidates|techniques|ascension|catalog))?$/i;
const reply=(status,body)=>({status,body});
async function read(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error();chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function questHandler(auth,service){
 return async(req,path)=>{
  const m=pattern.exec(path);if(!m)return null;
  const action=m[2]?.toLowerCase(),method=action&&!['pickups','techniques','ascension','catalog'].includes(action)?'POST':'GET';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  let x;
  if(method==='POST'){try{x=await read(req);if(action==='pickup'){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==1||typeof x.pickupId!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(x.pickupId))throw Error();}else if(!x||typeof x!=='object'||Array.isArray(x)||typeof x.questId!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(x.questId)||Object.keys(x).length!==(action==='climb-tick'||action==='game-tick'?5:action!=='start'?2+(action==='claim'?Number(Object.hasOwn(x,'itemId'))+Number(Object.hasOwn(x,'choice')):0):1)||(action!=='start'&&(!Number.isSafeInteger(x.expectedStep)||x.expectedStep<0||x.expectedStep>499)))throw Error();if(action==='claim'&&Object.hasOwn(x,'choice')&&(typeof x.choice!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(x.choice)))throw Error();if(action==='claim'&&Object.hasOwn(x,'itemId')&&(typeof x.itemId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x.itemId)))throw Error();if((action==='climb-tick'||action==='game-tick')&&(typeof x.sessionId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x.sessionId)||!Number.isSafeInteger(x.expectedTick)||x.expectedTick<0||!Array.isArray(x.inputs)||x.inputs.length<1||x.inputs.length>100||x.inputs.some(v=>!Number.isInteger(v)||v<0||v>(action==='game-tick'?15:7))))throw Error();}catch{return reply(400,{error:'invalid_request'});}}
  try{
   if(!action)return reply(200,{quests:await service.list(account.id,m[1])});
   if(action==='catalog')return reply(200,{catalog:await service.catalog(account.id,m[1])});
   if(action==='upgrade-candidates')return reply(200,{items:await service.upgradeCandidates(account.id,m[1],x.questId,x.expectedStep)});
   if(action==='techniques')return reply(200,{techniques:await service.techniques(account.id,m[1])});
   if(action==='ascension')return reply(200,{ascension:await service.ascension(account.id,m[1])});
   if(action==='pickups')return reply(200,{pickups:await service.pickups(account.id,m[1])});
   if(action==='pickup')return reply(200,{pickup:await service.pickup(account.id,m[1],x.pickupId)});
   if(action==='climb-start'||action==='game-start')return reply(200,{session:await service.climbStart(account.id,m[1],x.questId,x.expectedStep)});
   if(action==='climb-tick'||action==='game-tick')return reply(200,{session:await service.climbTick(account.id,m[1],x.questId,x.expectedStep,x.sessionId,x.expectedTick,x.inputs)});
   const result=await service[action](account.id,m[1],x.questId,x.expectedStep,...(action!=='claim'?[]:Object.hasOwn(x,'choice')?[x.itemId??null,x.choice]:Object.hasOwn(x,'itemId')?[x.itemId]:[]));
   return reply(200,action==='fight'?{battle:result}:{progress:result});
  }catch(e){
   if(e.message==='invalid_climb_input')return reply(400,{error:e.message});
   if(['character_missing','quest_missing','quest_not_started','pickup_missing'].includes(e.message))return reply(404,{error:e.message});
   if(e.message==='Inventory full')return reply(409,{error:'inventory_full'});
   if(['world_publication_busy','quest_wrong_map','quest_busy','quest_requirement_unmet','quest_step_conflict','technique_locked','skill_locked','climb_session_conflict','climb_tick_conflict','pickup_out_of_range','pickup_unavailable','pickup_already_claimed','quest_upgrade_selection_required','quest_upgrade_item_unavailable','quest_choice_required','quest_choice_unavailable','ascension_resource_missing'].includes(e.message))return reply(409,{error:e.message});
   if(['quest_requirement_unsupported','quest_reward_unsupported','quest_step_unsupported'].includes(e.message))return reply(503,{error:e.message});
   throw e;
  }
 };
}
