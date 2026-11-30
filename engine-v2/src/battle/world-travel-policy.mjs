import {readZenEffects,activeZenExpiry,purpleMoveSpeedPct} from '../character/zen-effects.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {characterBonus} from '../../dist/domain/equipment-bonuses.js';

export async function loadWorldMoveSpeedPct(c,characterId){
 const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 if(!revision)throw Error('No published content');
 const snapshot=await loadPlayerSnapshot(c,characterId,revision.id);
 const effects=await readZenEffects(c,characterId);
 return characterBonus([snapshot.stats],snapshot.equipment,['moveSpeedPct'])+(activeZenExpiry(effects,'purple',Date.now())?purpleMoveSpeedPct:0);
}

export function validatePortalRequirements(portal){
 if(portal.requiredLevel!==undefined&&(!Number.isSafeInteger(portal.requiredLevel)||portal.requiredLevel<1||portal.requiredLevel>2147483647))throw Error('invalid_portal_requirements');
 if(portal.requiredQuestId!==undefined&&(typeof portal.requiredQuestId!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(portal.requiredQuestId)))throw Error('invalid_portal_requirements');
 if(portal.requiredQuestStep!==undefined&&(!portal.requiredQuestId||!Number.isSafeInteger(portal.requiredQuestStep)||portal.requiredQuestStep<0||portal.requiredQuestStep>500))throw Error('invalid_portal_requirements');
}
export async function authorizeWorldPortal(c,{characterId,portal}){
 try{validatePortalRequirements(portal);}catch{return false;}
 // Unknown legacy gate formats are never silently bypassed.
 if(portal.questId||portal.requirement||portal.gate)return false;
 if(portal.requiredLevel!==undefined){
  const {rows:[row]}=await c.query('SELECT level FROM characters WHERE id=$1',[characterId]);
  if(!row||Number(row.level)<portal.requiredLevel)return false;
 }
 if(portal.requiredQuestId!==undefined){
  const {rows:[row]}=await c.query('SELECT step_index,completed FROM character_quest_progress WHERE character_id=$1 AND quest_id=$2',[characterId,portal.requiredQuestId]);
  if(!row)return false;
  if(portal.requiredQuestStep===undefined){if(row.completed!==true)return false;}
  else if(Number(row.step_index)<portal.requiredQuestStep)return false;
 }
 return true;
}

export const legacyMovementRules=Object.freeze({basePixelsPerSecond:145});
export function validateMovementRules(r){
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==1||typeof r.basePixelsPerSecond!=='number'||!Number.isFinite(r.basePixelsPerSecond)||r.basePixelsPerSecond<1||r.basePixelsPerSecond>10000)throw Error('invalid_content_definition');
 return {basePixelsPerSecond:r.basePixelsPerSecond};
}
export async function loadMovementRules(c){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='movement'");
 return validateMovementRules(row?.data??legacyMovementRules);
}
