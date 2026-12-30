// Stan zwykłych World Bossów trzyma serwer: mapa, ścieżka, walczący i odrodzenie. Jeden boss, jedna walka naraz.
import {validateWorldStep} from './world-movement.mjs';
import {builtInMaps} from '../character/built-in-maps.mjs';
import {bossPosition,bossSpeed,bossTouchRadius} from '../client/world-boss-path.mjs';
import {essenceTiers,validateWorldBosses} from '../content/world-boss-rules.mjs';
import {stackedBonus,sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {publishedRevisionId} from '../content/content-cache.mjs';
import {chanceWords} from '../content/chance-words.mjs';

// Zapas na opóźnienie między ekranem a serwerem (gracz mógł już zrobić krok dalej).
const touchSlack=48;
const excludedMaps=()=>new Set(['kwatera',...builtInMaps().map(e=>e.map.id)]);

export async function loadBossRules(c,revisionId=null){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE d.kind='combat_rules' AND d.definition_id='world_bosses' AND "+(revisionId?'r.id=$1':"r.status='published'"),revisionId?[revisionId]:[]);
 return row?validateWorldBosses(row.data):null;
}
// Mapy dostępne dla graczy: z zatwierdzoną geometrią, bez kwatery i planet podboju; boss może mieć węższą listę.
export async function eligibleMaps(c,catalog){
 const excluded=excludedMaps(),out=[];
 for(const map of await catalog.loadMaps(c)){
  if(excluded.has(map.id))continue;
  const geometry=await catalog.loadGeometry(c,map.id);
  if(geometry?.complete===true)out.push({id:map.id,map,geometry});
 }
 return out;
}
const free=(g,a,b)=>{try{validateWorldStep(g,a,b,10000);return true;}catch{return false;}};
// Spacer zaczynamy od portalu albo stanowiska z mobami, żeby boss był na pewno w miejscu, do którego da się dojść.
export function makeBossPath({map,geometry},length,random=Math.random){
 const starts=[...map.portals??[],map.mobs,map.boss,...map.npc??[]].filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>({x:Math.round(p.x),y:Math.round(p.y)})).filter(p=>free(geometry,p,p));
 for(let i=0;i<200&&!starts.length;i++){const p={x:Math.floor(random()*geometry.width),y:Math.floor(random()*geometry.height)};if(free(geometry,p,p))starts.push(p);}
 if(!starts.length)return null;
 let current=starts[Math.floor(random()*starts.length)],heading=random()*Math.PI*2,walked=0;
 const path=[current];
 for(let tries=0;tries<6000&&walked<length;tries++){
  const angle=heading+(random()-.5)*2,step=40+random()*120;
  const next={x:Math.round(current.x+Math.cos(angle)*step),y:Math.round(current.y+Math.sin(angle)*step)};
  if(next.x<16||next.y<16||next.x>geometry.width-16||next.y>geometry.height-16||!free(geometry,current,next)){heading=random()*Math.PI*2;continue;}
  walked+=Math.hypot(next.x-current.x,next.y-current.y);heading=angle;current=next;path.push(current);
 }
 // Pierwsze odcinki pomijamy, żeby boss nie pojawiał się w samym portalu.
 return path.slice(Math.min(4,path.length-1)).map(p=>[p.x,p.y]);
}
const selectState="SELECT s.boss_id,s.map_id,s.path,s.since,s.available_at,s.battle_id,(b.status='running' AND h.deleted_at IS NULL) AS fighting FROM world_boss_state s LEFT JOIN active_world_battles b ON b.id=s.battle_id LEFT JOIN characters h ON h.id=b.character_id";
// Tylko czas i koniec walki: listę map czytamy dopiero, gdy boss ma się przenieść (odczyt jest co pół sekundy).
// Zmiana listy map działa od najbliższych przenosin.
function due(row,roamMs,now){
 if(!row)return true;
 if(row.fighting)return false;
 if(row.battle_id)return true;
 return Number(row.available_at)<=now&&now>=Number(row.since)+roamMs;
}
// Leniwie: przenosiny i odrodzenie liczymy przy odczycie, więc czas biegnie także bez graczy.
export async function advanceWorldBosses(pool,catalog,{now=Date.now(),random=Math.random}={}){
 const rules=await loadBossRules(pool);
 if(!rules?.bosses.length)return [];
 const roamMs=rules.roamMinutes*60000;
 let maps=null;
 const read=async()=>new Map((await pool.query(selectState)).rows.map(r=>[r.boss_id,r]));
 let states=await read(),changed=false;
 for(const boss of rules.bosses){
  if(!due(states.get(boss.id),roamMs,now))continue;
  maps??=await eligibleMaps(pool,catalog);
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   await c.query('INSERT INTO world_boss_state(boss_id) VALUES($1) ON CONFLICT DO NOTHING',[boss.id]);
   await c.query('SELECT 1 FROM world_boss_state WHERE boss_id=$1 FOR UPDATE',[boss.id]);
   const {rows:[row]}=await c.query(selectState+' WHERE s.boss_id=$1',[boss.id]);
   if(due(row,roamMs,now)){
    const allowed=maps.filter(m=>!boss.maps.length||boss.maps.includes(m.id));
    const others=allowed.filter(m=>m.id!==row.map_id);
    const choices=others.length?others:allowed;
    const target=Number(row.available_at)>now?null:choices[Math.floor(random()*choices.length)];
    const path=target?makeBossPath(target,roamMs/1000*bossSpeed,random):null;
    await c.query('UPDATE world_boss_state SET battle_id=NULL,map_id=$2,path=$3::jsonb,since=$4 WHERE boss_id=$1',[boss.id,path?target.id:null,path?JSON.stringify(path):null,now]);
    changed=true;
   }
   await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 if(changed)states=await read();
 return rules.bosses.flatMap(boss=>{
  const s=states.get(boss.id);
  if(!s?.map_id||s.fighting||Number(s.available_at)>now)return [];
  return [{id:boss.id,name:boss.name,image:boss.image,mapId:s.map_id,path:s.path,since:Number(s.since)}];
 });
}
export async function bossCooldowns(c,characterId,now=Date.now()){
 const {rows}=await c.query('SELECT boss_id,until FROM world_boss_cooldowns WHERE character_id=$1 AND until>$2',[characterId,now]);
 return new Map(rows.map(r=>[r.boss_id,Number(r.until)-now]));
}
// Start walki w transakcji gracza: blokada wiersza bossa sprawia, że wygrywa tylko pierwszy.
export async function claimWorldBoss(c,{bossId,characterId,revisionId,now=Date.now()}){
 const rules=await loadBossRules(c,revisionId),boss=rules?.bosses.find(b=>b.id===bossId);
 if(!boss)throw Error('invalid_encounter');
 await c.query('SELECT 1 FROM world_boss_state WHERE boss_id=$1 FOR UPDATE',[bossId]);
 const {rows:[s]}=await c.query(selectState+' WHERE s.boss_id=$1',[bossId]);
 if(s?.fighting)throw Error('world_boss_busy');
 if(!s?.map_id||Number(s.available_at)>now||now>=Number(s.since)+rules.roamMinutes*60000)throw Error('world_boss_gone');
 if((await bossCooldowns(c,characterId,now)).has(bossId))throw Error('world_boss_cooldown');
 const {rows:[at]}=await c.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1',[characterId]);
 const point=bossPosition(s.path,Number(s.since),now);
 if(!at||at.map_id!==s.map_id||!(Math.hypot(at.position_x-point.x,at.position_y-point.y)<=bossTouchRadius+touchSlack))throw Error('encounter_access_denied');
 return {boss,rules};
}
export const attachWorldBossBattle=(c,bossId,battleId)=>c.query('UPDATE world_boss_state SET battle_id=$2 WHERE boss_id=$1',[bossId,battleId]);
// Wygrana: boss znika dla wszystkich do odrodzenia. Przegrana: wraca na mapę, przegrany chwilę czeka.
export async function releaseWorldBoss(c,worldBoss,{characterId,battleId,win,now=Date.now()}){
 const {rowCount}=await c.query(win
  ?'UPDATE world_boss_state SET battle_id=NULL,map_id=NULL,path=NULL,since=0,available_at=$3 WHERE boss_id=$1 AND battle_id=$2'
  :'UPDATE world_boss_state SET battle_id=NULL,since=$3 WHERE boss_id=$1 AND battle_id=$2',[worldBoss.id,battleId,win?now+worldBoss.respawnMinutes*60000:now]);
 if(rowCount&&!win&&worldBoss.lossCooldownSeconds>0)await c.query('INSERT INTO world_boss_cooldowns(boss_id,character_id,until) VALUES($1,$2,$3) ON CONFLICT(boss_id,character_id) DO UPDATE SET until=excluded.until',[worldBoss.id,characterId,now+worldBoss.lossCooldownSeconds*1000]);
}
// Boss to atakujący ze statystykami i bonusami PvM powiększonymi o strengthPct. Bije tylko zwykłymi atakami.
export function worldBossStats(snapshot,hero,strengthPct,raceKey){
 const m=1+strengthPct/100,b=snapshot.bonuses,a=snapshot.attributes;
 const gear=(...keys)=>sumEquipment(snapshot.equipment,keys);
 const capped=(n,max)=>Math.min(max,Math.max(0,n*m));
 return {
  strength:a.strength*m,speed:hero.speed*m,endurance:a.endurance*m,intelligence:a.intelligence*m,ki:a.ki*m,
  attack:(hero.attack+hero.attackMax)/2*m*(1+Math.max(0,gear('averageDamagePct'))*m/100),
  defense:snapshot.armor*m,hp:Math.max(1,hero.maxHp*m),
  attackSpeedPct:Math.max(0,hero.attackSpeedPct*m),
  critChance:capped(b.critChance,100),critDamage:b.critDamage*m,armorPenetration:capped(b.armorPenetration,100),
  criticalDamageReduction:capped(b.criticalDamageReduction,100),stunResistancePct:capped(b.stunResistance,100),
  techniqueReductionPct:capped(stackedBonus(snapshot.equipment,'techniqueReductionPct'),90),
  // Redukcja obrażeń gracza działa u bossa przeciw jego rasie.
  ...(raceKey?{['raceReduction_'+raceKey]:capped(stackedBonus(snapshot.equipment,'damageReductionPct'),90)}:{})
 };
}
export function rollEssenceQuality(chances,random=Math.random){
 let best='common';
 for(const tier of essenceTiers)if(random()*100<chances[tier])best=tier;
 return best;
}
// lootRolls losowań z wagami; ten sam przedmiot może wypaść kilka razy.
export function rollBossLoot(rows,rolls,random=Math.random){
 const total=rows.reduce((n,r)=>n+r.weight,0),out=[];
 if(!total)return out;
 for(let i=0;i<rolls;i++){
  let left=random()*total;
  const row=rows.find(r=>(left-=r.weight)<0)??rows.at(-1);
  out.push({itemId:row.itemId,quantity:row.quantity});
 }
 return out;
}

// Strona World Bossów: gdzie kto jest, kiedy wróci i co z niego wypada.
export async function worldBossBoard(pool,catalog,{now=Date.now()}={}){
 await advanceWorldBosses(pool,catalog,{now});
 const rules=await loadBossRules(pool);
 if(!rules?.bosses.length)return {bosses:[]};
 const names=new Map((await catalog.loadMaps(pool)).map(m=>[m.id,m.name??m.id]));
 const states=new Map((await pool.query(selectState)).rows.map(r=>[r.boss_id,r]));
 const ids=[...new Set(rules.bosses.flatMap(b=>[b.essence,...b.loot.map(r=>r.itemId)]))];
 const items=new Map((await pool.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=ANY($1::text[])",[ids])).rows.map(r=>[r.definition_id,r.data]));
 const item=id=>({id,name:items.get(id)?.name??id,image:items.get(id)?.image??null});
 const word=await chanceWords(pool,await publishedRevisionId(pool));
 return {bosses:rules.bosses.map(boss=>{
  const s=states.get(boss.id),respawnMs=Math.max(0,Number(s?.available_at??0)-now),mapId=respawnMs?null:s?.map_id??null;
  const total=boss.loot.reduce((n,r)=>n+r.weight,0);
  return {id:boss.id,name:boss.name,image:boss.image,level:boss.level??1,respawnMs,mapId,mapName:mapId?names.get(mapId)??mapId:null,fighting:!!s?.fighting,
   essence:{...item(boss.essence),base:items.get(boss.essence)?.base??{}},
   lootRolls:rules.lootRolls,loot:boss.loot.map(r=>({...item(r.itemId),quantity:r.quantity,word:word(100*(1-(1-boss.loot.reduce((n,x)=>n+(x.itemId===r.itemId?x.weight:0),0)/total)**rules.lootRolls),r.itemId,'worldboss:'+boss.id)}))};
 })};
}
export function worldBossHandler(auth,pool,catalog){
 return async(req,path)=>{
  const m=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/world-bosses$/i.exec(path);
  if(!m)return null;
  if(req.method!=='GET')return {status:405,body:{error:'method_not_allowed'},headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return {status:401,body:{error:'unauthorized'}};
  const {rowCount}=await pool.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL',[m[1],account.id]);
  return rowCount?{status:200,body:await worldBossBoard(pool,catalog)}:{status:404,body:{error:'not_found'}};
 };
}
