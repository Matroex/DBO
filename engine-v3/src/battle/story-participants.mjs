import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {buildDuelParticipant} from './duel-participants.mjs';
import {loadCombatLayoutMoves} from './combat-layout.mjs';
import {loadDuelTechniqueMoves} from './duel-techniques.mjs';

export function storyEnemySnapshot(enemy){
 if(!enemy||typeof enemy.race!=='string'||!enemy.race.trim())throw Error('quest_enemy_invalid');
 for(const k of ['attack','defense','speed','intelligence','ki','hp','maxKi'])if(!Number.isFinite(enemy[k])||enemy[k]<0||(k==='hp'&&enemy[k]===0))throw Error('quest_enemy_invalid');
 return {character:{race_id:enemy.race},attributes:{strength:enemy.strength,endurance:enemy.endurance,speed:enemy.speed,intelligence:enemy.intelligence,ki:enemy.ki},
 attack:{min:enemy.attack,max:enemy.attack},armor:enemy.defense,maxHp:enemy.hp,maxKi:enemy.maxKi,
 equipment:[],stats:{},guild:{damagePct:0},skills:{techniqueAttack:0},questBonuses:{techniqueDamagePct:0},
 bonuses:{armorPenetration:0,techniqueCritChance:0,critChance:0,techniqueCritDamage:0,critDamage:0,criticalDamageReduction:0,stunChance:0,stunResistance:0}};
}
// The quest step is the authoritative encounter definition, including GM edits.
export async function loadStoryParticipants(c,{characterId,revisionId,step}){
 if(step?.requirement!=='story'||step.scriptedDefeat)throw Error('quest_step_unsupported');
 const npc=storyEnemySnapshot(step.enemy);
 const p=await loadPlayerSnapshot(c,characterId,revisionId,{mode:'pvm',pve:true});
 const moves=await loadCombatLayoutMoves(c,characterId,revisionId,'story');
 return {player:buildDuelParticipant(p,npc,await loadDuelTechniqueMoves(c,characterId,revisionId,moves),{mode:'pvm'}),enemy:buildDuelParticipant(npc,p,[],{mode:'pvm'})};
}
