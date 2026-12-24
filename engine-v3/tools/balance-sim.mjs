// [46a] Symulator balansu: prawdziwe funkcje walki z src/ i dist/domain na definicjach z balance-content.json.
// [46b] Liczy wyłącznie kodem gry; zestawienia drukuje balance-bonuses.mjs.
import {readFile} from 'node:fs/promises';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {resolveOwnedTechniqueMoves} from '../src/battle/duel-techniques.mjs';
import {ownedTechniques} from '../src/character/technique-catalog.mjs';
import {refreshWorldPlayer} from '../src/battle/world-player.mjs';
import {loadWorldEnemy,worldEnemyState} from '../src/battle/world-enemy.mjs';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
import {pvpPools,lostPool} from '../src/battle/plan-pools.mjs';
import {planRollBounds} from '../src/battle/stored-plans.mjs';
import {defaultPlanConfig} from '../src/inventory/plan-rules.mjs';
import {canPlaceCombatMove} from '../src/client/combat-placement.mjs';
import {equipmentSlots,fitsEquipmentSet,fitsItemRace} from '../src/client/item-categories.mjs';
import {skillTree,legacySkillRules} from '../src/character/skill-tree.mjs';
import {isEndlessEquipment} from '../dist/domain/item-scaling.js';
import {kiKinds} from '../src/inventory/ki-energy.mjs';
import {orbAttributes} from '../src/inventory/ki-orb.mjs';
import {referenceStats} from '../src/battle/enemy-stats.mjs';
import {legacyTrainingRules} from '../src/character/training.mjs';
import {simulateDuel} from '../dist/domain/duel.js';
import {advanceWorldBattle} from '../dist/domain/world-battle.js';

const content=JSON.parse(await readFile(new URL('./balance-content.json',import.meta.url),'utf8'));
const byKind=kind=>new Map(content.filter(d=>d.kind===kind).map(d=>[d.id,d.data]));
const definitions={combat_rules:byKind('combat_rules'),item:byKind('item'),technique:byKind('technique'),enemy:byKind('enemy')};

// --- Postacie ---

export const races={saiyan:{name:'Saiyanin'},ziemianin:{name:'Ziemianin'},nameczanin:{name:'Nameczanin'},'demon-mrozu':{name:'Demon Mrozu'},majin:{name:'Majin'}};
const raceTechniques={saiyan:['big_bang','final_flash'],ziemianin:['kiko','solar_kamehameha'],nameczanin:['sbc','uscisk'],'demon-mrozu':['planet_burst','telekineza'],majin:['atak_zaglady','cukierkowy_laser']};
const raceForms={saiyan:'ssj3',ziemianin:'mystic',nameczanin:'namek-pakt-smoka','demon-mrozu':'frost4',majin:'buu-pierwotna'};

// priority: od najważniejszego; z niego wybierane są przedmioty, 4 bonusy zwojów, 3 bonusy Zagubionego Zwoju i energie KI.
export const builds={
 czyste:{name:'Czyste statystyki',focus:[],priority:[]},
 atak:{name:'Atak',focus:['strength','speed'],boss:'buu',priority:['attackValuePct','critDamage','critChance','strengthPct','averageDamagePct','armorPenetration','flatAttack','allStatsPct','bleedChance']},
 wytrzymalosc:{name:'Wytrzymałość',focus:['endurance','strength'],boss:'szatan',priority:['maxHpPct','defensePct','damageReductionPct','endurancePct','hp','defense','criticalDamageReduction','techniqueReductionPct','allStatsPct']},
 ki:{name:'KI i techniki',focus:['ki','intelligence'],boss:'buu',priority:['techniqueValuePct','techniqueCritDamage','techniqueCritChance','averageTechniqueDamagePct','techniqueAttack','kiPct','intelligencePct','maxKiPct','allStatsPct']},
 redukcja:{name:'Redukcja i siła ataku',focus:['strength','endurance'],boss:'komorczak',priority:['enemyStatsReductionPct','enemyAttackReductionPct','enemyTechniqueAttackReductionPct','enemyStrengthReductionPct','enemyEnduranceReductionPct','armorPenetration','attackValuePct','strengthPct','critDamage','allStatsPct']},
 unik:{name:'Szybkość i unik',focus:['speed','strength'],boss:'vegeta',skillForm:'ultra-instinct',priority:['angelDodgePct','speedPct','enemySpeedReductionPct','allStatsPct','damageReductionPct','maxHpPct','attackValuePct','critChance','critDamage']},
 wszystko:{name:'Wszystkie najlepsze naraz',focus:['strength','endurance'],boss:'komorczak',priority:['enemyStatsReductionPct','damageReductionPct','armorPenetration','enemyAttackReductionPct','enemyStrengthReductionPct','enemyEnduranceReductionPct','angelDodgePct','maxHpPct','attackValuePct','critDamage','averageDamagePct','techniqueReductionPct','critChance','allStatsPct']}
};

const slots=equipmentSlots.filter(slot=>slot!=='energia');
const score=(base,priority)=>Object.entries(base??{}).reduce((n,[key,value])=>{
 const i=priority.indexOf(key);return n+value*(i<0?.05:priority.length-i);
},0);
const plans=defaultPlanConfig();
// Czym dopełnić zwoje, gdy priorytety buildu nie mieszczą się w puli: każdy build dostaje komplet 4+3.
const common=['allStatsPct','maxHpPct','attackValuePct','critChance','critDamage','defensePct','techniqueValuePct','hp','defense'];
const pick=(keys,priority,count)=>{
 const order=[...priority,...common];
 const rank=key=>{const i=order.indexOf(key);return i<0?order.length:i;};
 return [...keys].sort((a,b)=>rank(a)-rank(b)).slice(0,count);
};
// Zwoje na maksimum: 4 z puli miejsca i 3 z Zagubionego Zwoju (PvM ma własne pule).
export function itemRolls(id,slot,priority,set){
 const pool=set==='pvp'?pvpPools[slot]?.map(p=>p[0]):plans.plans[slot]??plans.chips[id]??plans.chips[slot];
 if(!pool)return {};
 const max=key=>set==='pvp'?pvpPools[slot].find(p=>p[0]===key)[2]:planRollBounds(key).max;
 const extra=key=>key==='attackPair'?Math.ceil(max(key)/2):key==='essenceAttackPair'?max(key):0;
 const lost=lostPool.filter(p=>set==='main'||!p.pvmOnly);
 return {plans:pick(pool,priority,4).map(key=>[key,max(key),extra(key)]),
  lost:slot in pvpPools?pick(lost.map(p=>p.key),priority,3).map(key=>[key,lost.find(p=>p.key===key).max]):[]};
}
const upgradeFor=(id,d)=>d.category==='pvp'||isEndlessEquipment(id)?10:Math.min(10,definitions.combat_rules.get('item_scaling').maxUpgrade);
// set: 'pvp' to zestaw PvP, 'main' to zestaw PvM.
export function buildEquipment(buildId,race,level,set='pvp'){
 const build=builds[buildId];
 if(!build.priority.length)return [];
 const worn=slots.flatMap(slot=>{
  const candidates=[...definitions.item].filter(([id,d])=>d.slot===slot&&fitsEquipmentSet(id,d,set)&&(d.requiredLevel??1)<=level&&fitsItemRace(d,race)&&Array.isArray(d.qualityIds)&&(set!=='pvp'||slot!=='esencja'||id==='esencja-boss-'+build.boss));
  if(!candidates.length)return [];
  candidates.sort((a,b)=>score(b[1].base,build.priority)-score(a[1].base,build.priority)||(b[1].requiredLevel??1)-(a[1].requiredLevel??1)||a[0].localeCompare(b[0]));
  const [id,d]=candidates[0];
  return [{definition_id:id,quality_id:d.qualityIds.at(-1),upgrade_level:upgradeFor(id,d),attributes:itemRolls(id,slot,build.priority,set),equipment_slot:set+':'+slot}];
 });
 // Koło energii Kuli KI: po jednej mitycznej +7 każdego rodzaju (bonus główny i pięć z puli według priorytetu, razem 6).
 const rank=key=>{const i=build.priority.indexOf(key);return i<0?build.priority.length:i;};
 const wheel=Object.fromEntries(Object.entries(kiKinds).map(([kind,{main,pool}])=>{
  const flat=pool.flatMap(p=>Array.isArray(p)?[[...p].sort((a,b)=>rank(a)-rank(b))[0]]:[p]).sort((a,b)=>rank(a)-rank(b));
  return [kind,{quality:'mythic',level:7,bonuses:[main,...flat.slice(0,5)]}];
 }));
 const orb=Object.keys(orbAttributes).find(id=>orbAttributes[id]===build.focus[0]);
 return worn.concat({definition_id:orb,quality_id:'mythic',upgrade_level:0,attributes:{wheel},equipment_slot:'main:energia'});
}
const medals=(definitions.combat_rules.get('medals').medals??[]).map(m=>({medal_id:m.id,tier:m.tiers.length}));
// Umiejętności pasywne: tyle punktów, ile daje poziom, z wymaganymi poprzednikami (drzewko gry).
export function skillRanks(buildId,level){
 const rules=definitions.combat_rules.get('skills')??legacySkillRules,ranks={};
 const first={atak:['mistrz','postawa'],ki:['ki','mistrz']}[buildId]??['postawa','mistrz'];
 const unlock=['medytacja','trening','ogluszenie','kowalstwo','ki'];
 const fill=['medytacja',...first,'ki','mistrz','postawa','wszystko','pogromca','trening'];
 for(;;){
  const open=new Set(skillTree(level,ranks,rules).nodes.filter(n=>n.available).map(n=>n.id));
  const next=unlock.find(id=>!ranks[id]&&open.has(id))??fill.find(id=>open.has(id));
  if(!next)return ranks;
  ranks[next]=(ranks[next]??0)+1;
 }
}
// Pula bonusów form finalnych (Pakt Smoka, Ultra Instynkt) rozdana na maksimum; gra liczy ją tylko w walkach z potworami.
const maxFormPool=Object.fromEntries(definitions.combat_rules.get('form_pool').bonuses.map(b=>[b.id,b.maxLevel]));
// Średnia statystyka na poziom postaci wzorcowej [55]; startowych z migracji nie ma w eksporcie treści.
export const referencePerLevel=level=>{
 const ref=referenceStats({starter:{strength:4,speed:5,endurance:6,intelligence:2,ki:2},training:definitions.combat_rules.get('training')??legacyTrainingRules,attributes:definitions.combat_rules.get('attributes'),mob:{trainingsPerLevel:1}},level);
 return (ref.strength+ref.speed+ref.endurance+ref.intelligence+ref.ki)/5/level;
};
// Stan postaci w kształcie zapytania z player-snapshot. Każda statystyka to 20 × poziom, dwie główne buildu ×2, suma stała.
export function characterState(buildId,race,level,{statPerLevel=20,pvm=false,naked=false}={}){
 const build=builds[buildId],full=!!build.priority.length,total=statPerLevel*level*5,weight=key=>build.focus.includes(key)?2:1;
 const keys=['strength','speed','endurance','intelligence','ki'],parts=keys.reduce((n,key)=>n+weight(key),0);
 // PvM liczy się z zestawu głównego (przedmioty PvM), PvP z zestawu PvP.
 const equipped=buildEquipment(buildId,race,level,pvm?'main':'pvp');
 const form=build.skillForm&&race==='saiyan'?build.skillForm:raceForms[race];
 return {id:buildId+':'+race,level,race_id:race,
  stats:Object.fromEntries(keys.map(key=>[key,Math.round(total*weight(key)/parts)])),
  worn:naked?[]:equipped,titles:[],medals:full?medals:[],quest_bonuses:null,zenkai:null,streak:null,
  skills:full?skillRanks(buildId,level):null,
  spirit:full?{stats:5,attack:5}:null,
  guild:full?{level:50,buildings:Object.fromEntries(Object.entries(definitions.combat_rules.get('guild_rules').buildings).map(([id,b])=>[id,Math.min(50,b.maxLevel)])),hq_upgrades:{},hq_buffs:[]}:null,
  techniques:['fala_uderzeniowa',...full?[...raceTechniques[race],form]:[]].map(technique_id=>({technique_id,level:5})),
  transformation:pvm&&full?{technique_id:form,level:5,race_id:race,active_until:new Date(8e15),bonuses:maxFormPool}:null};
}

// Klient bazy z pamięci: odpowiada tylko na zapytania, których używają prawdziwe funkcje ładowania postaci.
// items: {klucz bonusu: mnożnik} dla bazy i zwojów przedmiotów; gra liczy z nich postać tak jak zwykle.
export function memoryClient(state,items={}){
 const times=(key,value)=>value*(items[key]??1);
 const worn=state.worn.map(i=>i.attributes.plans?{...i,attributes:{plans:i.attributes.plans.map(([k,v,x])=>[k,times(k,v),x]),lost:i.attributes.lost.map(([k,v])=>[k,times(k,v)])}}:i);
 const data=(kind,id)=>{const d=definitions[kind].get(id);return kind==='item'&&d.base?{...d,base:Object.fromEntries(Object.entries(d.base).map(([k,v])=>[k,times(k,v)]))}:d;};
 state={...state,worn};
 return {async query(sql,params=[]){
  if(sql.includes('FROM characters c WHERE c.id'))return {rows:[state]};
  if(sql.startsWith('SELECT status FROM content_revisions'))return {rows:[{status:'published'}]};
  if(sql.startsWith('SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND ((kind'))return {rows:['world_mob_stats','training','attributes','hit'].map(id=>({definition_id:id,data:definitions.combat_rules.get(id)}))};
  if(sql.startsWith('SELECT definition_id,data FROM content_definitions'))return {rows:params[2].flatMap(id=>definitions[params[1]]?.has(id)?[{definition_id:id,data:data(params[1],id)}]:[])};
  if(sql.includes("definition_id='medals'"))return {rows:[{data:definitions.combat_rules.get('medals')}]};
  if(sql.startsWith("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='enemy'"))return {rows:[{data:definitions.enemy.get(params[1])}]};
  throw Error('Symulator nie zna zapytania: '+sql);
 }};
}

// --- Walki ---

export function seeded(seed){
 let a=seed>>>0;
 return ()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
}
const hash=text=>[...text].reduce((h,ch)=>Math.imul(h^ch.charCodeAt(0),16777619)>>>0,2166136261);

export async function loadFighter(buildId,race,level,options){
 const state=characterState(buildId,race,level,options),c=memoryClient(state,options?.items);
 // Gra pamięta definicje po rewizji, więc każdy zestaw mnożników ma własną.
 const revision='balance'+JSON.stringify(options?.items??{});
 const snapshot=await loadPlayerSnapshot(c,state.id,revision,{mode:'pvp'});
 const owned=ownedTechniques(state.techniques.map(t=>({...t,data:definitions.technique.get(t.technique_id)})),{all:true,raceId:race});
 // Układ walki zgodny z regułami gry (odnowienia technik): przemiana, potem technika, gdy wolno, inaczej zwykły atak.
 const used=owned.filter(t=>state.techniques.length>1&&t.current!==null);
 const form=used.find(t=>t.kind==='transformation'),techniques=used.filter(t=>t!==form).sort((a,b)=>(a.id==='fala_uderzeniowa')-(b.id==='fala_uderzeniowa'));
 const layout=length=>{
  const moves=Array(length).fill(null);
  if(form)moves[0]='tech:'+form.id;
  for(let i=1;i<length;i++)moves[i]=techniques.map(t=>'tech:'+t.id).find(action=>canPlaceCombatMove(moves,i,action,techniques))??null;
  return moves.map(m=>m?{kind:'technique',id:m.slice(5)}:{kind:'normal'});
 };
 return {id:state.id,buildId,race,level,snapshot,moves:resolveOwnedTechniqueMoves(layout(21),owned)};
}
export const scaled=(keys,factor)=>Object.fromEntries(keys.map(key=>[key,factor]));
export function duelPair(a,b){
 return {player:buildDuelParticipant(a.snapshot,b.snapshot,a.moves),enemy:buildDuelParticipant(b.snapshot,a.snapshot,b.moves)};
}
const rule=id=>definitions.combat_rules.get(id);
export function duel(pair,seed,{maxRounds=rule('duel').maxRounds}={}){
 const result=simulateDuel(rule('hit'),rule('techniques'),{maxRounds},pair.player,pair.enemy,'pvp',seeded(seed));
 // Zabójstwo jednym ciosem: tura, w której ktoś z pełnym HP z początku walki spada do zera.
 let previous=result.start,oneShot=null;
 for(const turn of result.log){
  const victim=turn.side==='player'?'enemy':'player';
  if(turn.events[0]?.kind!=='drain'&&turn.vitals[victim].hp<=0&&previous[victim].hp>=result.start[victim].hp*.999)oneShot=turn.side;
  previous=turn.vitals;
 }
 // Czy rozstrzygniętą walkę wygrała strona ruszająca się jako pierwsza.
 const firstWon=result.outcome==='draw'?null:(result.outcome==='win'?'player':'enemy')===result.log[0]?.side;
 // Walkę rozstrzygnęła utrata życia po 10. rundzie, a nie cios.
 const drained=result.log.at(-1)?.events[0]?.kind==='drain'&&result.outcome!=='draw';
 return {outcome:result.outcome,rounds:result.rounds,oneShot,firstWon,drained};
}

// Walka z mobem albo bossem na mapie: stan jak w buildWorldStart, liczenie prawdziwym advanceWorldBattle.
export async function worldFight(fighter,enemyId,seed){
 const state=characterState(fighter.buildId,fighter.race,fighter.level,{pvm:true}),c=memoryClient(state),random=seeded(seed);
 const revision='balance{}';
 const enemy=await loadWorldEnemy(c,revision,enemyId,state.level);
 const now=0,boss=enemy.mode==='boss';
 const hero={hp:0,ki:0,nextWaveAt:now,waveEnabled:state.techniques.length>1,techniqueId:raceTechniques[fighter.race][0],nextGreenAt:now,greenUntil:0};
 if(!hero.waveEnabled)hero.techniqueId='fala_uderzeniowa';
 const player=await refreshWorldPlayer(c,{hero},{character_id:state.id,revision_id:revision});
 const snapshot=player.snapshot;
 hero.hp=hero.maxHp;hero.ki=hero.maxKi;
 const special=enemy.special??{},guardian=enemy.id==='forestedge:boss';
 const bossSpecial={healAmount:boss?special.healAmount??(guardian?2000:0):0,healIntervalMs:special.healIntervalMs??3000,firstHalfHpAttackMultiplier:boss?special.firstHalfHpAttackMultiplier??(guardian?3:1):1};
 const foe={...worldEnemyState(enemy,now,2000),slot:0};
 const inputs=worldHitInputs(snapshot,enemy,random),gear=key=>snapshot.equipment.reduce((n,item)=>n+(Number(item[key])||0),0);
 const battle={started:now,processedThrough:now,status:'running',mode:enemy.mode,guardian,bossSpecial,generation:0,kills:0,hero,enemies:[foe],
  nextHeroAttack:500,nextRegen:5000,nextZenUse:1000,nextBossRegen:bossSpecial.healAmount>0?bossSpecial.healIntervalMs:null};
 const context={combat:rule('hit'),techniques:rule('techniques'),regen:player.regen,monsterReductionPct:gear('monsterDamageReductionPct'),bossReductionPct:gear('bossDamageReductionPct'),
  beans:{red:false,blue:false,green:false},consume:()=>false,onKill:()=>{},random,outgoing:(e,wave)=>inputs.outgoing(wave),incoming:()=>inputs.incoming()};
 let oneShot=null;
 // Limit: 600 ciosów postaci; dłuższa walka to remis (w grze mogłaby trwać do 12 godzin).
 while(battle.status==='running'&&!battle.kills&&(hero.turn??0)<600){
  const before=hero.hp,foeBefore=foe.hp,kills=battle.kills;
  advanceWorldBattle(battle,8.64e7,context,1);
  // Jednym ciosem: od pełnego życia do zera w jednym kroku, także po wcześniejszych unikach.
  if(hero.hp<=0&&before>=hero.maxHp*.999)oneShot='hero';
  if((battle.kills>kills||foe.hp<=0)&&foeBefore>=foe.max*.999)oneShot='enemy';
 }
 const outcome=battle.kills||foe.hp<=0?'win':hero.hp<=0?'loss':'draw';
 return {outcome,moves:hero.turn??0,oneShot};
}

// --- Zestawienia ---

export const fighterList=async(level,options)=>{
 const out=[];
 for(const buildId of Object.keys(builds))for(const race of Object.keys(races))out.push(await loadFighter(buildId,race,level,options));
 return out;
};
const tally=()=>({fights:0,wins:0,losses:0,draws:0,rounds:0,oneShots:0,short:0,first:0,drained:0});
function count(t,{rounds,oneShot,firstWon,drained},outcome){
 if(firstWon)t.first++;if(drained)t.drained++;
 t.fights++;t[outcome==='win'?'wins':outcome==='loss'?'losses':'draws']++;t.rounds+=rounds;
 if(oneShot)t.oneShots++;if(rounds<5)t.short++;
}
const flip={win:'loss',loss:'win',draw:'draw'};
// Każdy z każdym (wszystkie buildy × rasy, obie kolejności), `seeds` powtórzeń z ustalonym ziarnem.
export function pvpMatrix(fighters,{seeds=20}={}){
 const total=tally(),byBuild={},byRace={},versus={},pairs={};
 for(const a of fighters)for(const b of fighters){
  const pair=duelPair(a,b);
  for(let seed=0;seed<seeds;seed++){
   const r=duel(pair,hash(a.id+'|'+b.id)+seed);
   count(total,r,r.outcome);
   for(const [x,y,outcome] of [[a,b,r.outcome],[b,a,flip[r.outcome]]]){
    count(byBuild[x.buildId]??=tally(),r,outcome);
    count(byRace[x.race]??=tally(),r,outcome);
    count((versus[x.buildId]??={})[y.buildId]??=tally(),r,outcome);
    count((pairs[x.id]??={})[y.id]??=tally(),r,outcome);
   }
  }
 }
 return {total,byBuild,byRace,versus,pairs};
}
// Klucze skalowane w wariantach diagnostycznych (baza i zwoje przedmiotów). Koło KI, medale i gildia zostają bez zmian.
export const attackKeys=['attackValuePct','critDamage','averageDamagePct','flatAttack','techniqueValuePct','techniqueCritDamage','averageTechniqueDamagePct','techniqueAttack'];
export const reductionKeys=['damageReductionPct','techniqueReductionPct','extraTechniqueReductionPct','techniqueCriticalReductionPct','criticalDamageReduction','weaponReduction','critChanceReduction','techCritChanceReduction','monsterDamageReductionPct','bossDamageReductionPct',
 ...['Stats','Strength','Speed','Endurance','Intelligence','Ki','Attack','TechniqueAttack'].map(n=>'enemy'+n+'ReductionPct'),...['saiyan','earthling','namekian','frostDemon','majin'].map(r=>'raceReduction_'+r)];
