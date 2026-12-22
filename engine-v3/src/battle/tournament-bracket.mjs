import {randomInt} from 'node:crypto';
import {validateCombatRules} from '../../dist/domain/combat.js';
import {validateTechniqueRules} from '../../dist/domain/techniques.js';
import {simulateDuel,validateDuelRules} from '../../dist/domain/duel.js';
import {legacyActiveSkillRules,validateActiveSkillRules} from '../../dist/domain/turn.js';
import {buildDuelParticipant} from './duel-participants.mjs';
import {tournamentCapacity,tournamentCategory} from './tournament-rules.mjs';
const secureRandom=()=>randomInt(0,1000000000)/1000000000;
const publicEntry=e=>({id:e.id,name:e.name,npc:e.npc,level:e.level});
function npcSnapshot(){
 const bonuses={armorPenetration:0,techniqueCritChance:0,critChance:0,techniqueCritDamage:0,critDamage:0,criticalDamageReduction:0,stunChance:0,stunResistance:0};
 return {character:{race_id:'npc'},attributes:{strength:5,speed:5,endurance:5,intelligence:0,ki:0},competitiveAttack:3,attack:{min:3},armor:5,maxHp:5,maxKi:5,stats:{},skills:{techniqueAttack:0},questBonuses:{techniqueDamagePct:0},guild:{damagePct:0},equipment:[],bonuses};
}
export function buildTournamentBracket(category,entrants,config,random=secureRandom){
 tournamentCategory(category);
 if(!Array.isArray(entrants)||entrants.length>tournamentCapacity)throw Error('invalid_tournament_entrants');
 const hit=validateCombatRules(config.hit),techniques=validateTechniqueRules(config.techniques),duel=validateDuelRules(config.duel),active=validateActiveSkillRules(config.active_skills??legacyActiveSkillRules);
 const players=entrants.map(e=>{
  if(!e||typeof e.character_id!=='string'||typeof e.name!=='string'||!Number.isInteger(e.level)||!e.participant?.snapshot||!Array.isArray(e.participant.moves))throw Error('invalid_tournament_entrants');
  return {id:e.character_id,name:e.name,level:e.level,npc:false,snapshot:e.participant.snapshot,moves:e.participant.moves};
 });
 if(new Set(players.map(p=>p.id)).size!==players.length)throw Error('invalid_tournament_entrants');
 while(players.length<tournamentCapacity)players.push({id:'npc-'+category+'-'+players.length,name:'Zawodnik Turnieju',level:1,npc:true,snapshot:npcSnapshot(),moves:[]});
 const draw=()=>{const value=random();if(!Number.isFinite(value)||value<0||value>=1)throw Error('invalid_random');return value;};
 for(let i=players.length-1;i>0;i--){const j=Math.floor(draw()*(i+1));[players[i],players[j]]=[players[j],players[i]];}
 const start=players.map((e,i)=>({...publicEntry(e),position:i+1}));
 let current=players;const rounds=[];
 while(current.length>1){
  const matches=[],winners=[];
  for(let i=0;i<current.length;i+=2){
   const a=current[i],b=current[i+1];
   const p=buildDuelParticipant(a.snapshot,b.snapshot,a.moves),e=buildDuelParticipant(b.snapshot,a.snapshot,b.moves);
   const result=simulateDuel(hit,techniques,duel,p,e,'pvp',draw,active);
   const winner=result.outcome==='win'?a:result.outcome==='loss'?b:draw()<.5?a:b;
   matches.push({a:publicEntry(a),b:publicEntry(b),winnerId:winner.id,draw:result.outcome==='draw',start:result.start,log:result.log});
   winners.push(winner);
  }
  rounds.push(matches);current=winners;
 }
 return {start,rounds,winner:publicEntry(current[0])};
}
export async function loadTournamentCombatRules(c,revisionId){
 const {rows}=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('hit','techniques','duel','active_skills')",[revisionId]);
 return Object.fromEntries(rows.map(x=>[x.definition_id,x.data]));
}
