import {manualTowerView} from './manual-high-tower.mjs';
import {revisionDefinitions} from '../content/content-cache.mjs';
import {isParticleDrop,particleIdOf,loadParticleDefs} from '../character/particles.mjs';
import {dungeonProgress} from './high-tower-dungeon.mjs';
import {WORLD_CLOCK} from '../../dist/domain/world-clock.js';
const uuid='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const pathPattern=new RegExp('^/api/v1/characters/('+uuid+')/world-battle$','i');
const reply=(status,body)=>({status,body});
// [40c] Aktywne efekty technik postaci: tury (tarcza: punkty, zbieranie: % bonusu).
function heroEffects(h){
 const out={},add=(key,n)=>{if(n>0)out[key]=n;};
 add('shield',Math.round((h.shield??0)+(h.techShield??0)));
 add('guard',h.reduce?.turns);add('dodge',h.evade?.turns);add('regenHp',h.regenHp?.turns);add('regenKi',h.regenKi?.turns);
 add('counter',h.counter?.turns);// Przy 0 Wchłonięcie działa jeszcze do następnego ciosu postaci.
 add('absorb',h.absorbed&&Math.max(1,h.absorbed.turns));add('charge',h.charge?.turns);
 add('gathered',h.gathered?.[h.techniqueId??'fala_uderzeniowa']);
 return out;
}
export function publicWorldStatus(row,now=Date.now()){
 if(!row)return null;
 const s=row.state;
 return {id:row.id,encounterId:row.encounter_id,status:row.status,version:String(row.version),
  ...(s.tower?{tower:{floor:s.tower.floor,group:s.tower.group,groups:s.tower.groups,hits:s.towerHits??{hero:0,enemy:0}}}:{}),
  ...(s.manualTower?.v===2?{manualTower:manualTowerView(s.manualTower,s.processedThrough)}:s.mode==='dungeon'&&!s.manualTower?{dungeon:dungeonProgress(s.dungeonStage,s.dungeonShape)}:{}),
  ...(s.worldBoss?{worldBoss:{id:s.worldBoss.id,name:s.worldBoss.name,image:s.worldBoss.image}}:{}),
  started:s.started,maxDurationMs:s.clockRules?.maxDurationMs??WORLD_CLOCK.maxDurationMs,processedThrough:s.processedThrough,outcome:s.outcome??null,kills:s.kills,
  ...(row.status==='running'&&!s.manualTower&&s.nextHeroAttack===s.started+WORLD_CLOCK.firstHeroAttackMs
   ?{openingAttackInMs:Math.max(0,s.nextHeroAttack-now)}:{}),
  // Zaległość np. po wyłączeniu serwera: okno walki pokazuje wtedy nadrabianie zamiast starego stanu jako bieżącego.
  ...(row.status==='running'&&!s.manualTower&&now-s.processedThrough>30000?{behindMs:now-s.processedThrough}:{}),
  inventoryVersion:s.inventoryVersion??0,orbVersion:s.orbVersion??0,questVersion:s.questVersion??0,...(s.player?{player:s.player}:{}),
  totalDamage:Number.isFinite(s.totalDamage)?s.totalDamage:null,log:Array.isArray(s.log)?s.log.slice(-60).flatMap(event=>event&&['hero','enemy'].includes(event.side)&&['attack','technique','bleed','dodge','gather','charge','intercept'].includes(event.kind)&&Number.isFinite(event.at)&&Number.isFinite(event.damage)?[{at:event.at,side:event.side,kind:event.kind,damage:event.damage,critical:event.critical===true,...(typeof event.enemy==='string'?{enemy:event.enemy}:{})}]:[]):[],
  lootCount:(s.pendingLoot??[]).reduce((sum,item)=>sum+(Number.isSafeInteger(item.quantity)&&item.quantity>0?item.quantity:0),0),
  hero:{effects:heroEffects(s.hero),hp:s.hero.hp,ki:s.hero.ki,maxHp:s.hero.maxHp,maxKi:s.hero.maxKi,...(Number.isFinite(s.hero.greenUntil)?{greenRemainingMs:Math.max(0,s.hero.greenUntil-s.processedThrough)}:{}),...(s.hero.waveEnabled?{technique:{id:s.hero.techniqueId,...(s.hero.waveDefinition?.level?{level:s.hero.waveDefinition.level,cooldownMs:s.hero.waveDefinition.cooldownMs}:{}),remainingMs:Math.max(0,s.hero.nextWaveAt-s.processedThrough)||0}}:{})},
  enemies:s.enemies.map((e,i)=>({id:e.id,key:s.generation+':'+i,slot:e.slot??null,hp:e.hp,maxHp:e.max,...(Number.isFinite(e.stunnedUntil)?{stunRemainingMs:Math.max(0,e.stunnedUntil-s.processedThrough)}:{}),...(Number.isFinite(e.bleedTicks)?{bleedTicks:Math.max(0,e.bleedTicks)}:{}),...(e.fx?{effects:{...e.fx.stunTurns>0&&{stun:e.fx.stunTurns},...e.fx.bleedTurns>0&&{bleed:e.fx.bleedTurns},...e.fx.weaken?.turns>0&&{candy:e.fx.weaken.turns}}}:{}),...(typeof e.name==='string'?{name:e.name}:{}),...(Number.isSafeInteger(e.level)?{level:e.level}:{})})),
  earnedXp:s.earnedXp??'0',earnedGold:s.earnedGold??'0',lootClaimed:s.lootClaimed===true,pendingLoot:s.status==='finished'?(s.pendingLoot??[]).map((x,index)=>({index,definitionId:x.definitionId,qualityId:x.qualityId,quantity:x.quantity,...x.upgradeLevel!=null&&{upgradeLevel:x.upgradeLevel}})):[],
  // Podgląd dropu w trakcie walki; pendingLoot (do odbioru) pojawia się dopiero po zakończeniu.
  droppedLoot:row.status==='running'?(s.pendingLoot??[]).map(x=>({definitionId:x.definitionId,qualityId:x.qualityId,quantity:x.quantity,...x.upgradeLevel!=null&&{upgradeLevel:x.upgradeLevel}})):[]};
}
export async function enrichWorldLoot(pool,row,status){
 const items=[...status?.pendingLoot??[],...status?.droppedLoot??[]];
 if(!pool||!items.length)return status;
 const ids=[...new Set(items.map(i=>i.definitionId))];
 const defs=await revisionDefinitions(pool,row.revision_id,'item',ids);
 const particles=ids.some(isParticleDrop)?await loadParticleDefs(pool,row.revision_id):new Map();
 const describe=i=>{
  if(isParticleDrop(i.definitionId)){const p=particles.get(particleIdOf(i.definitionId));return {...i,name:p?.name??i.definitionId,image:p?.image??null,sellable:false,saleGold:'0',particle:true};}
  const d=defs.get(i.definitionId),sellable=!!d&&d.sellable!==false&&i.definitionId!=='quest-turtle-stone'&&Number.isSafeInteger(d.sell)&&d.sell>0;
  return {...i,name:typeof d?.name==='string'?d.name:i.definitionId,image:typeof d?.image==='string'?d.image:null,sellable,saleGold:sellable?(BigInt(d.sell)*BigInt(i.quantity)).toString():'0'};
 };
 return {...status,pendingLoot:(status.pendingLoot??[]).map(describe),...(status.droppedLoot?{droppedLoot:status.droppedLoot.map(describe)}:{})};
}
export function worldStatusHandler(auth,pool){
 return async(req,path)=>{
  const characterId=pathPattern.exec(path)?.[1];
  if(!characterId)return null;
  if(req.method!=='GET')return {...reply(405,{error:'method_not_allowed'}),headers:{Allow:'GET'}};
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  const account=token?await auth.authenticate(token):null;
  if(!account)return reply(401,{error:'unauthorized'});
  // One statement ensures ownership and battle selection use the same database snapshot.
  // Trwająca, potem z nieodebranym łupem, potem ostatnia: każda przez indeks, bez sortowania historii po wyrażeniu na state.
  const {rows:[row]}=await pool.query(`SELECT b.id,b.encounter_id,b.status,b.version,b.state,b.revision_id FROM characters c LEFT JOIN LATERAL (
    (SELECT 1 AS rank,id,encounter_id,status,version,state,revision_id FROM active_world_battles WHERE character_id=c.id AND status='running' LIMIT 1)
    UNION ALL (SELECT 2,id,encounter_id,status,version,state,revision_id FROM active_world_battles WHERE character_id=c.id AND loot_pending ORDER BY created_at DESC,id DESC LIMIT 1)
    UNION ALL (SELECT 3,id,encounter_id,status,version,state,revision_id FROM active_world_battles WHERE character_id=c.id ORDER BY created_at DESC,id DESC LIMIT 1)
    ORDER BY rank LIMIT 1) b ON true WHERE c.id=$1 AND c.account_id=$2`,[characterId,account.id]);
  if(!row)return reply(404,{error:'not_found'});
  return reply(200,{battle:await enrichWorldLoot(pool,row,publicWorldStatus(row.id?row:null))});
 };
}
