import {loadSpiritBonuses,spiritRewardModifiers} from '../character/spirit.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
// Dostępność bossa jak w main (world.js bossAvailability): dzienny limit zwycięstw oraz
// odrodzenie 30 min po ostatnim zwycięstwie, skracane przez Rozwój Duchowy i „Czas odnowienia bossa”.
export const bossRespawnBaseMinutes=30;
// Bonus „Dzienny limit walk z bossami” z założonego sprzętu PvM (Zagubiony Zwój wzmocnienia).
// `equipment`: sprzęt z migawki PvM już odczytanej w tej samej transakcji i rewizji; bez niego czytamy migawkę.
export async function bossLimitBonus(c,characterId,revisionId,equipment=/** @type {any[]|undefined} */(undefined)){
 equipment??=(await loadPlayerSnapshot(c,characterId,revisionId)).equipment;
 return Math.max(0,Math.trunc(Number(sumEquipment(equipment,['bossDailyLimit']))||0));
}
export async function bossAvailability(c,{characterId,bossId,revisionId,now=Date.now(),equipment=/** @type {any[]|undefined} */(undefined),rules=/** @type {any} */(undefined)}){
 equipment??=(await loadPlayerSnapshot(c,characterId,revisionId)).equipment;
 rules??=(await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='boss_daily'",[revisionId])).rows[0]?.data;
 if(!Number.isSafeInteger(rules?.maxWins)||rules.maxWins<1||typeof rules.timeZone!=='string')throw Error('Invalid boss rules');
 const used=Number((await c.query('SELECT count(*)+COALESCE((SELECT used FROM legacy_boss_daily_usage WHERE character_id=$1 AND boss_id=$2 AND victory_day=(now() AT TIME ZONE $3)::date),0) AS count FROM boss_victories WHERE character_id=$1 AND boss_id=$2 AND victory_day=(now() AT TIME ZONE $3)::date',[characterId,bossId,rules.timeZone])).rows[0].count);
 const base=Number.isFinite(rules.respawnMinutes)&&rules.respawnMinutes>=0?rules.respawnMinutes:bossRespawnBaseMinutes;
 const spirit=spiritRewardModifiers(await loadSpiritBonuses(c,characterId)).bossRespawnMinutes;
 const minutes=Math.max(0,base-spirit-(Number(sumEquipment(equipment,['bossRespawnMinutes']))||0));
 // Odliczać może tylko zwycięstwo z ostatnich `minutes`, więc starszych dni nie czytamy (boss_victories_daily_idx).
 // Doba zapasu: victory_day jest datą w strefie zasad, a ta granica datą UTC.
 const since=new Date(Math.max(0,now-minutes*60000-86400000)).toISOString().slice(0,10);
 const {rows:[last]}=await c.query('SELECT max(b.created_at) AS at FROM boss_victories v JOIN battle_records b ON b.id=v.battle_id WHERE v.character_id=$1 AND v.boss_id=$2 AND v.victory_day>=$3',[characterId,bossId,since]);
 let respawnAt=null;
 const {rows:[hero]}=await c.query('SELECT boss_reset_at FROM characters WHERE id=$1',[characterId]);
 // Magiczna Fasolka kasuje odliczanie po wcześniejszych zwycięstwach.
 if(last?.at&&!(hero?.boss_reset_at&&new Date(last.at)<=new Date(hero.boss_reset_at))){
  const at=new Date(last.at).getTime()+minutes*60000;
  if(at>now)respawnAt=at;
 }
 const maxWins=rules.maxWins+await bossLimitBonus(c,characterId,revisionId,equipment);
 return {maxWins,remaining:Math.max(0,maxWins-used),respawnAt};
}
