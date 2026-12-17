import {regeneration,validateRegenRules,legacyRegenRules} from '../../dist/domain/world-effects.js';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {saveVitals} from './current-vitals.mjs';
// Regeneracja HP i KI poza walką: co regenMs (world_clock, domyślnie 5 s) postać odzyskuje tyle, ile w walce (world_regeneration), liczone od ostatniego zapisu zdrowia.
// vitals: {hp,ki,maxHp,maxKi} po restoreVitals; p: snapshot postaci. Zapisuje wynik i przesuwa znacznik czasu tylko o policzone tyknięcia.
export async function applyIdleRegeneration(c,characterId,revisionId,p,vitals){
 if(vitals.hp>=vitals.maxHp&&vitals.ki>=vitals.maxKi)return vitals;
 const {rows:[saved]}=await c.query("SELECT floor(extract(epoch from (clock_timestamp()-updated_at))*1000)::bigint AS elapsed FROM character_current_vitals WHERE character_id=$1",[characterId]);
 if(!saved)return vitals;
 // W trakcie walki prawdą są dane walki, więc tu niczego nie dolewamy.
 if((await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[characterId])).rowCount)return vitals;
 const {rows:defs}=await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('world_regeneration','world_clock')",[revisionId]);
 const data=Object.fromEntries(defs.map(r=>[r.definition_id,r.data]));
 const regenMs=Math.max(100,Number(data.world_clock?.regenMs)||5000);
 const ticks=Math.floor(Number(saved.elapsed)/regenMs);
 if(ticks<1)return vitals;
 const amount=regeneration(p.character.level,p.guild?.regen??0,sumEquipment(p.equipment,['hpRegenPct']),sumEquipment(p.equipment,['kiRegenPct']),validateRegenRules(data.world_regeneration??legacyRegenRules));
 const round=n=>Math.round(n*100000)/100000;
 vitals.hp=round(Math.min(vitals.maxHp,vitals.hp+ticks*amount.hp));vitals.ki=round(Math.min(vitals.maxKi,vitals.ki+ticks*amount.ki));
 await c.query('UPDATE character_current_vitals SET hp=$2,ki=$3,updated_at=updated_at+make_interval(secs=>$4) WHERE character_id=$1',[characterId,vitals.hp,vitals.ki,ticks*regenMs/1000]);
 return vitals;
}
// Aktualne HP i KI (zapisane + regeneracja poza walką).
export async function currentVitalsNow(c,characterId,revisionId,p,restore){
 const vitals={hp:p.maxHp,ki:p.maxKi,maxHp:p.maxHp,maxKi:p.maxKi};
 await restore(c,characterId,vitals);
 return applyIdleRegeneration(c,characterId,revisionId,p,vitals);
}
export {saveVitals};
