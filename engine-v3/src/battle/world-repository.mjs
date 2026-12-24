import {travelling} from '../character/travel.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {restoreVitals,saveVitals} from '../character/current-vitals.mjs';
import {bossAvailability,bossLimitBonus} from './boss-availability.mjs';
import {attachWorldBossBattle} from './world-boss.mjs';
import {powerTowerEncounterId} from './power-tower.mjs';
// Internal service only. The caller must authorize the character and construct state from trusted content.
function validateState(s){
 if(!s||typeof s!=='object'||!['running','finished'].includes(s.status)||!Number.isFinite(s.started)||!Number.isFinite(s.processedThrough)||s.processedThrough<s.started||!Array.isArray(s.enemies)||!s.hero)throw Error('Invalid world battle state');
}
// Jedna blokada dla każdej nowej walki atakującego (mapa, obie Wieże, PvP): trening, rozwój duchowy, lot i trwająca walka.
// Wyjątek: wspinaczkę w Wieży Mocy można zacząć w trakcie treningu i rozwoju duchowego ([51]).
// Wywołujący trzyma już blokadę wiersza postaci.
export async function assertFreeToFight(c,characterId,{climb=false}={}){
 await settleSpiritJob(c,characterId,{onlyExpired:true});
 const busy=!climb&&(await c.query("SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active'",[characterId])).rowCount;
 if(busy||await travelling(c,characterId))throw Error('activity_busy');
 if(await findRunningWorldBattle(c,characterId))throw Error('world_battle_busy');
}
export async function startWorldBattle(pool,{characterId,revisionId,encounterId,state,accountId,prepare}){
 const c=await pool.connect();
 try{await c.query('BEGIN');
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 AND ($2::uuid IS NULL OR account_id=$2) FOR UPDATE',[characterId,accountId??null]);if(!lock.rowCount)throw Error('Character missing');
 await assertFreeToFight(c,characterId,{climb:encounterId===powerTowerEncounterId});
 const pending=await c.query("SELECT id FROM active_world_battles WHERE character_id=$1 AND status='finished' AND state->'lootClaimed' IS DISTINCT FROM 'true'::jsonb AND CASE WHEN jsonb_typeof(state->'pendingLoot')='array' THEN jsonb_array_length(state->'pendingLoot')>0 ELSE false END LIMIT 1",[characterId]);
 if(pending.rowCount)throw Error('world_loot_pending');
 if(prepare){const prepared=await prepare(c,{characterId,encounterId});revisionId=prepared.revisionId;state=prepared.state;}
 validateState(state);if(state.status!=='running')throw Error('Battle must start running');
 // Wieża Mocy jest odizolowana: start z pełnym HP i KI i bez zapisu ich do postaci (inaczej start i przerwanie leczyłoby za darmo).
 if(state.mode!=='tower')await restoreVitals(c,characterId,state.hero);
 if(state.hero.hp<=0)throw Error('Character has no HP');
 if(state.mode==='boss'&&!state.worldBoss){
 const defs=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND ((kind='enemy' AND definition_id=$2) OR (kind='combat_rules' AND definition_id='boss_daily'))",[revisionId,encounterId]);
 const data=Object.fromEntries(defs.rows.map(x=>[x.definition_id,x.data]));const rules=data.boss_daily;
 if(data[encounterId]?.mode!=='boss'||!Number.isSafeInteger(rules?.maxWins)||rules.maxWins<1||typeof rules.timeZone!=='string')throw Error('Invalid boss rules');
 const used=Number((await c.query("SELECT count(*)+COALESCE((SELECT used FROM legacy_boss_daily_usage WHERE character_id=$1 AND boss_id=$2 AND victory_day=(now() AT TIME ZONE $3)::date),0) AS count FROM boss_victories WHERE character_id=$1 AND boss_id=$2 AND victory_day=(now() AT TIME ZONE $3)::date",[characterId,encounterId,rules.timeZone])).rows[0].count);
 if(used>=rules.maxWins+await bossLimitBonus(c,characterId,revisionId))throw Error('Daily boss victory limit');
 if((await bossAvailability(c,{characterId,bossId:encounterId,revisionId})).respawnAt)throw Error('boss_respawning');
 }
 const q=await c.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state) VALUES($1,$2,$3,$4::jsonb) RETURNING *",[characterId,revisionId,encounterId,JSON.stringify(state)]);
 if(state.mode!=='tower')await saveVitals(c,characterId,state.hero);
 if(state.worldBoss)await attachWorldBossBattle(c,state.worldBoss.id,q.rows[0].id);
 await c.query('COMMIT');return q.rows[0];
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function updateWorldBattle(pool,{characterId,battleId,accountId},advance){
 const c=await pool.connect();
 try{await c.query('BEGIN');
 const lock=await c.query('SELECT id FROM characters WHERE id=$1 AND ($2::uuid IS NULL OR account_id=$2) FOR UPDATE',[characterId,accountId??null]);if(!lock.rowCount)throw Error('Character missing');
 const q=await c.query('SELECT * FROM active_world_battles WHERE id=$1 AND character_id=$2 FOR UPDATE',[battleId,characterId]);const row=q.rows[0];if(!row)throw Error('Battle missing');
 if(row.status==='finished'){await c.query('COMMIT');return row;}
 // The callback may debit inventory and grant rewards using this same transaction.
 const state=await advance(c,structuredClone(row.state),row);validateState(state);
 if(state.started!==row.state.started||state.processedThrough<row.state.processedThrough)throw Error('Invalid battle clock transition');
 const saved=await c.query('UPDATE active_world_battles SET state=$2::jsonb,status=$3,version=version+1,updated_at=now() WHERE id=$1 RETURNING *',[battleId,JSON.stringify(state),state.status]);
 if(state.mode!=='tower')await saveVitals(c,characterId,state.hero);
 await c.query('COMMIT');return saved.rows[0];
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function findRunningWorldBattle(c,characterId){
 const q=await c.query("SELECT * FROM active_world_battles WHERE character_id=$1 AND status='running'",[characterId]);return q.rows[0]??null;
}
