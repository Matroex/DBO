const marker={itemId:'quest-three-star-ball',x:720,y:784,claimId:'north-pickup-ball'};
export function isMigratedNorthPickup(questId,stepIndex,step){
 const p=step?.legacyPickup;
 return questId==='north-journey'&&stepIndex===3&&step.mapId==='mountainLake'&&step.requirement==='item'&&step.target===marker.itemId&&step.count===1&&p&&Object.keys(p).length===4&&Object.entries(marker).every(([k,v])=>p[k]===v);
}
export function northPickupForLegacyQuest(q){
 return isMigratedNorthPickup(q?.id,3,q?.steps?.[3])?{"id":"north-pickup-ball","mapId":"mountainLake","itemId":"quest-three-star-ball","x":720,"y":784,"amount":1,"when":"accepted","questId":"north-journey","stage":3}:null;
}
