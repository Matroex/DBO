// [c] Starszy Kai: po pierwszym wyniesieniu w fabule wynosi na nowo, bez opłaty i bez questa.
import {ShopService,npcHandler} from './shop.mjs';
import {ascensionOptions,ascendTechnique} from './ascension.mjs';

export const elderKaiId='elder-kai';

export class ElderKaiService extends ShopService{
 npcField='elderKai';
 tooFar='kai_too_far';
 async npc(_c,id){
  if(id!==elderKaiId)throw Error('kai_unavailable');
  return {};
 }
 async view(c,characterId){return {ascension:await ascensionOptions(c,characterId)};}
 ascend(accountId,characterId,npcId,{techniqueId}){
  return this.locked(accountId,characterId,npcId,async c=>{
   if(!(await ascensionOptions(c,characterId)).ascended)throw Error('ascension_locked');
   await ascendTechnique(c,characterId,techniqueId);
   return this.view(c,characterId);
  });
 }
}
const parse=(_action,input)=>input&&Object.keys(input).length===1&&typeof input.techniqueId==='string'&&input.techniqueId.length<=128?input:null;
export const elderKaiHandler=(auth,service)=>npcHandler(auth,service,{segment:'elder-kai',actions:['ascend'],parse});
