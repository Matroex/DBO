import {dragonReward} from '../character/streak.mjs';
import {loadCompetitiveRules} from '../content/competitive-rules.mjs';
import {randomUUID} from 'node:crypto';
import {tournamentClock,tournamentCategory,tournamentGoldReward} from './tournament-rules.mjs';
import {buildTournamentBracket,loadTournamentCombatRules} from './tournament-bracket.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {grantItem,defaultBagCapacity} from '../inventory/repository.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {deliverMail} from '../character/mail.mjs';
import {addMedalProgress} from '../character/medals.mjs';
import {recordOrbDuel,duelDamage} from '../inventory/ki-orb.mjs';
import {recordHunterProgress} from '../character/hunter-progress.mjs';
import {changeDashboardMetric} from '../character/dashboard-metrics.mjs';
// Server-only settlement. The clock and randomness are injectable only for tests.
export async function settleTournament(pool,day,category,{clock=tournamentClock,random}={}){
 tournamentCategory(category);
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended('tournament:'||$1,0))",[day]);
  const time=await clock(c);
  if(day>time.day||(day===time.day&&time.phase!=='closed'))throw Error('tournament_not_closed');
  const {rows:[t]}=await c.query('SELECT * FROM tournaments WHERE day=$1 AND category=$2 FOR UPDATE',[day,category]);
  if(!t){await c.query('COMMIT');return {result:null};}
  if(t.result){await c.query('COMMIT');return {tournamentId:t.id,result:t.result,replayed:true};}
  const {rows:entrants}=await c.query('SELECT character_id,name,level,participant FROM tournament_entrants WHERE tournament_id=$1 ORDER BY character_id',[t.id]);
  const {tournament:rewardRules}=await loadCompetitiveRules(c,t.revision_id),rules=rewardRules.categories[category];
  const config=await loadTournamentCombatRules(c,t.revision_id);
  const result=buildTournamentBracket(category,entrants,config,random);
  if(!result.winner.npc){
   const characterId=result.winner.id;
   const locked=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
   if(!locked.rowCount)throw Error('not_found');
   const {rows:[definition]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[t.revision_id,rules.chest]);
   const qualityId=defaultItemQuality(definition?.data);
   if(!qualityId)throw Error('missing_tournament_reward');
   if(rewardRules.goldReward>0)await changeWallet(c,{characterId,currencyId:'gold',delta:BigInt(rewardRules.goldReward),operationId:randomUUID(),reason:'tournament_win'});
   if(rules.premium>0)await changeWallet(c,{characterId,currencyId:'dragon_coin',delta:await dragonReward(c,characterId,rules.premium),operationId:t.id,reason:'tournament_win'});
   await changeDashboardMetric(c,{characterId,metric:'tournaments',delta:1n,operationId:t.id});
   await addMedalProgress(c,characterId,'tournaments');
   // Keep the legacy direct inventory grant; mail is a fallback when the bag is full.
   await c.query('SAVEPOINT tournament_chest');
   try{
    await grantItem(c,{characterId,revisionId:t.revision_id,definitionId:rules.chest,qualityId,quantity:1,capacity:defaultBagCapacity});
   }catch(e){
    await c.query('ROLLBACK TO SAVEPOINT tournament_chest');
    if(e.message!=='Inventory full')throw e;
    await deliverMail(c,{recipientId:characterId,senderLabel:'Turniej',subject:'Nagroda za zwycięstwo',body:'Skrzynka turniejowa — brak wolnego miejsca w ekwipunku.',attachment:{definitionId:rules.chest,qualityId,quantity:1}});
   }
   await c.query('RELEASE SAVEPOINT tournament_chest');
   await c.query('INSERT INTO tournament_awards(tournament_id,character_id) VALUES($1,$2)',[t.id,characterId]);
  }
  // Daily quest PvP: każda wygrana walka turniejowa (NPC nie mają zadań).
  const npc=new Set(result.start.filter(p=>p.npc).map(p=>p.id));
  for(const match of result.rounds.flat())if(!npc.has(match.winnerId))await recordHunterProgress(c,{characterId:match.winnerId,type:'pvp'});
  // Kula Energii KI: walki turniejowe z graczami; remis rozstrzygnięty losem nie jest wygranym pojedynkiem.
  for(const [round,match] of result.rounds.flat().entries())for(const [me,other,side] of [[match.a,match.b,'player'],[match.b,match.a,'enemy']])
   if(!me.npc&&!other.npc)await recordOrbDuel(c,me.id,{opponentId:other.id,won:!match.draw&&match.winnerId===me.id,damage:{fight:t.id+':'+round,total:duelDamage(match.log,side)}});
  await c.query('UPDATE tournaments SET result=$2::jsonb,winner=$3::jsonb,finished_at=now() WHERE id=$1',[t.id,JSON.stringify(result),JSON.stringify(result.winner)]);
  await c.query('COMMIT');return {tournamentId:t.id,result,replayed:false};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
