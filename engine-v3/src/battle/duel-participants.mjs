import {resolveTechniqueBonuses} from './technique-bonuses.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {stackedBonus,sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {loadCombatLayoutMoves} from './combat-layout.mjs';
import {loadDuelTechniqueMoves,resolveKiCosts} from './duel-techniques.mjs';

const raceKey=value=>({saiyan:'saiyan',sayan:'saiyan',ziemianin:'earthling',earthling:'earthling','człowiek':'earthling',nameczanin:'namekian',namekian:'namekian','demon-mrozu':'frostDemon','demon mrozu':'frostDemon',frostdemon:'frostDemon',majin:'majin'})[String(value??'').trim().toLowerCase()];
const gear=(p,...keys)=>sumEquipment(p.equipment,keys);
export function buildDuelParticipant(p,opponent,moves,{mode='pvp',protectedStats=false}={}){
 const cut=(source,...keys)=>stackedBonus(source.equipment,...keys);
 const frozen=mode==='pvp'&&!protectedStats&&gear(p,'freezePct')>0?
  buildDuelParticipant(p,opponent,moves,{mode,protectedStats:true}):null;
 if(protectedStats)opponent={...opponent,equipment:opponent.equipment.map(item=>
  Object.fromEntries(Object.entries(item).filter(([k])=>!k.startsWith('enemy')&&!['critChanceReduction','techCritChanceReduction','armorBoostPct'].includes(k))))};
 // Redukcje z energii przeciwnika osłabiają tę stronę; bazowy atak techniki podnosi obrażenia samych technik.
 const weak=stat=>1-Math.min(100,Math.max(0,cut(opponent,'enemy'+stat+'ReductionPct')))/100;
 const attackLeft=1-Math.min(100,cut(opponent,'enemyAttackReductionPct'))/100;
 const techniqueBase=1+gear(p,'techniqueBasePct')/100;
 moves=resolveKiCosts(moves,p.maxKi);
 // Boska technika: dodatkowo +% z Boskiej KI, mnożnikowo do premii ze sprzętu.
 moves=moves.map(m=>m.kind==='technique'?{...m,baseDamage:m.baseDamage*techniqueBase*(m.divine?1+(p.divinePct??0)/100:1)}:m);
 const b=p.bonuses,ownRace=raceKey(p.character.race_id),otherRace=raceKey(opponent.character.race_id);
 const hit=technique=>({attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique,penetrationPct:Math.max(0,b.armorPenetration-gear(opponent,'armorBoostPct')),
 criticalChancePct:Math.max(0,(technique?b.techniqueCritChance:b.critChance)-gear(opponent,technique?'techCritChanceReduction':'critChanceReduction')),criticalBonusPct:technique?b.techniqueCritDamage:b.critDamage,
 criticalReductionPct:stackedBonus([opponent.stats??{},...opponent.equipment],'criticalDamageReduction',...technique&&mode==='pvp'?['techniqueCriticalReductionPct']:[]),averageDamagePct:gear(p,technique?'averageTechniqueDamagePct':'averageDamagePct')+(technique?0:p.guild.damagePct??0),
 outgoingRacePct:otherRace?gear(p,'raceDamage_'+otherRace)+gear(p,'allRaceDamagePct'):0,incomingRacePct:cut(opponent,...ownRace?['raceReduction_'+ownRace]:[],'damageReductionPct',...gear(p,'weaponWhipSwordStaff')>0?['weaponReduction']:[]),
 extraTechniqueReductionPct:technique?cut(opponent,'extraTechniqueReductionPct'):0,
 techniqueReductionPct:cut(opponent,'techniqueReductionPct','enemyTechniqueAttackReductionPct'),intelligenceReduction:0,guardReduction:0});
 const attributes=['strength','speed','endurance','intelligence','ki'].map(k=>p.attributes[k]);
 const power=attributes.every(Number.isFinite)?attributes.reduce((sum,value)=>sum+value,0):null;
 const attack=(mode==='pvp'?p.competitiveAttack:p.attack.min)*attackLeft;
 if(!Number.isFinite(attack)||attack<0)throw Error('invalid_duel_attack');
 const special=mode==='pvp'?Object.fromEntries(['doubleWinPct','enemyCurrentHpPct','enemyDefensePct','drainBonusHpPct','drainBonusKiPct','criticalDefensePct','criticalAttackPct','agilityPct','healthBlessingPct','freezePct','shadowPct','doubleAttackPct','kiPiercePct','destructionPct','angelDodgePct','bleedResistance'].map(k=>[k,k==='enemyCurrentHpPct'||k==='enemyDefensePct'?cut(p,k):gear(p,k)]).filter(([,n])=>n>0)):{};
 const opening=mode==='pvp'&&p.doubled&&(gear(p,'doubleAllPct')||gear(p,'doubleStrongestPct'))?{attributes,all:gear(p,'doubleAllPct'),best:gear(p,'doubleStrongestPct'),
  attack:p.doubled.competitiveAttack*attackLeft*weak('Strength'),
  armor:p.doubled.armor*weak('Endurance'),hp:p.doubled.maxHp,ki:p.doubled.maxKi}:null;
 // Efekty przemiany włączonej w PvM działają przez całą walkę.
 const passive=mode==='pvm'?p.transformation?.effects:undefined;
 return {moves,...frozen&&{frozen},...opening&&{opening},enemyStatsReductionPct:cut(p,'enemyStatsReductionPct'),fighter:{
 ...passive&&{passive},...p.kiTree&&{kiTree:p.squadSize>1||opponent.squadSize>1?{...p.kiTree,intDuel:undefined}:p.kiTree},
 ...special,...mode==='pvp'&&p.baseHp!=null&&{baseHp:p.baseHp,baseKi:p.baseKi},power, hp:p.maxHp,ki:p.maxKi,attack:attack*weak('Strength'),armor:p.armor*weak('Endurance'),strength:p.attributes.strength*weak('Strength'),endurance:p.attributes.endurance*weak('Endurance'),speed:p.attributes.speed*weak('Speed'),intelligence:p.attributes.intelligence*weak('Intelligence'),kiStat:p.attributes.ki*weak('Ki'),
 ...resolveTechniqueBonuses(p),
 normal:hit(false),technique:hit(true),bleedChancePct:b.bleedChance??0,stunChancePct:b.stunChance,stunResistancePct:b.stunResistance,
 bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{}
 }};
}
// Internal: authorize participants and validate non-technique moves before invoking this adapter.
export async function loadCompetitiveParticipants(c,{characterId,enemyCharacterId,revisionId}){
 if(!characterId||!enemyCharacterId||characterId===enemyCharacterId)throw Error('invalid_duel_opponent');
 const playerMoves=await loadCombatLayoutMoves(c,characterId,revisionId,'pvp');
 const enemyMoves=await loadCombatLayoutMoves(c,enemyCharacterId,revisionId,'pvp');
 const p=await loadPlayerSnapshot(c,characterId,revisionId,{mode:'pvp'});
 const e=await loadPlayerSnapshot(c,enemyCharacterId,revisionId,{mode:'pvp'});
 return {playerEquipment:p.equipment,player:buildDuelParticipant(p,e,await loadDuelTechniqueMoves(c,characterId,revisionId,playerMoves)),enemy:buildDuelParticipant(e,p,await loadDuelTechniqueMoves(c,enemyCharacterId,revisionId,enemyMoves))};
}
