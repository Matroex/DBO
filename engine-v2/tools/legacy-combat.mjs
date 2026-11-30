import {legacyItemId} from './legacy-item-id.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';
import {grantExperience} from '../src/character/progression.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {defaultItemQuality} from '../src/content/item-definition.mjs';
import {dailyTimeZone} from '../src/content/daily-rules.mjs';
import {randomUUID} from 'node:crypto';

export const legacyCombatKeys={arena:'dboidle_arena_v1_',battle:'dboidle_battle_v1_',firstTurtleDrop:'dboidle_turtle_first_drop_v1_'};
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&x.length>0&&x.length<=512;
const whole=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
function read(save,key,error){
 if(!Object.hasOwn(save,key))return null;
 try{if(typeof save[key]==='string')return JSON.parse(save[key]);}catch{}
 throw Error(error);
}
export function legacyArena(save,legacyId,{now=Date.now()}={}){
 const error='legacy_arena_mapping_invalid';
 const x=read(save,legacyCombatKeys.arena,error);
 if(x===null)return null;
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:dailyTimeZone}).format(new Date(now));
 if(!record(x)||Object.keys(x).some(k=>!['day','refreshes','fights','opponents','lastFight','opponentCooldowns'].includes(k))
  ||typeof x.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.day)||!Number.isFinite(Date.parse(x.day))||new Date(x.day).toISOString().slice(0,10)!==x.day||x.day>today
  ||!whole(x.refreshes,2)||!whole(x.fights,10)||!whole(x.lastFight??0,now)||!Array.isArray(x.opponents)||x.opponents.length>7||new Set(x.opponents).size!==x.opponents.length
  ||x.opponents.some(o=>!id(o)||o===legacyId))throw Error(error);
 const cooldowns=x.opponentCooldowns??{};
 if(!record(cooldowns)||Object.entries(cooldowns).some(([opponent,at])=>!id(opponent)||opponent===legacyId||!whole(at,now)))throw Error(error);
 return {day:x.day,refreshes:x.refreshes,fights:x.fights,opponents:x.opponents,lastFight:x.lastFight??0,cooldowns};
}

export function legacyFinishedBattle(save,definitions){
 const error='legacy_battle_mapping_invalid';
 if(Object.hasOwn(save,legacyCombatKeys.firstTurtleDrop)&&save[legacyCombatKeys.firstTurtleDrop]!=='1')throw Error(error);
 const battle=read(save,legacyCombatKeys.battle,error);
 if(battle===null)return null;
 if(!record(battle))throw Error(error);
 if(battle.status==='running')throw Error('legacy_battle_settlement_required');
 if(battle.status!=='finished'||!whole(battle.gold??0)||!whole(battle.exp??0)||!whole(battle.kills??0)||!Array.isArray(battle.loot)||battle.loot.length>6000||
  battle.expCredited!==undefined&&typeof battle.expCredited!=='boolean')throw Error(error);
 const items=new Map(definitions.filter(d=>d.kind==='item').map(d=>[d.id,d.data]));
 const loot=new Map();
 for(const item of battle.loot){
  const definitionId=legacyItemId(item?.id);
  const quality=defaultItemQuality(items.get(definitionId));
  if(!quality)throw Error('legacy_battle_unknown_loot');
  const old=loot.get(definitionId);
  if(old)old.quantity++;
  else loot.set(definitionId,{definitionId,qualityId:quality,quantity:1});
 }
 return {gold:BigInt(battle.gold??0),experience:battle.expCredited?0n:BigInt(battle.exp??0),kills:battle.kills??0,loot:[...loot.values()]};
}

export async function persistLegacyCombat(c,characterId,revisionId,arena,battle){
 if(arena)await c.query('INSERT INTO legacy_arena_state(character_id,day,refreshes,fights,opponent_ids,last_fight,cooldowns) VALUES($1,$2,$3,$4,$5::text[],$6,$7::jsonb)',
  [characterId,arena.day,arena.refreshes,arena.fights,arena.opponents,arena.lastFight,JSON.stringify(arena.cooldowns)]);
 if(!battle)return;
 if(battle.gold>0n)await changeWallet(c,{characterId,currencyId:'gold',delta:battle.gold,operationId:randomUUID(),reason:'completed legacy battle'});
 if(battle.experience>0n)await grantExperience(c,characterId,revisionId,battle.experience);
 if(!battle.loot.length)return;
 const {maxHp,maxKi}=await loadPlayerSnapshot(c,characterId,revisionId);
 const now=Date.now(),state={started:now,processedThrough:now,mode:'mob',status:'finished',outcome:'stopped',kills:battle.kills,
  enemies:[],hero:{hp:maxHp,maxHp,ki:maxKi,maxKi},earnedGold:battle.gold.toString(),earnedXp:battle.experience.toString(),pendingLoot:battle.loot,legacyImported:true};
 await c.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state) VALUES($1,$2,'legacy:finished','finished',$3::jsonb)",[characterId,revisionId,JSON.stringify(state)]);
}
