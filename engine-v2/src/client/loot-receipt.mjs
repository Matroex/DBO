// Keep a stable battle ID for recovery; never send client-defined rewards or sale prices.
export function pendingLootBattle(world){
 const b=world?.battle;
 return world?.available===true&&b?.status==='finished'&&!b.lootClaimed&&Array.isArray(b.pendingLoot)&&b.pendingLoot.length>0?b.id:null;
}
export async function receiveBattleLoot(api,characterId,battleId,sell=[]){
 const result=await api.claimBattle(characterId,battleId,[...sell]);
 if(typeof result?.replayed!=='boolean'||!Array.isArray(result.items)||typeof result.soldGold!=='string'||!/^\d+$/.test(result.soldGold))throw Error('invalid_loot_receipt');
 return {characterId,battleId,replayed:result.replayed,items:result.items,soldGold:result.soldGold};
}
