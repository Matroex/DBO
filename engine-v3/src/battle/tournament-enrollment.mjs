import {loadCompetitiveRules} from '../content/competitive-rules.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {tournamentClock,tournamentCategory,tournamentFee,tournamentCapacity} from './tournament-rules.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {loadCombatLayoutMoves} from './combat-layout.mjs';
import {loadDuelTechniqueMoves} from './duel-techniques.mjs';
import {defaultItemQuality} from '../content/item-definition.mjs';
import {changeWallet} from '../economy/wallet.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Internal clock injection for database tests; never exposed through HTTP.
export async function enrollTournament(pool,accountId,characterId,category,{clock=tournamentClock,expectedRevisionId=null}={}){
 const bounds=tournamentCategory(category);
 if(typeof characterId!=='string'||!uuid.test(characterId))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const time=await clock(c);
  // Day lock precedes character locks in both enrollment and resolution. Enrollments share it (the tournament row
  // guards capacity, the character row double entry); settlement takes it exclusively.
  await c.query("SELECT pg_advisory_xact_lock_shared(hashtextextended('tournament:'||$1,0))",[time.day]);
  const {rows:[character]}=await c.query('SELECT id,name,level FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!character)throw Error('not_found');
  const {rows:[existing]}=await c.query('SELECT t.id,t.category FROM tournament_entrants e JOIN tournaments t ON t.id=e.tournament_id WHERE e.character_id=$1 AND t.day=$2',[characterId,time.day]);
  if(existing){
   if(existing.category!==category)throw Error('tournament_already_enrolled');
   await c.query('COMMIT');return {tournamentId:existing.id,category,replayed:true};
  }
  const admitted=await clock(c);
  if(admitted.day!==time.day||admitted.phase!=='open')throw Error('tournament_registration_closed');
  if(character.level<bounds.min||character.level>bounds.max)throw Error('tournament_level');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('missing_content');
  await c.query('INSERT INTO tournaments(day,category,revision_id) VALUES($1,$2,$3) ON CONFLICT(day,category) DO NOTHING',[time.day,category,revision.id]);
  const {rows:[t]}=await c.query('SELECT id,revision_id,finished_at FROM tournaments WHERE day=$1 AND category=$2 FOR UPDATE',[time.day,category]);
  if(t.finished_at)throw Error('tournament_registration_closed');
  if(expectedRevisionId!==null&&t.revision_id!==expectedRevisionId)throw Error('tournament_revision_conflict');
  const {tournament:config}=await loadCompetitiveRules(c,t.revision_id),rules=config.categories[category];
  const {rows:[count]}=await c.query('SELECT count(*)::int AS n FROM tournament_entrants WHERE tournament_id=$1',[t.id]);
  if(count.n>=tournamentCapacity)throw Error('tournament_full');
  const {rows:[reward]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[t.revision_id,rules.chest]);
  if(!defaultItemQuality(reward?.data)||typeof reward.data.stackable!=='boolean')throw Error('missing_content');
  await settleSpiritJob(c,characterId);
  const snapshot=await loadPlayerSnapshot(c,characterId,t.revision_id,{mode:'pvp'});
  const layout=await loadCombatLayoutMoves(c,characterId,t.revision_id,'pvp');
  const moves=await loadDuelTechniqueMoves(c,characterId,t.revision_id,layout);
  if(config.fee>0)await changeWallet(c,{characterId,currencyId:'gold',delta:-BigInt(config.fee),operationId:t.id,reason:'tournament_entry'});
  await c.query('INSERT INTO tournament_entrants(tournament_id,character_id,name,level,participant) VALUES($1,$2,$3,$4,$5::jsonb)',[t.id,characterId,character.name,character.level,JSON.stringify({snapshot,moves})]);
  await c.query('COMMIT');return {tournamentId:t.id,category,replayed:false};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
