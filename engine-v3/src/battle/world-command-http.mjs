import {publicWorldStatus,enrichWorldLoot} from './world-status-http.mjs';
import {WorldService} from './world-service.mjs';
import {buildWorldStart,buildWorldContext} from './world-adapters.mjs';
import {calculateWorldKill} from './world-rewards.mjs';
const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const techniqueRef=v=>v===null||typeof v==='string'&&v.length<=128;
const validLoadout=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===2&&Array.isArray(v.techniques)&&v.techniques.length===4&&v.techniques.every(techniqueRef)&&techniqueRef(v.form);
const pathPattern=new RegExp('^/api/v1/characters/('+uuid+')/world-battle/(start|settle|stop|claim|bean|dungeon-step)$','i');
const idPattern=new RegExp('^'+uuid+'$','i');
const reply=(status,body)=>({status,body});
export function parseWorldCommand(action,x){
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('invalid_request');
 const keys=Object.keys(x);
 if(action==='start'&&keys.length===1&&typeof x.encounterId==='string'&&/^(?:[a-z0-9_-]+:(?:boss|dungeon(?:-manual)?|mob:[0-9]+|group:[0-9]+(?:,[0-9]+){0,2})|worldboss:[a-z0-9_-]+)$/.test(x.encounterId)&&x.encounterId.length<=128)return x;
 if(typeof x.battleId!=='string'||!idPattern.test(x.battleId))throw Error('invalid_request');
 if(action==='dungeon-step'&&(keys.length===3||keys.length===4&&validLoadout(x.loadout))&&Number.isSafeInteger(x.expectedTick)&&x.expectedTick>=0&&Array.isArray(x.inputs)&&x.inputs.length>=1&&x.inputs.length<=40&&x.inputs.every(n=>Number.isInteger(n)&&n>=0&&n<=255))return x;
 if((action==='settle'||action==='stop')&&keys.length===1)return x;
 if(action==='bean'&&keys.length===3&&['red','blue','green','purple'].includes(x.color)&&typeof x.operationId==='string'&&idPattern.test(x.operationId))return x;
 if(action==='claim'&&keys.every(k=>['battleId','sell'].includes(k))&&(x.sell===undefined||(Array.isArray(x.sell)&&x.sell.length<=1000&&x.sell.every(n=>Number.isSafeInteger(n)&&n>=0)&&new Set(x.sell).size===x.sell.length)))return x;
 throw Error('invalid_request');
}
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 let size=0;const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>8192)throw Error();chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
// Not registered in public server. Production movement and recovery are not ready.
export function createGuardedWorldService(pool,{loadMap}={}){
 return new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,Date.now(),{enforceAccess:true,loadMap}),buildContext:buildWorldContext,calculateKill:calculateWorldKill});
}
export function worldCommandHandler(auth,service,pool=null){
 // Gra odświeża okno walki odpowiedzią komendy, więc drop musi mieć tu nazwy i obrazki.
 const view=row=>enrichWorldLoot(pool,row,publicWorldStatus(row));
 return async(req,path)=>{
 const m=pathPattern.exec(path);if(!m)return null;
 if(req.method!=='POST')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'POST'}};
 const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
 const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
 const [,characterId,raw]=m,action=raw.toLowerCase();let x;
 try{x=parseWorldCommand(action,await body(req));}catch{return reply(400,{error:'invalid_request'});}
 try{
 if(action==='dungeon-step')return reply(200,{battle:await view(await service.stepTower(account.id,characterId,x))});
 if(action==='bean'){const result=await service.useBean(account.id,characterId,x.battleId,{color:x.color,operationId:x.operationId});return reply(200,{battle:await view(result.row),receipt:result.receipt,reason:result.reason});}
 if(action==='claim')return reply(200,await service.claim(account.id,characterId,x.battleId,x.sell??[]));
 const row=action==='start'?await service.start(account.id,characterId,x.encounterId):action==='stop'?await service.stop(account.id,characterId,x.battleId):await service.settle(account.id,characterId,x.battleId);
 return reply(200,{battle:await view(row)});
 }catch(e){
 if(['not_found','Character missing','Battle missing'].includes(e.message))return reply(404,{error:'not_found'});
 if(e.message==='encounter_access_denied')return reply(403,{error:'encounter_access_denied'});
 if(['Invalid encounter group','Unknown world enemy','invalid_encounter','Invalid sale selection'].includes(e.message))return reply(400,{error:'invalid_request'});
 if(e.message==='item_operation_conflict')return reply(409,{error:e.message});
 if(e.message==='invalid_request')return reply(400,{error:e.message});
 if(e.message==='world_publication_busy')return reply(409,{error:e.message});
 if(e.message==='activity_busy')return reply(409,{error:'activity_busy'});
 if(['dungeon_level_required','dungeon_daily_limit','dungeon_tick_conflict'].includes(e.message))return reply(409,{error:e.message});
 if(['world_boss_busy','world_boss_gone','world_boss_cooldown'].includes(e.message))return reply(409,{error:e.message});
 if(e.message==='boss_respawning')return reply(409,{error:'boss_respawning'});
 if(e.message==='world_loot_pending')return reply(409,{error:'world_loot_pending'});
 if(e.message==='world_battle_busy')return reply(409,{error:e.message});
 if(e.message==='Daily boss victory limit')return reply(409,{error:'boss_daily_limit'});
 if(e.message==='Inventory full')return reply(409,{error:'inventory_full'});
 if(e.code==='23505'||['Daily boss victory limit','Character has no HP','Battle still running','Item cannot be sold'].includes(e.message))return reply(409,{error:'battle_conflict'});
 throw e;
 }
 };
}
