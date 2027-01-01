import {effectsAt,loadEffects} from '../character/dragon-shop.mjs';
import {pvpDrops} from '../../dist/domain/pvp-sources.js';
import {highTowerDungeon,manualHighTowerDungeonId,hasDungeonCatalog,dungeonEntriesRemaining} from './high-tower-dungeon.mjs';
import {loadHighTowerRules} from '../content/high-tower-rules.mjs';
import {projectWorldVisual} from './world-visual.mjs';
import {loadEnemyStatRules,enemyStats} from './enemy-stats.mjs';
import {bossAvailability} from './boss-availability.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {playerLootBonuses,mobSmithDropPct} from './world-rewards.mjs';
import {effectiveDropChance} from '../../dist/domain/loot.js';
import {chanceWords} from '../content/chance-words.mjs';
import {ownValue} from '../../dist/domain/own.js';
// Skala NPC z kreatora (scalePct 25–400 %) jak npcSize w main: 34×49 px (26 px szerokości przy wycinku z arkusza).
const npcScale=(p,kind)=>{
 const pct=Number(p.scalePct);
 if(kind!=='npc'||!Number.isFinite(pct)||pct<=0)return {};
 const f=Math.min(400,Math.max(25,Math.round(pct)))/100;
 return {width:(Array.isArray(p.source)&&p.source.length===4?26:34)*f,height:49*f,rotation:Number.isFinite(p.rotation)?p.rotation:0};
};
// Opisy bossów z main (baseBossTypes), gdy treść nie ma własnego opisu.
const legacyBossDescriptions={'centralforest:boss':'Najpotężniejszy wojownik z wszystkich Leśnych Wojowników!','forestedge:boss':'Po pierwszym spadku do połowy HP Strażnik wyprowadza cios za 300% obrażeń. Co 3 sekundy odzyskuje 2 000 HP.'};
// Podgląd przeciwnika jak w main (🔍 statystyki, ⓘ możliwy drop): te same reguły statystyk
// i te same tabele łupu co przy nagradzaniu walki (bez ukrytej tabeli).
const lootKeys=(mapId,name)=>['common',...(['forest','mountain'].includes(mapId)?['forest']:[]),...(mapId==='centralForest'&&name==='Leśny Wojownik'?['central_warrior']:[]),...(mapId==='mountainLake'?['mountain_lake']:[]),...(mapId==='highTowerForest'?['red_ribbon']:[])];
async function encounterPreview(c,mapId,enemies,player){
 const result=new Map();
 if(!enemies.length)return result;
 const {rows}=await c.query("SELECT d.kind,d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND ((d.kind='loot_table' AND d.definition_id LIKE 'world\\_%'))");
 const {rows:[rev]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 let rules=null;
 try{rules=rev?await loadEnemyStatRules(c,rev.id):null;}catch(error){console.error('mob_preview_failed',error.message);}
 const tables=Object.fromEntries(rows.filter(r=>r.kind==='loot_table').map(r=>[r.definition_id.slice(6),r.data]));
 const lootRows=new Map();
 for(const e of enemies){
  const d=e.data??{};
  let stats=null;
  try{if(rules)stats=enemyStats(rules,e.mode,e.mode==='mob'&&mapId==='kwatera'&&player?player.level:d.level,e.mode==='mob'?d.combat:d.stats,mapId);}catch{stats=null;}
  const drops=(e.mode==='boss'?d.drops??[]:d.drops??lootKeys(mapId,e.name).flatMap(k=>(tables[k]?.rows??[]).map(r=>k==='common'?{...r,source:'common:world'}:r))).filter(row=>row&&typeof row.itemId==='string'&&Number(row.chancePct)>0);
  if(e.mode==='mob')drops.push(...pvpDrops(mapId,e.id,d.level,player?.bonuses).map(r=>({...r,adjustedPvp:true})));
  lootRows.set(e.id,drops);
  // Poziom z bonusem gildii (mapMobLevel w main); statystyki liczone z poziomu bazowego.
  result.set(e.id,{...(e.mode==='mob'&&player&&d.level?{level:mapId==='kwatera'?player.level:d.level+player.mobLevel}:{}),...(stats?{stats:Object.fromEntries(['strength','speed','endurance','intelligence','ki','attack','defense','hp'].map(k=>[k,Math.round(Number(stats[k])||0)]))}:{})});
 }
 const ids=[...new Set([...lootRows.values()].flat().map(r=>r.itemId))];
 const items=ids.length?new Map((await c.query("SELECT d.definition_id,d.data->>'name' AS name,d.data->>'image' AS image FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=ANY($1::text[])",[ids])).rows.map(r=>[r.definition_id,r])):new Map();
 // Szanse mobów z bonusami postaci, jak formatDropChance w main.
 const chance=r=>!r.adjustedPvp&&player?effectiveDropChance(r.smithBonus?Math.min(100,Number(r.chancePct)+player.smithPct):Number(r.chancePct),player.bonuses):Number(r.chancePct);
 // Gracz dostaje słowo, nigdy procent.
 const word=await chanceWords(c,rev?.id);
 for(const [id,drops] of lootRows)result.get(id).drops=drops.map(r=>({itemId:r.itemId,name:items.get(r.itemId)?.name??r.itemId,image:items.get(r.itemId)?.image??null,quantity:Number(r.quantity)||1,word:word(chance(r),r.itemId,'enemy:'+id,r.source)}));
 return result;
}
async function mobPreviewPlayer(c,characterId){
 const {rows:[rev]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 if(!rev)return null;
 await c.query('SAVEPOINT mob_preview');
 try{
  const p=await loadPlayerSnapshot(c,characterId,rev.id);
  const now=Date.now(),buff=effectsAt(await loadEffects(c,characterId,now),now);
  return {equipment:p.equipment,spirit:p.spirit,level:p.character.level,mobLevel:p.guild.mobLevel??0,bonuses:playerLootBonuses(p,buff),smithPct:await mobSmithDropPct(c,characterId,rev.id,p.equipment)};
 }catch(error){await c.query('ROLLBACK TO SAVEPOINT mob_preview');console.error('mob_preview_failed',error.message);return null;}
}
// Read-only public map metadata for the owned character's current map.
export function worldMapHandler(auth,pool,loadMap,movement=null){
 return async(req,path)=>{
  const m=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/world-map$/i.exec(path);if(!m)return null;
  const reply=(status,body)=>({status,body});
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;if(!account)return reply(401,{error:'unauthorized'});
  const c=await pool.connect();
  try{
   await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const {rows:[loc]}=await c.query('SELECT l.map_id FROM characters h LEFT JOIN character_world_location l ON l.character_id=h.id WHERE h.id=$1 AND h.account_id=$2',[m[1],account.id]);
   if(!loc){await c.query('ROLLBACK');return reply(404,{error:'not_found'});}
   // Mapa i cele portali z jednego odczytu katalogu.
   const mapById=loadMap.open?await loadMap.open(c):loadMap;
   const map=loc.map_id?await mapById(c,loc.map_id):null;
   if(!map){await c.query('COMMIT');return reply(200,{map:null});}
   const {rows:enemies}=await c.query("SELECT d.definition_id AS id,d.data->>'name' AS name,d.data->>'mode' AS mode,d.data->'level' AS level,d.data->'variant' AS variant,d.data AS data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='enemy' AND d.data->>'mapId'=$1 ORDER BY d.definition_id",[map.id]);
   const portals=[];
   for(const p of map.portals??[]){
    // Nazwa celu jak w main: „Naciśnij E, aby przejść do: <mapa>”.
    const target=typeof p.to==='string'?await mapById(c,p.to):null;
    portals.push({id:p.portalId||('xy:'+p.x+':'+p.y),to:p.to,x:p.x,y:p.y,...(typeof p.label==='string'&&p.label?{label:p.label}:{}),...(typeof target?.name==='string'&&target.name?{toName:target.name}:{})});
   }
   const encounters=enemies.filter(e=>{const marker=e.mode==='boss'?map.boss:e.mode==='mob'?map.mobs:null;return marker&&(!marker.encounterIds||marker.encounterIds.includes(e.id));});
   const binding=map.mobs?.encounterIds;
   const mobVariants=encounters.filter(e=>e.mode==='mob').sort((a,b)=>binding?binding.indexOf(a.id)-binding.indexOf(b.id):a.variant-b.variant);
   const player=encounters.length?await mobPreviewPlayer(c,m[1]):null;
   const preview=await encounterPreview(c,map.id,[...mobVariants,...encounters.filter(e=>e.mode!=='mob')],player);
   const displayed=[...mobVariants,...encounters.filter(e=>e.mode!=='mob')].map(({id,name,mode,level,data})=>({id,name,mode,...(Number.isSafeInteger(level)&&level>0?{level}:{}),...(preview.get(id)??{}),...(mode==='boss'?{description:typeof data?.description==='string'&&data.description?data.description:ownValue(legacyBossDescriptions,id)??''}:{})}));
   const bosses=displayed.filter(e=>e.mode==='boss');
   if(bosses.length){
    const {rows:[rev]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
    for(const e of bosses){await c.query('SAVEPOINT boss_availability');try{e.availability=await bossAvailability(c,{characterId:m[1],bossId:e.id,revisionId:rev.id,equipment:player?.equipment});}catch{await c.query('ROLLBACK TO SAVEPOINT boss_availability');}}
   }
   if(map.id===highTowerDungeon.mapId&&map.dungeon&&await hasDungeonCatalog(c)){
    const availability={mode:highTowerDungeon.mode,requiredLevel:(await loadHighTowerRules(c)).requiredLevel,...await dungeonEntriesRemaining(c,m[1],null,player??undefined)};
    displayed.push({id:manualHighTowerDungeonId,name:highTowerDungeon.name+' (ręcznie)',...availability},{id:highTowerDungeon.id,name:highTowerDungeon.name+' (automatycznie)',...availability});
   }
   let movementPolicy=null;
   if(movement){const rules=await movement.loadMovementRules(c),pct=await movement.loadMoveSpeedPct(c,m[1]);const pixelsPerSecond=rules.basePixelsPerSecond*(1+pct/100);if(!Number.isFinite(pixelsPerSecond)||pixelsPerSecond<=0)throw Error('invalid_movement_speed');movementPolicy={pixelsPerSecond,maxElapsedMs:movement.maxElapsedMs,...(movement.tapMs?{tapMs:movement.tapMs}:{})};}
   const safeArt=value=>typeof value==='string'&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(value)?value:null;
   const marker=(p,kind)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<map.sizeX*32&&p.y<map.sizeY*32?{kind,x:p.x,y:p.y,label:String(p.label??''),art:safeArt(p.art),...(p.hidden===true&&!p.art?{hidden:true}:{}),...(p.width>0&&p.height>0&&p.width<=3200&&p.height<=3200?{width:p.width,height:p.height,rotation:Number.isFinite(p.rotation)?p.rotation:0}:npcScale(p,kind)),...(Number.isFinite(p.offsetY)?{offsetY:p.offsetY}:{}),questId:typeof p.questId==='string'?p.questId:null,...(kind==='npc'&&typeof p.traderId==='string'?{traderId:p.traderId}:{}),...(kind==='npc'&&typeof p.smithId==='string'?{smithId:p.smithId}:{}),...(kind==='npc'&&typeof p.hunterId==='string'?{hunterId:p.hunterId}:{}),...(kind==='npc'&&typeof p.keeperId==='string'?{keeperId:p.keeperId}:{}),...(kind==='npc'&&p.fisher===true?{fisher:true}:{}),...(kind==='npc'&&typeof p.elderKai==='string'?{elderKai:p.elderKai}:{}),...(kind==='npc'&&typeof p.markTraderId==='string'?{markTraderId:p.markTraderId}:{}),...(kind==='mob'&&p.interactionBounds?{interactionBounds:p.interactionBounds}:{}),...(Array.isArray(p.source)&&p.source.length===4&&p.source.every(Number.isFinite)?{source:p.source}:{})}:null;
   const markers=[...(map.npc??[]).map(p=>marker(p,'npc')),marker(map.mobs,'mob'),marker(map.boss,'boss'),marker(map.dungeon,'dungeon'),...(map.fishing??[]).map(p=>marker(p,'fishing'))].filter(Boolean);
   const visual=projectWorldVisual(map);
   const result={art:safeArt(map.art),markers,...visual,movementPolicy,...(map.geometry?.complete===true?{geometry:{width:map.geometry.width,height:map.geometry.height,blocked:map.geometry.blocked,polygons:map.geometry.polygons,circles:map.geometry.circles,terrace:map.geometry.terrace}}:{}),id:map.id,name:map.name,width:map.sizeX*32,height:map.sizeY*32,geometryApproved:map.geometry?.complete===true,portals,encounters:displayed};
   await c.query('COMMIT');return reply(200,{map:result});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
}
