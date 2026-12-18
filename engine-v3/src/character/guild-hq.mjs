// Zakładka Kwatera: poziom gildii, punkty, podróż do kwatery i powrót.
import {actor} from './guild-planets.mjs';
import {hqMapId,hqSpawn} from './guild-hq-map.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {recordGuildActivity} from './guild-activity.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {travelling} from './travel.mjs';

export const hqTravelSeconds=10;
// EXP potrzebny na kolejny poziom: 1 mln na drugi, potem ×1,5 do 10. poziomu, od 11. ×2.
export function guildLevelRequirement(level){
 let need=1000000n;
 for(let next=3;next<=level+1;next++)need=next<=10?need*3n/2n:need*2n;
 return need;
}
const has=(me,right)=>me.leader_id===me.id||(me.permissions??[]).includes(right);

export async function guildHqView(pool,accountId,id){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const me=await actor(c,accountId,id);
  if(!me.guild_id){await c.query('COMMIT');return {guild:null};}
  const flying=await travelling(c,me.id);
  const {rows:[g]}=await c.query('SELECT guild_level,guild_exp::text,guild_points::text,boss_points::text,quarters_points::text,planet_points::text FROM guilds WHERE id=$1',[me.guild_id]);
  const {rows:[here]}=await c.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[me.id]);
  const {rows:[flight]}=await c.query('SELECT map_id,GREATEST(0,CEIL(EXTRACT(EPOCH FROM arrives_at-clock_timestamp())*1000))::float8 AS ms FROM character_travel WHERE character_id=$1',[me.id]);
  await c.query('COMMIT');
  const need=guildLevelRequirement(g.guild_level),exp=BigInt(g.guild_exp);
  return {guild:{tag:me.tag??null},level:g.guild_level,exp:g.guild_exp,progress:Number(exp>=need?100n:exp*100n/need),
   canLevelUp:exp>=need&&has(me,'kwatera'),ready:exp>=need,
   points:{guild:g.guild_points,boss:g.boss_points,quarters:g.quarters_points,planet:g.planet_points},
   inside:here?.map_id===hqMapId,travelMs:flying&&flight?.map_id===hqMapId?flight.ms:null};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function changeGuildHq(pool,accountId,id,input){
 const action=input?.action;
 if(!['travel','return','level_up'].includes(action))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const me=await actor(c,accountId,id,true);
  if(!me.guild_id)throw Error('guild_forbidden');
  if(action==='level_up'){
   if(!has(me,'kwatera'))throw Error('guild_forbidden');
   const {rows:[g]}=await c.query('SELECT guild_level,guild_exp::text FROM guilds WHERE id=$1 FOR UPDATE',[me.guild_id]);
   if(input.expectedLevel!==g.guild_level)throw Error('guild_level_conflict');
   const need=guildLevelRequirement(g.guild_level);
   if(BigInt(g.guild_exp)<need)throw Error('insufficient_exp');
   await c.query('UPDATE guilds SET guild_level=guild_level+1,guild_exp=guild_exp-$2 WHERE id=$1',[me.guild_id,need.toString()]);
   await recordGuildActivity(c,me.guild_id,me.id,'level_up',{level:g.guild_level+1});
  }else{
   await lockWorldGameplay(c);
   await settleSpiritJob(c,me.id,{onlyExpired:true});
   const flying=await travelling(c,me.id);
   if((await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[me.id])).rowCount)throw Error('hq_busy');
   const {rows:[here]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1 FOR UPDATE',[me.id]);
   if(action==='travel'){
    if(flying||here?.map_id===hqMapId||here?.position_x==null)throw Error('hq_busy');
    // Z planety podboju wraca się tylko przez panel Ekonomia.
    if((await c.query('SELECT 1 FROM planet_presence WHERE character_id=$1',[me.id])).rowCount)throw Error('hq_busy');
    // Postać zostaje też tam, skąd ruszyła: widać ją na tym polu i można ją zaatakować.
    await c.query('INSERT INTO kwatera_presence(character_id,guild_id,origin_map_id,origin_x,origin_y) VALUES($1,$2,$3,$4,$5) ON CONFLICT(character_id) DO UPDATE SET guild_id=$2,origin_map_id=$3,origin_x=$4,origin_y=$5',[me.id,me.guild_id,here.map_id,here.position_x,here.position_y]);
    await c.query("INSERT INTO character_travel(character_id,map_id,x,y,arrives_at) VALUES($1,$2,$3,$4,clock_timestamp()+($5::integer*interval '1 second'))",[me.id,hqMapId,hqSpawn.x,hqSpawn.y,hqTravelSeconds]);
   }else{
    const {rows:[origin]}=await c.query('DELETE FROM kwatera_presence WHERE character_id=$1 RETURNING origin_map_id,origin_x,origin_y',[me.id]);
    await c.query('DELETE FROM character_travel WHERE character_id=$1 AND map_id=$2',[me.id,hqMapId]);
    if(here?.map_id===hqMapId){
     if(!origin)throw Error('hq_busy');
     await c.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=$1',[me.id,origin.origin_map_id,origin.origin_x,origin.origin_y]);
    }
   }
  }
  await c.query('COMMIT');return {ok:true};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
