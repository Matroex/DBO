import {beginGmReceipt,saveGmReceipt} from './gm-receipt.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {createPublicationMemo} from '../battle/world-published-catalog.mjs';
import {validateWorldStep} from '../battle/world-movement.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {requiredExperience,validateExperienceRules} from '../../dist/domain/progression.js';

const root='/api/v1/gm/character-tools/';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function destinationsOf(publication){
 if(!publication)return [];
 const approved=new Set(publication.approved_map_ids);
 return publication.snapshot.maps.flatMap(map=>{
  if(!approved.has(map.id)||!map.geometry||!map.spawn)return [];
  try{
   const position=validateWorldStep({...map.geometry,complete:true},map.spawn,map.spawn,1);
   return [{id:map.id,name:map.name,...position}];
  }catch{return [];}
 });
}

async function experienceRules(client){
 const {rows:[rule]}=await client.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='experience'");
 return validateExperienceRules(rule?.data);
}

async function grantLevels(client,character,count){
 const {maxLevel}=await experienceRules(client);
 if(character.level>=maxLevel)throw Error('character_at_level_cap');
 await settleSpiritJob(client,character.id);
 const level=character.level+Math.min(count,maxLevel-character.level);
 const experience=level===maxLevel?'0':character.experience;
 await client.query('UPDATE characters SET level=$2,experience=$3,state_version=state_version+1 WHERE id=$1',[character.id,level,experience]);
 return {previousLevel:character.level,level,levelsGranted:level-character.level};
}

async function setProgress(client,character,{level,experience}){
 const rules=await experienceRules(client);
 if(level>rules.maxLevel)throw Error('character_level_out_of_range');
 // EXP ponad próg to „bank”, który przy rosnącej krzywej rozlicza się poziom po poziomie i potrafi zawiesić proces.
 if(BigInt(experience)>0n&&BigInt(experience)>=requiredExperience(rules,level))throw Error('character_experience_out_of_range');
 await settleSpiritJob(client,character.id);
 await client.query('UPDATE characters SET level=$2,experience=$3,state_version=state_version+1 WHERE id=$1',[character.id,level,experience]);
 return {previousLevel:character.level,previousExperience:character.experience,level,experience};
}

async function setBalance(client,characterId,{currencyId,balance},operationId){
 await client.query('INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,$2,0) ON CONFLICT DO NOTHING',[characterId,currencyId]);
 const {rows:[current]}=await client.query('SELECT balance FROM wallets WHERE character_id=$1 AND currency_id=$2 FOR UPDATE',[characterId,currencyId]);
 const delta=BigInt(balance)-BigInt(current.balance);
 if(delta!==0n)await changeWallet(client,{characterId,currencyId,delta,operationId,reason:'gm:set_balance'});
 return {currencyId,previousBalance:current.balance,balance};
}

async function teleport(client,characterId,mapId,teleportDestinations){
 await lockWorldGameplay(client);
 const {rows:[activity]}=await client.query("SELECT EXISTS(SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running') OR EXISTS(SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active') AS busy",[characterId]);
 if(activity.busy)throw Error('world_movement_busy');
 const destination=(await teleportDestinations(client)).find(map=>map.id===mapId);
 if(!destination)throw Error('world_destination_unavailable');
 const {rows:[previous]}=await client.query('SELECT map_id FROM character_world_location WHERE character_id=$1 FOR UPDATE',[characterId]);
 if(!previous)throw Error('world_position_missing');
 await client.query('DELETE FROM character_travel WHERE character_id=$1',[characterId]);
 const {id,x,y}=destination;
 await client.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=$1',[characterId,id,x,y]);
 return {previousMapId:previous.map_id,mapId:id,name:destination.name,x,y};
}

async function execute(pool,teleportDestinations,actorId,action,input){
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const roles=await client.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  if(action==='destinations'){
   const maps=(await teleportDestinations(client)).map(({id,name})=>({id,name}));
   await client.query('COMMIT');
   return {maps};
  }
  const {characterId,value,operationId}=input;
  const auditAction={levels:'character.levels.grant',progress:'character.progress.set',wallet:'character.wallet.set',teleport:'character.world.teleport'}[action];
  const receipt=await beginGmReceipt(client,actorId,operationId,auditAction,[characterId,value]);
  if(receipt.previous){await client.query('COMMIT');return {...receipt.previous,replayed:true};}
  const {rows:[character]}=await client.query('SELECT id,level,experience FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
  if(!character)throw Error('not_found');
  let result;
  if(action==='levels')result=await grantLevels(client,character,value);
  else if(action==='progress')result=await setProgress(client,character,value);
  else if(action==='wallet')result=await setBalance(client,characterId,value,operationId);
  else result=await teleport(client,characterId,value,teleportDestinations);
  await client.query('INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,$2,$3,$4::jsonb)',[actorId,auditAction,characterId,JSON.stringify(result)]);
  await saveGmReceipt(client,actorId,receipt,result);
  await client.query('COMMIT');
  return result;
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

async function readCommand(req,action){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Error();
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>2048)throw Error();chunks.push(chunk);}
 const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!input||typeof input!=='object'||Array.isArray(input)||
  typeof input.characterId!=='string'||!uuid.test(input.characterId)||
  typeof input.operationId!=='string'||!uuid.test(input.operationId))throw Error();
 const keys={levels:['count'],progress:['level','experience'],wallet:['currencyId','balance'],teleport:['mapId']}[action];
 if(Object.keys(input).length!==keys.length+2||!keys.every(key=>Object.hasOwn(input,key)))throw Error();
 const unsigned=(value,digits=40)=>typeof value==='string'&&value.length<=digits&&/^(?:0|[1-9][0-9]*)$/.test(value);
 let value;
 if(action==='levels'){
  if(!Number.isSafeInteger(input.count)||input.count<1)throw Error();
  value=input.count;
 }else if(action==='progress'){
  if(!Number.isSafeInteger(input.level)||input.level<1||!unsigned(input.experience,999))throw Error();
  value={level:input.level,experience:input.experience};
 }else if(action==='wallet'){
  if(!['gold','zeni','dragon_coin'].includes(input.currencyId)||!unsigned(input.balance))throw Error();
  value={currencyId:input.currencyId,balance:input.balance};
 }else{
  if(typeof input.mapId!=='string'||input.mapId.length<1||input.mapId.length>128)throw Error();
  value=input.mapId;
 }
 return {characterId:input.characterId.toLowerCase(),operationId:input.operationId,value};
}

export function gmCharacterToolsHandler(auth,pool){
 const reply=(status,body)=>({status,body});
 const teleportDestinations=createPublicationMemo(destinationsOf);
 return async(req,path)=>{
  if(!path.startsWith(root))return null;
  const action=path.slice(root.length);
  if(!['destinations','levels','progress','wallet','teleport'].includes(action))return reply(404,{error:'not_found'});
  const method=action==='destinations'?'GET':'POST';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  if(!account.roles?.some(role=>role==='gm'||role==='admin'))return reply(403,{error:'forbidden'});
  let input;
  if(method==='POST')try{input=await readCommand(req,action);}catch{return reply(400,{error:'invalid_request'});}
  try{return reply(200,await execute(pool,teleportDestinations,account.id,action,input));}
  catch(error){
   if(error.message==='forbidden')return reply(403,{error:error.message});
   if(error.message==='not_found')return reply(404,{error:error.message});
   if(error.message==='Operation conflict')return reply(409,{error:'operation_conflict'});
   if(['character_at_level_cap','character_level_out_of_range','character_experience_out_of_range','operation_conflict','world_destination_unavailable','world_movement_busy','world_position_missing','world_publication_busy'].includes(error.message))return reply(409,{error:error.message});
   throw error;
  }
 };
}
