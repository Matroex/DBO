import {legacyBeanRules,validateBeanRules} from '../../dist/domain/world-effects.js';
import {loadGuildBonuses} from './guild-bonuses.mjs';
export const purpleDurationMs=3600000;
export const purpleMoveSpeedPct=50;
export async function readZenEffects(c,id){
 const {rows}=await c.query("SELECT color,expires_at FROM character_zen_effects WHERE character_id=$1",[id]);
 return Object.fromEntries(rows.map(r=>[r.color,new Date(r.expires_at).getTime()]));
}
export async function saveZenExpiry(c,id,color,expiry){
 if(!['green','purple'].includes(color)||!Number.isSafeInteger(expiry)||expiry<0||expiry>253402300799999)throw Error('invalid_zen_effect');
 await c.query('INSERT INTO character_zen_effects(character_id,color,expires_at) VALUES($1,$2,$3) ON CONFLICT(character_id,color) DO UPDATE SET expires_at=EXCLUDED.expires_at',[id,color,new Date(expiry)]);
}
export async function applyManualZen(c,{characterId,color,revisionId}){
 if(!['green','purple'].includes(color))throw Error('item_not_usable');
 // Offline combat must be settled before a manual buff can change its timeline.
 const active=await c.query("SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[characterId]);
 if(active.rowCount)throw Error('zen_battle_active');
 const {rows:[clock]}=await c.query('SELECT clock_timestamp() AS now');
 const now=new Date(clock.now).getTime();
 const {rows:[rules]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='world_beans'",[revisionId]);
 const duration=color==='green'?validateBeanRules(rules?.data??legacyBeanRules).greenDurationMs:purpleDurationMs;
 // „Wydajność” z kwatery wydłuża efekty czasowe.
 const expiresAt=now+Math.round(duration*(1+((await loadGuildBonuses(c,characterId,revisionId)).hq.timePct)/100));
 await saveZenExpiry(c,characterId,color,expiresAt);
 return {color,expiresAt};
}
export function activeZenExpiry(effects,color,now){const expiry=effects[color]??0;return expiry>now?expiry:0;}
