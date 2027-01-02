import {conquestMapPrefix,isReservedConquestId} from '../battle/world-map-ids.mjs';
import {loadGuildRules,guildBuildingLevel} from '../content/guild-rules.mjs';
import {lockWorldGameplay} from '../battle/world-gameplay-lock.mjs';
import {hqEffects} from './guild-hq-rules.mjs';
import {findRunningWorldBattle} from '../battle/world-repository.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Planety do podboju. Pozycje x/y to procent panelu (według szkicu), value to wartość w Zeni wypłacana o 20:00 gildii, która kontroluje planetę.
// style: kolory grafiki planety (ikona w panelu i podłoże mapy 8×8). Zmiana listy wymaga zmiany kodu.
export const conquestPlanets=Object.freeze([
 {id:'potaufeu',name:'Potaufeu',value:6,x:0.22,y:0.08,kind:'lava',style:{base:'#c24f8f',accent:'#f0a7cf',dark:'#6b1f4a'}},
 {id:'kaio',name:'Planeta Kaiō',value:10,x:0.72,y:0.12,kind:'gas',style:{base:'#3fb9d6',accent:'#bdf1ff',dark:'#1c6d85',ring:true}},
 {id:'konatsu',name:'Konatsu',value:4,x:0.48,y:0.235,kind:'ice',style:{base:'#d98aa1',accent:'#ffd3de',dark:'#7a3347'}},
 {id:'yardrat',name:'Yardrat',value:8,x:0.82,y:0.31,kind:'desert',style:{base:'#d98a3a',accent:'#ffcf8a',dark:'#8a4a12'}},
 {id:'ziemia',name:'Ziemia',value:1,x:0.17,y:0.335,kind:'earth',style:{base:'#2f6fb5',accent:'#4fa24a',dark:'#123a66'}},
 {id:'sadala',name:'Sadala',value:1,x:0.55,y:0.425,kind:'desert',style:{base:'#b9854a',accent:'#d9b26f',dark:'#6b4423'}},
 {id:'cereal',name:'Cereal',value:5,x:0.2,y:0.53,kind:'earth',style:{base:'#4f9a5a',accent:'#9ad89f',dark:'#245a2c'}},
 {id:'arlia',name:'Arlia',value:3,x:0.8,y:0.525,kind:'desert',style:{base:'#c9a14b',accent:'#e8cf7f',dark:'#7a5a1d'}},
 {id:'kanassa',name:'Kanassa',value:2,x:0.45,y:0.625,kind:'ice',style:{base:'#6fc3c9',accent:'#b6ecef',dark:'#2b7a80'}},
 {id:'tufle',name:'Planeta Tuflów',value:9,x:0.17,y:0.735,kind:'gas',style:{base:'#5d6fa0',accent:'#a5b4e0',dark:'#2c3a66'}},
 {id:'namek',name:'Namek',value:7,x:0.78,y:0.715,kind:'earth',style:{base:'#3aa66b',accent:'#a6f0b6',dark:'#18613a'}},
 {id:'beerus',name:'Planeta Beerusa',value:10,x:0.38,y:0.82,kind:'gas',style:{base:'#7a4fd0',accent:'#d9b6ff',dark:'#3a1d78',ring:true}},
 {id:'vegeta',name:'Vegeta',value:9,x:0.83,y:0.875,kind:'lava',style:{base:'#9b3b2a',accent:'#d98b6a',dark:'#4a160f'}}
]);
const bySlug=new Map(conquestPlanets.map(p=>[p.id,p]));
export const planetMapId=slug=>conquestMapPrefix+slug;
export function planetSlugOfMap(mapId){
 if(!isReservedConquestId(mapId))return null;
 const slug=mapId.slice(conquestMapPrefix.length);
 return bySlug.has(slug)?slug:null;
}
export const planetLimit=1;
export const baseCapsuleLimit=2;
// Mapy 8×8 (kafelek 32 px) z obramowaniem o grubości jednego kafelka, które blokuje dalsze przejście. Nie ma portali: wejście i powrót tylko przez panel Ekonomia.
const SIZE=8*32;
const border=[[0,0,SIZE,32],[0,SIZE-32,SIZE,SIZE],[0,32,32,SIZE-32],[SIZE-32,32,SIZE,SIZE-32]];
export const planetSpawn=Object.freeze({x:SIZE/2,y:SIZE/2});
// Kilka punktów wokół środka, żeby wysłani razem członkowie nie stali dokładnie w jednym miejscu.
const spread=[[0,0],[-40,0],[40,0],[0,-40],[0,40],[-40,-40],[40,40],[-40,40],[40,-40]];
export function planetMaps(){
 return conquestPlanets.map(p=>({
  map:{id:planetMapId(p.id),name:p.name,art:'assets/world/planets/'+p.id+'.png',sizeX:8,sizeY:8,spawn:{...planetSpawn},blocked:[],portals:[],npc:[],scenery:[]},
  geometry:{width:SIZE,height:SIZE,blocked:border.map(r=>[...r]),complete:true}
 }));
}
// Czas: wspólny reset trybu gotowości co drugi dzień (parzysty dzień epoki) o 20:00 czasu polskiego; wypłata planet codziennie o 20:00.
const zone='Europe/Warsaw';
const warsawFormat=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
const parts=t=>Object.fromEntries(warsawFormat.formatToParts(new Date(t)).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
function warsawInstant(year,month,day,hour){
 for(const offset of [1,2]){const t=Date.UTC(year,month-1,day,hour-offset);if(parts(t).hour===hour)return t;}
 return Date.UTC(year,month-1,day,hour-1);
}
export function lastTeleportReset(now=Date.now()){
 const p=parts(now);
 for(let back=0;back<4;back++){
  const day=new Date(Date.UTC(p.year,p.month-1,p.day-back));
  if(Math.floor(day.getTime()/86400000)%2!==0)continue;
  const t=warsawInstant(day.getUTCFullYear(),day.getUTCMonth()+1,day.getUTCDate(),20);
  if(t<=now)return t;
 }
 return now;
}
// Ostatnia wypłata, czyli ostatnie 20:00 czasu polskiego, które już minęło.
export function lastPayout(now=Date.now()){
 const p=parts(now);
 const today=warsawInstant(p.year,p.month,p.day,20);
 if(today<=now)return today;
 const prev=new Date(Date.UTC(p.year,p.month-1,p.day-1));
 return warsawInstant(prev.getUTCFullYear(),prev.getUTCMonth()+1,prev.getUTCDate(),20);
}
export function nextPayout(now=Date.now()){
 const p=parts(now);
 const today=warsawInstant(p.year,p.month,p.day,20);
 if(today>now)return today;
 const next=new Date(Date.UTC(p.year,p.month-1,p.day+1));
 return warsawInstant(next.getUTCFullYear(),next.getUTCMonth()+1,next.getUTCDate(),20);
}
export async function actor(c,accountId,id,lock=false){
 if(typeof id!=='string'||!uuid.test(id))throw Error('not_found');
 const {rows:[me]}=await c.query('SELECT c.id,c.name,m.guild_id,m.permissions,g.leader_id,g.tag,g.buildings FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2 AND c.deleted_at IS NULL'+(lock?' FOR UPDATE OF c':''),[id.toLowerCase(),accountId]);
 if(!me)throw Error('not_found');
 return me;
}
const canTeleport=me=>me.leader_id===me.id||(me.permissions??[]).includes('teleport');
export const canTeleportRight=canTeleport;
async function capsuleLimit(c,me){
 const rules=await loadGuildRules(c);
 return baseCapsuleLimit+Math.floor(guildBuildingLevel(me.buildings,'capsule')*(rules.buildings.capsule?.bonus??1));
}
// Ulepszenia kwatery gildii potrzebne przy planetach (Podróże planetarne, Kosmiczny Patrol, Obrońca).
export async function guildHqEffects(c,guildId){
 const {rows}=await c.query('SELECT key,level FROM guild_hq_upgrades WHERE guild_id=$1',[guildId]);
 return hqEffects(Object.fromEntries(rows.map(r=>[r.key,r.level])));
}
export async function guildTeleportView(pool,accountId,id){
 const me=await actor(pool,accountId,id);
 if(!me.guild_id)return {guild:null};
 const now=Date.now(),reset=lastTeleportReset(now);
 const {rows:present}=await pool.query('SELECT p.planet_id,c.id,c.name,g.tag,m.guild_id FROM planet_presence p JOIN characters c ON c.id=p.character_id LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.deleted_at IS NULL ORDER BY c.level DESC,lower(c.name),c.id');
 const occupants={};
 for(const row of present)(occupants[row.planet_id]??=[]).push({id:row.id,name:row.name,tag:row.tag??null,mine:row.guild_id===me.guild_id});
 const {rows:ready}=await pool.query('SELECT c.id,c.name,c.level,p.planet_id FROM guild_members m JOIN characters c ON c.id=m.character_id JOIN guild_teleport_ready r ON r.character_id=c.id LEFT JOIN planet_presence p ON p.character_id=c.id WHERE m.guild_id=$1 AND r.activated_at>$2 AND c.deleted_at IS NULL ORDER BY c.level DESC,lower(c.name),c.id',[me.guild_id,new Date(reset)]);
 const {rows:controls}=await pool.query("SELECT pc.planet_id,pc.guild_id,g.tag,(SELECT sha256 FROM guild_images i WHERE i.guild_id=g.id AND i.kind='logo') AS logo FROM planet_control pc JOIN guilds g ON g.id=pc.guild_id");
 const control=new Map(controls.map(r=>[r.planet_id,r]));
 const mine=ready.some(r=>r.id===me.id),effects=await guildHqEffects(pool,me.guild_id);
 return {
  guild:{tag:me.tag??null},canTeleport:canTeleport(me),ready:mine,voyages:effects.voyages>0,
  limit:await capsuleLimit(pool,me),planetLimit:planetLimit+effects.extraPlanets,planetsOwned:controls.filter(r=>r.guild_id===me.guild_id).length,
  nextReset:new Date(reset+2*86400000).toISOString(),payoutAt:new Date(nextPayout(now)).toISOString(),
  planets:conquestPlanets.map(p=>({id:p.id,name:p.name,value:p.value,x:p.x,y:p.y,style:p.style,controller:control.has(p.id)?{tag:control.get(p.id).tag,logo:control.get(p.id).logo??null,mine:control.get(p.id).guild_id===me.guild_id}:null,occupants:(occupants[p.id]??[]).length,mine:(occupants[p.id]??[]).filter(o=>o.mine).length,attackable:(occupants[p.id]??[]).some(o=>o.mine)&&control.get(p.id)?.guild_id!==me.guild_id})),
  occupants,
  candidates:ready.map(r=>({id:r.id,name:r.name,level:r.level,tag:me.tag??null,planetId:r.planet_id??null}))
 };
}
async function moveTo(c,characterId,mapId,x,y){
 await c.query('DELETE FROM character_travel WHERE character_id=$1',[characterId]);
 await c.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4,position_at=clock_timestamp(),updated_at=clock_timestamp(),encounter_zone=NULL WHERE character_id=$1',[characterId,mapId,x,y]);
}
export async function changeGuildTeleport(pool,accountId,id,input){
 const action=input?.action;
 if(!['ready','send','recall'].includes(action))throw Error('invalid_request');
 if(action==='ready'&&typeof input.on!=='boolean')throw Error('invalid_request');
 if(action==='send'&&(typeof input.planetId!=='string'||!Array.isArray(input.characterIds)||!input.characterIds.length||input.characterIds.length>60||input.characterIds.some(x=>typeof x!=='string'||!uuid.test(x))))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  // Wysłanie i odwołanie blokują wywołującego razem z resztą postaci, jednym zapytaniem w kolejności id (bez zakleszczeń).
  let me=await actor(c,accountId,id,action==='ready');
  if(!me.guild_id)throw Error('guild_forbidden');
  let result={ok:true};
  // Po zablokowaniu postaci czytamy wywołującego jeszcze raz: w międzyczasie mógł stracić gildię albo prawo „Teleportacja”.
  const recheck=async()=>{const guildId=me.guild_id;me=await actor(c,accountId,id);if(me.guild_id!==guildId||!canTeleport(me))throw Error('guild_forbidden');};
  if(action==='ready'){
   if(input.on)await c.query('INSERT INTO guild_teleport_ready(character_id,activated_at) VALUES($1,now()) ON CONFLICT(character_id) DO UPDATE SET activated_at=now()',[me.id]);
   else await c.query('DELETE FROM guild_teleport_ready WHERE character_id=$1',[me.id]);
  }else{
   if(!canTeleport(me))throw Error('guild_forbidden');
   await lockWorldGameplay(c);
   if(action==='send'){
    const planet=bySlug.get(input.planetId);
    if(!planet)throw Error('planet_unknown');
    // Bez ulepszenia kwatery „Podróże planetarne” nie wysyłamy nikogo na planety.
    if(!(await guildHqEffects(c,me.guild_id)).voyages)throw Error('hq_voyages');
    const ids=[...new Set(input.characterIds.map(x=>x.toLowerCase()))];
    if(ids.length>await capsuleLimit(c,me))throw Error('teleport_limit');
    const reset=new Date(lastTeleportReset());
    await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[me.id,...ids]]);
    await recheck();
    const {rows:eligible}=await c.query('SELECT c.id FROM guild_members m JOIN characters c ON c.id=m.character_id JOIN guild_teleport_ready r ON r.character_id=c.id WHERE m.guild_id=$1 AND c.id=ANY($2::uuid[]) AND r.activated_at>$3 AND c.deleted_at IS NULL ORDER BY c.id FOR UPDATE OF c',[me.guild_id,ids,reset]);
    if(eligible.length!==ids.length)throw Error('teleport_not_ready');
    const moved=[],skipped=[];
    for(const [index,characterId] of ids.entries()){
     const {rows:[here]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1 FOR UPDATE',[characterId]);
     if(!here||here.map_id==='kwatera'||!Number.isFinite(here.position_x)||!Number.isFinite(here.position_y)){skipped.push(characterId);continue;}
     // Walczący (poza planetą) wysyła cień: walczy w podbojach, a postać zostaje w walce. Po jej końcu przenosi ją trigger z migracji 211.
     const shadow=planetSlugOfMap(here.map_id)===null&&!!await findRunningWorldBattle(c,characterId);
     // Miejsce, do którego postać wróci, zapamiętujemy tylko przy pierwszym wysłaniu; przesunięcie z planety na planetę go nie nadpisuje.
     await c.query('INSERT INTO planet_presence(character_id,planet_id,guild_id,origin_map_id,origin_x,origin_y,shadow) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(character_id) DO UPDATE SET planet_id=EXCLUDED.planet_id,guild_id=EXCLUDED.guild_id,shadow=EXCLUDED.shadow,sent_at=now()',[characterId,planet.id,me.guild_id,here.map_id,here.position_x,here.position_y,shadow]);
     const [dx,dy]=spread[index%spread.length];
     if(!shadow)await moveTo(c,characterId,planetMapId(planet.id),planetSpawn.x+dx,planetSpawn.y+dy);
     moved.push(characterId);
    }
    result={ok:true,moved,skipped};
   }else{
    // Cień znika od razu, a postać zostaje w swojej walce; reszta wraca tam, skąd ją wysłano, bez przerywania zajęć.
    // Postacie blokujemy przed odczytem, żeby koniec walki (i wejście cienia na planetę) nie wbił się w środek odwołania.
    await c.query('SELECT id FROM characters WHERE id=$1 OR id IN (SELECT character_id FROM planet_presence WHERE guild_id=$2) ORDER BY id FOR UPDATE',[me.id,me.guild_id]);
    await recheck();
    const {rows}=await c.query('SELECT character_id,origin_map_id,origin_x,origin_y,shadow FROM planet_presence WHERE guild_id=$1 ORDER BY character_id FOR UPDATE',[me.guild_id]);
    const moved=[];
    for(const row of rows){
     if(!row.shadow)await moveTo(c,row.character_id,row.origin_map_id,row.origin_x,row.origin_y);
     await c.query('DELETE FROM planet_presence WHERE character_id=$1',[row.character_id]);
     moved.push(row.character_id);
    }
    result={ok:true,moved};
   }
  }
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
