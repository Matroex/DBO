import {legacyActiveSkillRules,validateActiveSkillRules} from '../../dist/domain/turn.js';
import {randomInt} from 'node:crypto';
import {validateCombatRules} from '../../dist/domain/combat.js';
import {validateTechniqueRules} from '../../dist/domain/techniques.js';
import {validateDuelRules,simulateDuel} from '../../dist/domain/duel.js';
import {loadCompetitiveParticipants} from './duel-participants.mjs';
import {loadDuelTechniqueMoves} from './duel-techniques.mjs';
import {recordBattle} from './repository.mjs';
import {deliverMail} from '../character/mail.mjs';

// Internal only: participants must be assembled by trusted server code, never HTTP input.
export async function resolveRecordedDuel(pool,{characterId,revisionId,mode,player,enemy,enemyCharacterId},random=()=>randomInt(0,1000000000)/1000000000){
 if(!['story','pvp','tournament','mob','boss','dungeon'].includes(mode))throw Error('Invalid battle mode');
 const q=await pool.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('hit','techniques','duel','active_skills')",[revisionId]);
 const config=Object.fromEntries(q.rows.map(x=>[x.definition_id,x.data]));
 const competitive=['pvp','tournament'].includes(mode);
 const participants=competitive?await loadCompetitiveParticipants(pool,{characterId,enemyCharacterId,revisionId}):{player:{...player,moves:await loadDuelTechniqueMoves(pool,characterId,revisionId,player.moves)},enemy};
 const {player:verifiedPlayer,enemy:verifiedEnemy}=participants;
 const result=simulateDuel(validateCombatRules(config.hit),validateTechniqueRules(config.techniques),validateDuelRules(config.duel),verifiedPlayer,verifiedEnemy,competitive?'pvp':'pvm',random,validateActiveSkillRules(config.active_skills??legacyActiveSkillRules));
 const battleId=await recordBattle(pool,{characterId,revisionId,mode,outcome:result.outcome,rounds:result.rounds,result});
 // Raport z walki trafia do zakładki „Raporty” w Poczcie gracza.
 const label={pvp:'Arena',tournament:'Turniej',story:'Walka fabularna'}[mode];
 if(label){
  const outcomeText={win:'Wygrana',loss:'Porażka',draw:'Remis'}[result.outcome]??result.outcome;
  const opponent=verifiedEnemy?.name?' z '+String(verifiedEnemy.name).slice(0,60):'';
  await deliverMail(pool,{recipientId:characterId,senderLabel:'Raport',kind:'report',subject:(label+': '+outcomeText.toLowerCase()+opponent).slice(0,200),body:label+'\nWynik: '+outcomeText+opponent+'\nLiczba rund: '+result.rounds});
 }
 return {battleId,...result};
}
