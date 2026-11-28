import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {loadCombatLayoutMoves} from './combat-layout.mjs';
import {loadDuelTechniqueMoves} from './duel-techniques.mjs';

const raceKey=value=>({saiyan:'saiyan',sayan:'saiyan',ziemianin:'earthling',earthling:'earthling','człowiek':'earthling',nameczanin:'namekian',namekian:'namekian','demon mrozu':'frostDemon',frostdemon:'frostDemon',majin:'majin'})[String(value??'').trim().toLowerCase()];
const gear=(p,...keys)=>sumEquipment(p.equipment,keys);
export function buildDuelParticipant(p,opponent,moves,{mode='pvp'}={}){
 const b=p.bonuses,ob=opponent.bonuses,ownRace=raceKey(p.character.race_id),otherRace=raceKey(opponent.character.race_id);
 const hit=technique=>({attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique,penetrationPct:b.armorPenetration,
 criticalChancePct:technique?b.techniqueCritChance:b.critChance,criticalBonusPct:technique?b.techniqueCritDamage:b.critDamage,
 criticalReductionPct:ob.criticalDamageReduction,averageDamagePct:gear(p,technique?'averageTechniqueDamagePct':'averageDamagePct')+(technique?0:p.guild.damagePct??0),
 outgoingRacePct:otherRace?gear(p,'raceDamage_'+otherRace):0,incomingRacePct:ownRace?gear(opponent,'raceReduction_'+ownRace):0,
 techniqueReductionPct:gear(opponent,'techniqueReductionPct'),intelligenceReduction:0,guardReduction:0});
 const fixed=(p.stats.techniqueAttack??0)+gear(p,'techniqueAttack','techniquePower')+p.skills.techniqueAttack;
 const attributes=['strength','speed','endurance','intelligence','ki'].map(k=>p.attributes[k]);
 const power=attributes.every(Number.isFinite)?attributes.reduce((sum,value)=>sum+value,0):null;
 const attack=mode==='pvp'?p.competitiveAttack:p.attack.min;
 if(!Number.isFinite(attack)||attack<0)throw Error('invalid_duel_attack');
 return {moves,enemyStatsReductionPct:gear(p,'enemyStatsReductionPct'),fighter:{
 power, hp:p.maxHp,ki:p.maxKi,attack,armor:p.armor,speed:p.attributes.speed,intelligence:p.attributes.intelligence,kiStat:p.attributes.ki,
 techniquePvm:fixed,techniquePvp:fixed+(p.stats.techniqueAttackMax??0)+gear(p,'techniqueAttackMax'),
 techniqueValuePct:gear(p,'techniqueValuePct'),techniqueDamagePct:(p.stats.techniqueDamageBonusPct??0)+gear(p,'techniqueDamageBonusPct')+p.questBonuses.techniqueDamagePct,
 normal:hit(false),technique:hit(true),stunChancePct:b.stunChance,stunResistancePct:b.stunResistance,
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
 return {player:buildDuelParticipant(p,e,await loadDuelTechniqueMoves(c,characterId,revisionId,playerMoves)),enemy:buildDuelParticipant(e,p,await loadDuelTechniqueMoves(c,enemyCharacterId,revisionId,enemyMoves))};
}
