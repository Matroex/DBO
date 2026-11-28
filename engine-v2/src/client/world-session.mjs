// A session is bound to one character. Commands are serialized and never retried blindly.
export function createWorldSession(api,characterId){
 let tail=Promise.resolve(),snapshot=null,needsRecovery=true;
 const enqueue=fn=>{const next=tail.then(fn);tail=next.catch(()=>{});return next;};
 const clone=()=>structuredClone(snapshot);
 async function recover(){
  needsRecovery=true;
  const {position}=await api.position(characterId);
  let {battle}=await api.status(characterId);
  // One bounded settlement; subsequent ticks can continue catching up.
  if(battle?.status==='running')({battle}=await api.settle(characterId,battle.id));
  snapshot={position,battle};needsRecovery=false;return clone();
 }
 async function command(fn){
  if(needsRecovery)throw Error('world_recovery_required');
  try{await fn();return clone();}catch(e){needsRecovery=true;throw e;}
 }
 return {
  recover:()=>enqueue(recover),
  snapshot:clone,
  needsRecovery:()=>needsRecovery,
  move:(x,y)=>enqueue(()=>command(async()=>{
   if(snapshot.battle?.status==='running')throw Error('world_movement_busy');
   const {position}=await api.move(characterId,x,y);snapshot={...snapshot,position};
  })),
  portal:portalId=>enqueue(()=>command(async()=>{
   if(snapshot.battle?.status==='running')throw Error('world_movement_busy');
   const {position}=await api.portal(characterId,portalId);snapshot={...snapshot,position};
  })),
  start:encounterId=>enqueue(()=>command(async()=>{
   if(snapshot.battle?.status==='running')throw Error('world_battle_busy');
   if(snapshot.battle?.status==='finished'&&!snapshot.battle.lootClaimed&&(snapshot.battle.pendingLoot?.length??0)>0)throw Error('world_loot_pending');
   const {battle}=await api.start(characterId,encounterId);snapshot={...snapshot,battle};
  })),
  claim:(sell=[])=>{
   const selection=structuredClone(sell);
   return enqueue(()=>command(async()=>{
    if(snapshot.battle?.status!=='finished')throw Error('world_battle_not_finished');
    const battleId=snapshot.battle.id;
    const claim=await api.claim(characterId,battleId,selection);
    const {battle}=await api.status(characterId);
    snapshot={...snapshot,battle,lastClaim:{battleId,...claim}};
   }));
  },
  tick:()=>enqueue(()=>command(async()=>{
   if(snapshot.battle?.status==='running'){
    const {battle}=await api.settle(characterId,snapshot.battle.id);snapshot={...snapshot,battle};
   }
  })),
  stop:()=>enqueue(()=>command(async()=>{
   if(snapshot.battle?.status==='running'){
    const {battle}=await api.stop(characterId,snapshot.battle.id);snapshot={...snapshot,battle};
   }
  }))
 };
}
