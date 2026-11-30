import {beginGmReceipt,saveGmReceipt} from './gm-receipt.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {readActiveWorldPublication} from '../battle/world-published-catalog.mjs';
import {validateWorldStep} from '../battle/world-movement.mjs';
import {validateExperienceRules} from '../../dist/domain/progression.js';

const root='/api/v1/gm/character-tools/';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

async function teleportDestinations(client){
 const publication=await readActiveWorldPublication(client);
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

async function grantLevels(client,character,count){
 const {rows:[rule]}=await client.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='experience'");
 const {maxLevel}=validateExperienceRules(rule?.data);
 if(character.level>=maxLevel)throw Error('character_at_level_cap');
 await settleSpiritJob(client,character.id);
 const level=character.level+Math.min(count,maxLevel-character.level);
 const experience=level===maxLevel?'0':character.experience;
 await client.query('UPDATE characters SET level=$2,experience=$3,state_version=state_version+1 WHERE id=$1',[character.id,level,experience]);
 return {previousLevel:character.level,level,levelsGranted:level-character.level};
}

async function teleport(client,characterId,mapId){
 await lockWorldGameplay(client);
 const {rows:[activity]}=await client.query("SELECT EXISTS(SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running') OR EXISTS(SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active') AS busy",[characterId]);
 if(activity.busy)throw Error('world_movement_busy');
 const destination=(await teleportDestinations(client)).find(map=>map.id===mapId);
 if(!destination)throw Error('world_destination_unavailable');
 const {rows:[previous]}=await client.query('SELECT map_id FROM character_world_location WHERE character_id=$1 FOR UPDATE',[characterId]);
 if(!previous)throw Error('world_position_missing');
 const {id,x,y}=destination;
 await client.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=$1',[characterId,id,x,y]);
 return {previousMapId:previous.map_id,mapId:id,name:destination.name,x,y};
}

async function execute(pool,actorId,action,input){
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
  const auditAction=action==='levels'?'character.levels.grant':'character.world.teleport';
  const receipt=await beginGmReceipt(client,actorId,operationId,auditAction,[characterId,value]);
  if(receipt.previous){await client.query('COMMIT');return {...receipt.previous,replayed:true};}
  const {rows:[character]}=await client.query('SELECT id,level,experience FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
  if(!character)throw Error('not_found');
  const result=action==='levels'?await grantLevels(client,character,value):await teleport(client,characterId,value);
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
 const valueKey=action==='levels'?'count':'mapId';
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==3||
  typeof input.characterId!=='string'||!uuid.test(input.characterId)||
  typeof input.operationId!=='string'||!uuid.test(input.operationId))throw Error();
 const value=input[valueKey];
 if(action==='levels'?(!Number.isSafeInteger(value)||value<1):(typeof value!=='string'||value.length<1||value.length>128))throw Error();
 return {characterId:input.characterId.toLowerCase(),operationId:input.operationId,value};
}

export function gmCharacterToolsHandler(auth,pool){
 const reply=(status,body)=>({status,body});
 return async(req,path)=>{
  if(!path.startsWith(root))return null;
  const action=path.slice(root.length);
  if(!['destinations','levels','teleport'].includes(action))return reply(404,{error:'not_found'});
  const method=action==='destinations'?'GET':'POST';
  if(req.method!==method)return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:method}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  if(!account.roles?.some(role=>role==='gm'||role==='admin'))return reply(403,{error:'forbidden'});
  let input;
  if(method==='POST')try{input=await readCommand(req,action);}catch{return reply(400,{error:'invalid_request'});}
  try{return reply(200,await execute(pool,account.id,action,input));}
  catch(error){
   if(error.message==='forbidden')return reply(403,{error:error.message});
   if(error.message==='not_found')return reply(404,{error:error.message});
   if(['character_at_level_cap','operation_conflict','world_destination_unavailable','world_movement_busy','world_position_missing','world_publication_busy'].includes(error.message))return reply(409,{error:error.message});
   throw error;
  }
 };
}
