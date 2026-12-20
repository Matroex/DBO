// Zakładka Kwatera: poziom gildii, punkty, podróż do kwatery i powrót.
import {actor} from './guild-planets.mjs';
import {hqMapId,hqSpawn} from './guild-hq-map.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {recordGuildActivity} from './guild-activity.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {travelling} from './travel.mjs';
import {randomInt} from 'node:crypto';
import {hqUpgrades,upgradeByKey,hqBuffs,quartersCost,requiredGuildLevel,discounted,challengeReward,dungeonReward,guildBossBase,warsawToday} from './guild-hq-rules.mjs';
import {squadParticipants} from '../battle/guild-squad.mjs';
import {resolveRecordedDuel} from '../battle/duel-service.mjs';
import {battleParticipants,battleAction} from '../battle/battle-report.mjs';
import {deliverMail} from './mail.mjs';

export const hqTravelSeconds=10;
// EXP potrzebny na kolejny poziom: 1 mln na drugi, potem ×1,5 do 10. poziomu, od 11. ×2.
export function guildLevelRequirement(level){
 let need=1000000n;
 for(let next=3;next<=level+1;next++)need=next<=10?need*3n/2n:need*2n;
 return need;
}
const has=(me,right)=>me.leader_id===me.id||(me.permissions??[]).includes(right);

// Stan ulepszeń, bonusów i dziennych wypraw jednej gildii.
async function hqState(c,guildId){
 const {rows:upgrades}=await c.query('SELECT key,level FROM guild_hq_upgrades WHERE guild_id=$1',[guildId]);
 const {rows:[buff]}=await c.query('SELECT active FROM guild_hq_buffs WHERE guild_id=$1 AND day='+warsawToday,[guildId]);
 const {rows:uses}=await c.query('SELECT kind,success FROM guild_daily_uses WHERE guild_id=$1 AND day='+warsawToday,[guildId]);
 return {levels:Object.fromEntries(upgrades.map(u=>[u.key,u.level])),activeBuffs:buff?.active??0,uses:Object.fromEntries(uses.map(u=>[u.kind,u.success]))};
}
// Cena następnego poziomu po zniżce Banku.
function price(upgrade,level,levels){
 const bank=levels.bank??0;
 return {points:discounted(upgrade.costs[level],bank),quarters:discounted(quartersCost(level+1),bank),guildLevel:requiredGuildLevel(level+1)};
}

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
  const state=await hqState(c,me.guild_id);
  await c.query('COMMIT');
  const manage=has(me,'kwatera'),fight=has(me,'boss');
  const upgrades=hqUpgrades.map(u=>{
   const level=state.levels[u.key]??0,maxed=level>=u.costs.length,next=maxed?null:price(u,level,state.levels);
   return {key:u.key,name:u.name,text:u.text,level,maxed,cost:next,
    canBuy:!maxed&&manage&&g.guild_level>=next.guildLevel&&BigInt(g.guild_points)>=BigInt(next.points)&&BigInt(g.quarters_points)>=BigInt(next.quarters)};
  });
  const buffs=hqBuffs.map((b,index)=>({label:b.label,cost:b.cost,active:index<state.activeBuffs,canActivate:manage&&index===state.activeBuffs&&BigInt(g.quarters_points)>=BigInt(b.cost)}));
  const challenge=state.levels.challenge??0,dungeon=state.levels.dungeon??0;
  const need=guildLevelRequirement(g.guild_level),exp=BigInt(g.guild_exp);
  return {guild:{tag:me.tag??null},level:g.guild_level,exp:g.guild_exp,progress:Number(exp>=need?100n:exp*100n/need),
   canLevelUp:exp>=need&&has(me,'kwatera'),ready:exp>=need,
   points:{guild:g.guild_points,boss:g.boss_points,quarters:g.quarters_points,planet:g.planet_points},
   inside:here?.map_id===hqMapId,upgrades,buffs,
   boss:{unlocked:challenge>0,used:'boss' in state.uses,won:state.uses.boss===true,reward:challenge?challengeReward(challenge):null,canFight:challenge>0&&fight&&!('boss' in state.uses)},
   dungeon:{unlocked:dungeon>0,used:'dungeon' in state.uses,won:state.uses.dungeon===true,chance:20*dungeon,reward:dungeonReward,canGo:dungeon>0&&fight&&!('dungeon' in state.uses)},travelMs:flying&&flight?.map_id===hqMapId?flight.ms:null};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function changeGuildHq(pool,accountId,id,input,random=()=>randomInt(1,101)){
 const action=input?.action;
 if(!['travel','return','level_up','buy_upgrade','activate_buff','boss','dungeon'].includes(action))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const me=await actor(c,accountId,id,true);
  if(!me.guild_id)throw Error('guild_forbidden');
  let result={ok:true};
  if(['buy_upgrade','activate_buff','boss','dungeon'].includes(action)){
   if(!has(me,action==='boss'||action==='dungeon'?'boss':'kwatera'))throw Error('guild_forbidden');
   // Blokada gildii ustawia wydawanie i dzienne limity w kolejce.
   const {rows:[g]}=await c.query('SELECT guild_level,guild_points::text,quarters_points::text FROM guilds WHERE id=$1 FOR UPDATE',[me.guild_id]);
   const state=await hqState(c,me.guild_id);
   if(action==='buy_upgrade'){
    const upgrade=upgradeByKey.get(input.upgrade),level=state.levels[input.upgrade]??0;
    if(!upgrade)throw Error('invalid_request');
    if(input.expectedLevel!==level)throw Error('guild_level_conflict');
    if(level>=upgrade.costs.length)throw Error('guild_building_max');
    const cost=price(upgrade,level,state.levels);
    if(g.guild_level<cost.guildLevel)throw Error('hq_guild_level');
    if(BigInt(g.guild_points)<BigInt(cost.points)||BigInt(g.quarters_points)<BigInt(cost.quarters))throw Error('hq_points');
    await c.query('UPDATE guilds SET guild_points=guild_points-$2,quarters_points=quarters_points-$3 WHERE id=$1',[me.guild_id,cost.points,cost.quarters]);
    await c.query('INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,$2,1) ON CONFLICT(guild_id,key) DO UPDATE SET level=guild_hq_upgrades.level+1',[me.guild_id,upgrade.key]);
    await recordGuildActivity(c,me.guild_id,me.id,'hq_upgrade',{name:upgrade.name,level:level+1});
   }else if(action==='activate_buff'){
    const buff=hqBuffs[state.activeBuffs];
    if(!buff||input.expectedLevel!==state.activeBuffs)throw Error('guild_level_conflict');
    if(BigInt(g.quarters_points)<BigInt(buff.cost))throw Error('hq_points');
    await c.query('UPDATE guilds SET quarters_points=quarters_points-$2 WHERE id=$1',[me.guild_id,buff.cost]);
    await c.query('INSERT INTO guild_hq_buffs(guild_id,day,active) VALUES($1,'+warsawToday+',$2) ON CONFLICT(guild_id) DO UPDATE SET day=excluded.day,active=excluded.active',[me.guild_id,state.activeBuffs+1]);
   }else{
    const level=state.levels[action==='boss'?'challenge':'dungeon']??0;
    if(!level)throw Error('hq_locked');
    if(action in state.uses)throw Error('hq_used_today');
    let success,battleId=null;
    if(action==='dungeon')success=random()<=20*level;
    else{
     const {rows:members}=await c.query('SELECT m.character_id FROM guild_members m JOIN characters h ON h.id=m.character_id WHERE m.guild_id=$1 AND h.deleted_at IS NULL ORDER BY m.character_id',[me.guild_id]);
     const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
     if(!revision)throw Error('missing_content');
     const ids=members.map(m=>m.character_id);
     for(const characterId of ids)await settleSpiritJob(c,characterId);
     const squads=await squadParticipants(c,{attackerIds:ids,npcValue:ids.length,npcBase:guildBossBase,revisionId:revision.id,mode:'pvm'});
     const battle=await resolveRecordedDuel(c,{characterId:me.id,revisionId:revision.id,mode:'boss',presetParticipants:{player:squads.player,enemy:squads.enemy},skipReport:true});
     success=battle.outcome==='win';battleId=battle.battleId;
     const participants=await battleParticipants(c,{characterId:me.id,enemyName:'Boss gildyjny'});
     await deliverMail(c,{recipientId:me.id,senderLabel:'Raport',kind:'report',subject:'Boss gildyjny: '+(success?'wygrana':'porażka'),body:'Kliknij raport, aby zobaczyć przebieg walki.',action:battleAction(battle.battleId,participants,{role:'attack',result:success?'win':'loss'})});
    }
    await c.query('INSERT INTO guild_daily_uses(guild_id,day,kind,success) VALUES($1,'+warsawToday+',$2,$3)',[me.guild_id,action,success]);
    const reward=!success?null:action==='boss'?challengeReward(level):dungeonReward;
    if(reward&&action==='boss')await c.query('UPDATE guilds SET guild_points=guild_points+$2,zeni_balance=zeni_balance+$3 WHERE id=$1',[me.guild_id,reward.points,reward.zeni]);
    if(reward&&action==='dungeon')await c.query('UPDATE guilds SET quarters_points=quarters_points+$2,planet_points=planet_points+$3 WHERE id=$1',[me.guild_id,reward.quarters,reward.planet]);
    await recordGuildActivity(c,me.guild_id,me.id,'hq_'+action,{success});
    result={ok:true,success,reward,battleId};
   }
  }else if(action==='level_up'){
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
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
