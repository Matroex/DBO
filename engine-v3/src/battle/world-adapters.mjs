import {readZenEffects,activeZenExpiry} from '../character/zen-effects.mjs';
import {lockWorldGameplay} from './world-gameplay-lock.mjs';
import {legacyBeanRules,validateBeanRules,legacyWorldStatusRules,validateWorldStatusRules} from '../../dist/domain/world-effects.js';
import {requireEncounterAccess} from './world-access.mjs';
import {loadWorldGroup} from './world-group.mjs';
import {claimWorldBoss,worldBossStats} from './world-boss.mjs';
import {loadWorldSettings} from './world-settings.mjs';
import {WorldService} from './world-service.mjs';
import {loadWorldEnemy,worldEnemyState} from './world-enemy.mjs';
import {refreshWorldPlayer} from './world-player.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {worldHitInputs,enemyStatFactors,raceKey} from './world-hit-input.mjs';
import {calculateWorldKill} from './world-rewards.mjs';
import {revisionContent,revisionDefinitions} from '../content/content-cache.mjs';
import {towerCast,nextTowerWave} from './power-tower.mjs';
import {loadPowerTowerRules,towerAttackIds} from '../content/power-tower-rules.mjs';
import {validateCombatRules} from '../../dist/domain/combat.js';
import {validateTechniqueRules} from '../../dist/domain/techniques.js';
import {WORLD_CLOCK,enemyInterval,heroInterval,legacyWorldClockRules,validateWorldClockRules} from '../../dist/domain/world-clock.js';
import {initialManualTower} from './manual-high-tower.mjs';
import {techniqueAttack} from '../../dist/domain/techniques.js';
import {highTowerDungeon,manualHighTowerDungeonId,hasDungeonCatalog,loadDungeonWaves,reserveDungeonEntry} from './high-tower-dungeon.mjs';
// Internal staging only: callers must enforce map access and encounter availability.
export async function buildWorldStart(c,{characterId,encounterId},now=Date.now(),{enforceAccess=false,loadMap}={}){
 if(enforceAccess)await lockWorldGameplay(c);
 const revisionId=(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0]?.id;
 if(!revisionId)throw Error('No published content');
 const clockRow=(await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='world_clock'",[revisionId])).rows[0];
 const clockRules=validateWorldClockRules(clockRow?.data??legacyWorldClockRules);
 const manualDungeon=encounterId===manualHighTowerDungeonId;
 const dungeon=manualDungeon||encounterId===highTowerDungeon.id;
 if(dungeon&&(!enforceAccess||!loadMap))throw Error('encounter_access_denied');
 const {rows:[hero]=[]}=await c.query('SELECT level FROM characters WHERE id=$1',[characterId]);
 const bossId=encounterId.startsWith('worldboss:')?encounterId.slice(10):null;
 const worldBoss=bossId?await claimWorldBoss(c,{bossId,characterId,revisionId,now}):null;
 const group=dungeon||worldBoss?[]:await loadWorldGroup(c,revisionId,encounterId,{loadMap:enforceAccess?loadMap:undefined,playerLevel:hero?.level});
 const e=dungeon?highTowerDungeon:worldBoss?{id:encounterId,mode:'boss',name:worldBoss.boss.name,level:hero.level}:group[0].enemy;
 if(dungeon){
  await requireEncounterAccess(c,characterId,e,{loadMap});
  if(!await hasDungeonCatalog(c,revisionId))throw Error('encounter_access_denied');
  await reserveDungeonEntry(c,characterId,revisionId);
 }else if(enforceAccess&&!worldBoss)for(const {enemy} of group)await requireEncounterAccess(c,characterId,enemy,{loadMap});
 const dungeonWaves=dungeon&&!manualDungeon?await loadDungeonWaves(c,revisionId,clockRules):null;
 const settings=await loadWorldSettings(c,characterId);
 const greenUntil=activeZenExpiry(await readZenEffects(c,characterId),'green',now);
 const guardian=e.id==='forestedge:boss';
 const special=e.mode==='boss'?e.special??{}:{};
 const bossSpecial={healAmount:special.healAmount??(guardian?2000:0),healIntervalMs:special.healIntervalMs??3000,firstHalfHpAttackMultiplier:special.firstHalfHpAttackMultiplier??(guardian?3:1)};
 if(!Number.isSafeInteger(bossSpecial.healAmount)||bossSpecial.healAmount<0||!Number.isSafeInteger(bossSpecial.healIntervalMs)||bossSpecial.healIntervalMs<100||bossSpecial.healIntervalMs>86400000||!Number.isFinite(bossSpecial.firstHalfHpAttackMultiplier)||bossSpecial.firstHalfHpAttackMultiplier<1||bossSpecial.firstHalfHpAttackMultiplier>100)throw Error('Invalid boss special rules');
 // [55] Zwykły atak dzieli się na grupę tylko na mapie i w automatycznej Wieży (World Boss to jeden przeciwnik).
 const state={started:now,processedThrough:now,status:'running',mode:e.mode,splitBasic:true,guardian,bossSpecial,clockRules,generation:0,kills:0,
  hero:{hp:0,ki:0,nextWaveAt:now,waveEnabled:settings.waveEnabled,techniqueId:settings.techniqueId??'fala_uderzeniowa',nextGreenAt:now,greenUntil},
  ...(dungeon?{dungeonStage:0}:{}),
  enemies:dungeonWaves?dungeonWaves.wave(0,now):group.map(({enemy,slot})=>({...worldEnemyState(enemy,now,enemyInterval(enemy.stats.speed,enemy.mode==='boss',clockRules)),slot})),
  nextRegen:now+clockRules.regenMs,nextZenUse:now+clockRules.beanCheckMs,nextBossRegen:bossSpecial.healAmount>0?now+bossSpecial.healIntervalMs:null};
 const {snapshot}=await refreshWorldPlayer(c,state,{character_id:characterId,revision_id:revisionId});
 if(worldBoss){
  const {boss,rules}=worldBoss;
  // Siła liczona raz, przy starcie, i zapisana w walce: stara walka nie zmienia się po publikacji.
  const stats=worldBossStats(snapshot,state.hero,rules.strengthPct,raceKey(snapshot.character.race_id));
  state.worldBoss={id:boss.id,name:boss.name,image:boss.image,essence:boss.essence,essenceChances:rules.essenceChances,loot:boss.loot,lootRolls:rules.lootRolls,respawnMinutes:boss.respawnMinutes,lossCooldownSeconds:rules.lossCooldownSeconds,stats};
  state.enemies=[{...worldEnemyState({...e,stats},now,0),slot:0}];
 }
 if(manualDungeon){
  const {rows:[rule]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='techniques'",[revisionId]);
  const h=state.hero;
  // Bazowe obrażenia Fali bierzemy z definicji techniki (stałe 50 tylko jako zapas, gdy definicji brak).
  const {rows:[wave]}=await c.query("SELECT data->>'baseDamage' AS base FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id='fala_uderzeniowa'",[revisionId]);
  const baseDamage=(Number.isFinite(Number(wave?.base))?Number(wave.base):50)*(1+sumEquipment(snapshot.equipment,['techniqueBasePct'])/100);
  const technique=techniqueAttack(validateTechniqueRules(rule?.data),baseDamage,h.techniquePvm,h.techniqueKi,h.techniqueValuePct,h.techniqueDamagePct);
  state.manualTower=initialManualTower({hp:h.maxHp,ki:h.maxKi,attack:h.attack,technique,defense:snapshot.armor,speed:h.speed,attackSpeed:h.attackSpeedPct});
 }
 state.hero.hp=state.hero.maxHp;state.hero.ki=state.hero.maxKi;
 if(!dungeon&&e.mode==='mob'&&e.mapId!=='kwatera')for(const x of state.enemies)x.level+=snapshot.guild.mobLevel??0;
 weakenEnemies(state.enemies,snapshot.equipment,e.mode==='boss',clockRules,now);
 // World Boss atakuje w tempie postaci (szybkość i szybkość ataku), a nie w tempie zwykłego bossa.
 if(worldBoss)for(const x of state.enemies){x.intervalMs=heroInterval(x.speed,state.worldBoss.stats.attackSpeedPct,false,clockRules);x.nextAttack=now+x.intervalMs;}
 state.nextHeroAttack=now+WORLD_CLOCK.firstHeroAttackMs;
 state.settings=settings;
 return {revisionId,state};
}
// Osłabienie przeciwników ze sprzętu dotyczy też tempa ich ataków, również w kolejnych falach dungeonu.
function weakenEnemies(enemies,equipment,boss,clockRules,at){
 const {speed,intelligence}=enemyStatFactors(equipment);
 if(speed<1||intelligence<1)for(const x of enemies){x.speed*=speed;x.intelligence*=intelligence;x.nextAttack=at+enemyInterval(x.speed,boss,clockRules);}
 return enemies;
}
// Sklepy zwiększają leczenie czerwonej fasolki, Wydajność wydłuża zieloną.
const hqBeanRules=(rules,hq)=>({...rules,redRestorePct:Math.min(100,rules.redRestorePct+(hq?.redHealBonus??0)),greenDurationMs:Math.round(rules.greenDurationMs*(1+(hq?.timePct??0)/100))});
// Sprawdzone reguły walki jednej rewizji. Bonusy kwatery dla fasolek dokładamy osobno, bo zależą od gildii.
const battleRules=(c,revisionId)=>revisionContent(c,revisionId,'battle-rules',async()=>{
 const rules=Object.fromEntries(await revisionDefinitions(c,revisionId,'combat_rules',['hit','techniques','world_beans','world_status_effects']));
 return {combat:validateCombatRules(rules.hit),techniques:validateTechniqueRules(rules.techniques),statusRules:validateWorldStatusRules(rules.world_status_effects??legacyWorldStatusRules),beanRules:validateBeanRules(rules.world_beans??legacyBeanRules)};
});
export async function buildWorldContext(c,state,row,random=Math.random){
 const p=await refreshWorldPlayer(c,state,row);
 const dungeon=state.mode==='dungeon'?await loadDungeonWaves(c,row.revision_id,state.clockRules):null;
 const enemies=new Map(),tower=state.mode==='tower'?await loadPowerTowerRules(c,row.revision_id):null;
 for(const e of tower?[]:dungeon?.enemies??state.enemies){
  if(!enemies.has(e.id))enemies.set(e.id,worldHitInputs(p.snapshot,dungeon?e:state.worldBoss?{...e,stats:state.worldBoss.stats}:await loadWorldEnemy(c,row.revision_id,e.id,e.level),random));
 }
 // W Wieży Mocy przeciwnicy powstają w trakcie walki i niosą swoje statystyki.
 const hit=e=>{let h=enemies.get(e.id);if(!h&&tower&&e.stats)enemies.set(e.id,h=worldHitInputs(p.snapshot,e,random));if(!h)throw Error('Unknown battle enemy');return h;};
 const nextDungeonWave=dungeon?(stage,at)=>{const wave=dungeon.wave(stage,at);return wave&&weakenEnemies(wave,p.snapshot.equipment,false,state.clockRules,at);}:tower?(stage,at)=>nextTowerWave(tower,state,at,p.snapshot.equipment):undefined;
 const {combat,techniques,statusRules,beanRules}=await battleRules(c,row.revision_id);
 const bossAttacks=await revisionDefinitions(c,row.revision_id,'technique',tower?towerAttackIds:[]);
 const enemyCast=tower?(e,cast)=>towerCast(techniques,state.hero,e,cast,hit(e).incoming(),p.snapshot.equipment,bossAttacks.get(cast.id)):undefined;
 return {snapshot:p.snapshot,nextDungeonWave,enemyCast,combat,techniques,statusRules,beanRules:hqBeanRules(beanRules,p.snapshot?.guild?.hq),timePct:p.snapshot?.guild?.hq?.timePct??0,beans:state.settings?.beans??{red:false,blue:false,green:false},regen:p.regen,monsterReductionPct:p.monsterReductionPct,bossReductionPct:p.bossReductionPct,outgoing:(e,w)=>hit(e).outgoing(w),incoming:e=>hit(e).incoming(),random};
}
export function createStagingWorldService(pool){
 return new WorldService(pool,{buildStart:buildWorldStart,buildContext:buildWorldContext,calculateKill:calculateWorldKill});
}
