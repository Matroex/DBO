import {legacyActiveSkillRules,validateActiveSkillRules} from '../../dist/domain/turn.js';
import {randomInt} from 'node:crypto';
import {validateCombatRules} from '../../dist/domain/combat.js';
import {validateTechniqueRules} from '../../dist/domain/techniques.js';
import {validateDuelRules,simulateDuel} from '../../dist/domain/duel.js';
import {loadCompetitiveParticipants} from './duel-participants.mjs';
import {loadDuelTechniqueMoves,resolveKiCosts} from './duel-techniques.mjs';
import {recordBattle} from './repository.mjs';
import {deliverMail} from '../character/mail.mjs';
import {addMedalProgress} from '../character/medals.mjs';
import {recordOrbDuel,collectOrbProgress,duelDamage} from '../inventory/ki-orb.mjs';
import {battleParticipants,battleAction} from './battle-report.mjs';

// Internal only: participants must be assembled by trusted server code, never HTTP input.
export async function resolveRecordedDuel(pool,{characterId,revisionId,mode,player,enemy,enemyCharacterId,reportLabel,skipReport=false,presetParticipants=null,frag=false},random=()=>randomInt(0,1000000000)/1000000000){
 if(!['story','pvp','tournament','mob','boss','dungeon'].includes(mode))throw Error('Invalid battle mode');
 const q=await pool.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('hit','techniques','duel','active_skills')",[revisionId]);
 const config=Object.fromEntries(q.rows.map(x=>[x.definition_id,x.data]));
 const competitive=['pvp','tournament'].includes(mode);
 // Walki gildyjne o planety składają uczestników same (suma członków); to zaufany kod serwera, nigdy dane z HTTP.
 const participants=presetParticipants??(competitive?await loadCompetitiveParticipants(pool,{characterId,enemyCharacterId,revisionId}):{player:{...player,moves:resolveKiCosts(await loadDuelTechniqueMoves(pool,characterId,revisionId,player.moves),player.fighter?.ki)},enemy});
 const {player:verifiedPlayer,enemy:verifiedEnemy}=participants;
 const result=simulateDuel(validateCombatRules(config.hit),validateTechniqueRules(config.techniques),validateDuelRules(config.duel),verifiedPlayer,verifiedEnemy,competitive?'pvp':'pvm',random,validateActiveSkillRules(config.active_skills??legacyActiveSkillRules));
 if(mode==='pvp'&&!presetParticipants&&result.outcome!=='draw'){
  const [winner,loser]=result.outcome==='win'?[result.player,result.enemy]:[result.enemy,result.player];
  if(winner.doubleWinPct>0&&random()*100<winner.doubleWinPct)result.doubleWin=true;
  if(loser.shadowPct>0&&random()*100<loser.shadowPct)result.shadow=true;
 }
 const battleId=await recordBattle(pool,{characterId,revisionId,mode,outcome:result.outcome,rounds:result.rounds,result});
 // Medale: obrażenia zadane i przyjęte w PvP (turnieje się nie liczą); przyjęte tylko gdy nie poległeś.
 if(mode==='pvp'&&!presetParticipants){
  let dealt=0,tech=0,taken=0;
  for(const turn of result.log??[])for(const ev of turn.events??[]){
   const d=Number(ev.damage)||0;if(d<=0)continue;
   if(ev.kind==='hit'||ev.kind==='technique'){if(turn.side==='player'){dealt+=d;if(ev.kind==='technique')tech+=d;}else taken+=d;}
   else if(ev.kind==='bleedTick'){if(turn.side==='enemy')dealt+=d;else taken+=d;}
  }
  await addMedalProgress(pool,characterId,'pvp_damage',dealt);await addMedalProgress(pool,characterId,'pvp_tech_damage',tech);
  if(result.outcome!=='loss')await addMedalProgress(pool,characterId,'damage_taken',taken);
 }
 // Kula Energii KI: pojedynek z graczem liczy się obu stronom; walki drużynowe (presetParticipants) się nie liczą.
 if(!presetParticipants){
  if(competitive)for(const [id,other,side,win] of [[characterId,enemyCharacterId,'player','win'],[enemyCharacterId,characterId,'enemy','loss']])
   await recordOrbDuel(pool,id,{opponentId:other,won:result.outcome===win,frag,damage:{fight:battleId,total:duelDamage(result.log,side)}});
  else await collectOrbProgress(pool,characterId,{damage:{fight:battleId,total:duelDamage(result.log,'player')}});
 }
 // Raport z walki trafia do zakładki „Raporty” w Poczcie gracza.
 const label=reportLabel??{pvp:'Arena',tournament:'Turniej',story:'Walka fabularna'}[mode];
 if(label&&!skipReport){
  const outcomeText={win:'Wygrana',loss:'Porażka',draw:'Remis'}[result.outcome]??result.outcome;
  const opponent=verifiedEnemy?.name?' z '+String(verifiedEnemy.name).slice(0,60):'';
  await deliverMail(pool,{recipientId:characterId,senderLabel:'Raport',kind:'report',subject:(label+': '+outcomeText.toLowerCase()+opponent).slice(0,200),body:label+'\nWynik: '+outcomeText+opponent+'\nLiczba rund: '+result.rounds,action:battleAction(battleId,await battleParticipants(pool,{characterId,enemyCharacterId:competitive?enemyCharacterId:null,enemyName:verifiedEnemy?.name}),{role:null,result:result.outcome})});
 }
 return {battleId,...result};
}
