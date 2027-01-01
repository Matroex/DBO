import {knowledgeRuleId,defaultKnowledgeRules} from './knowledge-rules.mjs';
import {legacyMarketRules} from './market-rules.mjs';
import {legacyPowerTowerRules} from './power-tower-rules.mjs';
import {legacyHighTowerRules} from './high-tower-rules.mjs';
import {legacyUpgradeTuning} from './upgrade-definition.mjs';
import {legacyGuildRules} from './guild-rules.mjs';
import {legacyCompetitiveRules} from './competitive-rules.mjs';
import {legacyDailyRules} from './daily-rules.mjs';
import {legacyUsableRules} from './usable-rules.mjs';
import {legacySpiritRules} from '../character/spirit.mjs';
import {validateItemEdit} from './item-definition.mjs';
import {findReferences} from './studio-references.mjs';
import {validateStudioDefinition,editableStudioKinds} from './studio-validators.mjs';
// Use existing versioned content tables, not parallel copies of gameplay definitions.
// Draft access is internal; HTTP authorization and publication are separate.
export class ContentStudioRepository{
 constructor(pool){this.pool=pool;}
 async published(){
  const {rows:[revision]}=await this.pool.query("SELECT id,revision,schema_version FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('content_revision_missing');return revision;
 }
 async revision(id){
  const {rows:[row]}=await this.pool.query('SELECT id,revision,status,parent_revision_id FROM content_revisions WHERE id=$1',[id]);
  if(!row)throw Error('content_revision_missing');return row;
 }
 async definitions(revisionId){
  const {rows}=await this.pool.query('SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1 ORDER BY kind,definition_id',[revisionId]);return rows;
 }
 async createDraft(expectedPublishedId){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(21472040)');
   const {rows:[base]}=await c.query("SELECT id,schema_version FROM content_revisions WHERE status='published' FOR NO KEY UPDATE");
   if(!base||base.id!==expectedPublishedId)throw Error('content_revision_conflict');
   const {rows:[draft]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) VALUES($1,$2) RETURNING id,revision,schema_version',[base.schema_version,base.id]);
   await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2',[draft.id,base.id]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','training',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({bodyBase:0,soulBase:0,levelFactor:5,hourMultiplier:1.1})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','spirit',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacySpiritRules)]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','skills',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({levelsPerPoint:5})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','movement',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({basePixelsPerSecond:145})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','passive_skills',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({"stats":50,"attack":5,"trainingBase":1,"trainingResult":1,"critDamage":0.1,"techCritDamage":0.5,"techniqueAttack":10,"techCritChance":0.5,"hp":100,"defense":20,"doubleBossDrop":0.5,"mobGold":10,"mobExp":10,"doublePvmExp":1,"upgrade":1,"quality":1,"materialDiscount":1,"addBonus":1})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','active_skills',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({"guardRounds":2,"guardPerRankPct":2,"stunRounds":2,"stunPerRankPct":1,"bleedRounds":3,"bleedPerRankPct":1,"bleedDamagePct":10,"kiStrikeBasePct":110,"kiStrikePerRankPct":0.5})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','world_regeneration',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({"regenBase":1,"regenLevelStep":100,"hpRegenFactor":1,"kiRegenFactor":0.5})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','world_beans',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({"redRestorePct":10,"blueRestorePct":100,"greenDurationMs":600000})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','world_status_effects',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({"bleedTicks":10,"bleedDamagePct":1,"bleedIntervalMs":1000,"stunDurationMs":3000})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','world_clock',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify({"maxDurationMs":43200000,"regenMs":5000,"beanCheckMs":1000,"normalBaseMs":3000,"bossBaseMs":2000,"minEnemyMs":1500,"speedFactor":0.01,"minHeroMs":100,"greenAttackSpeedPct":100})]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','usable_items',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyUsableRules())]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','daily_activities',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyDailyRules())]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','competitive_rules',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyCompetitiveRules())]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','guild_rules',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyGuildRules())]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','market_rules',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyMarketRules())]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','upgrade_rules',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyUpgradeTuning())]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','power_tower',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyPowerTowerRules())]);
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','high_tower',$2::jsonb) ON CONFLICT DO NOTHING",[draft.id,JSON.stringify(legacyHighTowerRules())]);
   await c.query('COMMIT');return draft;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async drafts(){
  const {rows}=await this.pool.query("SELECT r.id,r.revision,r.parent_revision_id,r.created_at,r.parent_revision_id=(SELECT id FROM content_revisions WHERE status='published') AS current FROM content_revisions r WHERE r.status='draft' ORDER BY r.revision DESC LIMIT 50");
  return rows;
 }
 // Usunięcie tylko ze szkicu, gdy nic nie wskazuje na definicję i żaden gracz jej nie posiada.
 async remove({revisionId,kind,id,expectedData,maps=[]}){
  if(!['item','quest','enemy','technique','pickup'].includes(kind))throw Error('unsupported_content_kind');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[draft]}=await c.query('SELECT status FROM content_revisions WHERE id=$1 FOR NO KEY UPDATE',[revisionId]);
   if(draft?.status!=='draft')throw Error('content_not_draft');
   const {rows}=await c.query('SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1',[revisionId]);
   if(findReferences(rows,maps,{kind,id}).length)throw Error('content_definition_referenced');
   // Raz opublikowany przedmiot tylko wycofujemy; publikacja i tak odrzuci wersję bez niego.
   if(kind==='item'&&(await c.query("SELECT 1 FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE d.kind='item' AND d.definition_id=$1",[id])).rowCount)throw Error('content_definition_published');
   const owned={item:"SELECT 1 FROM inventory_items WHERE definition_id=$1 UNION ALL SELECT 1 FROM stored_items WHERE definition_id=$1 UNION ALL SELECT 1 FROM market_offers WHERE definition_id=$1 AND status='open' UNION ALL SELECT 1 FROM character_mail WHERE claimed_at IS NULL AND attachment->>'definitionId'=$1",quest:'SELECT 1 FROM character_quest_progress WHERE quest_id=$1',technique:'SELECT 1 FROM character_techniques WHERE technique_id=$1 UNION ALL SELECT 1 FROM character_technique_books WHERE technique_id=$1'}[kind];
   if(owned&&(await c.query(owned+' LIMIT 1',[id])).rowCount)throw Error('content_definition_owned');
   const {rowCount}=await c.query('DELETE FROM content_definitions WHERE revision_id=$1 AND kind=$2 AND definition_id=$3 AND data=$4::jsonb',[revisionId,kind,id,JSON.stringify(expectedData)]);
   if(!rowCount)throw Error('content_definition_conflict');
   await c.query('COMMIT');return {kind,id};
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async create({revisionId,kind,id,data}){
  // Reguły setów powstają przy pierwszym zapisie w kreatorze (bez migracji).
  const sets=kind==='combat_rules'&&id==='item_sets';
  if(!sets&&!['quest','technique','pickup','item','enemy'].includes(kind))throw Error('unsupported_content_kind');
  if(typeof id!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id)||(!sets&&!['item','enemy'].includes(kind)&&data?.id!==id))throw Error('invalid_content_identity');
  const value=validateStudioDefinition(kind,data,id);
  if(kind==='enemy'&&!['mob','boss'].includes(value.mode))throw Error('invalid_content_definition');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[draft]}=await c.query('SELECT status FROM content_revisions WHERE id=$1 FOR NO KEY UPDATE',[revisionId]);
   if(draft?.status!=='draft')throw Error('content_not_draft');
   const {rows:[row]}=await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT DO NOTHING RETURNING kind,definition_id AS id,data',[revisionId,kind,id,JSON.stringify(value)]);
   if(!row)throw Error('content_definition_conflict');
   await c.query('COMMIT');return row;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async edit({revisionId,kind,id,expectedData,data}){
  if((kind==='starter_rules'&&id!=='default')||!editableStudioKinds.includes(kind)||(kind==='recipe'&&!['smith-crafting','equipment-upgrades'].includes(id))||(kind==='quality_rules'&&id!=='equipment-quality')||(kind==='smith_rules'&&id!=='profession')||(kind==='combat_rules'&&!['boss_daily','vitals','attributes','hit','techniques','duel','experience','training','spirit','skills','movement','item_scaling','sign_bonuses','passive_skills','active_skills','mob_xp','world_mob_stats','world_regeneration','world_beans','world_status_effects','world_clock','travel','shops','blacksmiths','headhunters','keepers','usable_items','fishing','daily_activities','competitive_rules','guild_rules','market_rules','upgrade_rules','medals','particles','item_sets','mark_rules','chest_rules','zeni_packs','card_rules','rebirth','world_bosses','group_bosses','power_tower','form_pool','technique_books','ascension','high_tower','knowledge'].includes(id)))throw Error('unsupported_content_kind');
  if(typeof id!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id))throw Error('invalid_content_identity');
  const value=validateStudioDefinition(kind,data,id);
  if(!expectedData||typeof expectedData!=='object'||Array.isArray(expectedData))throw Error('content_definition_conflict');
  if(kind==='race'){const before=structuredClone(expectedData),after=structuredClone(value);delete before.creationEnabled;delete after.creationEnabled;if(JSON.stringify(Object.entries(before).sort(([a],[b])=>a.localeCompare(b)))!==JSON.stringify(Object.entries(after).sort(([a],[b])=>a.localeCompare(b))))throw Error('invalid_content_identity');}
  if(kind==='item')validateItemEdit(expectedData,value);
  if(kind==='enemy'&&(expectedData.mode!==value.mode||expectedData.mapId!==value.mapId))throw Error('invalid_content_identity');
  if(['quest','technique','pickup','plan_rules'].includes(kind)&&value.id!==id)throw Error('invalid_content_identity');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[draft]}=await c.query('SELECT status FROM content_revisions WHERE id=$1 FOR NO KEY UPDATE',[revisionId]);
   if(draft?.status!=='draft')throw Error('content_not_draft');
   // Treść sprzed Bazy wiedzy nie ma tej definicji: powstaje przy pierwszym zapisie z domyślnych, które widzi formularz.
   if(kind==='combat_rules'&&id===knowledgeRuleId)await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules',$2,$3::jsonb) ON CONFLICT DO NOTHING",[revisionId,id,JSON.stringify(defaultKnowledgeRules())]);
   const {rows:[row]}=await c.query('UPDATE content_definitions SET data=$1::jsonb WHERE revision_id=$2 AND kind=$3 AND definition_id=$4 AND data=$5::jsonb RETURNING kind,definition_id AS id,data',[JSON.stringify(value),revisionId,kind,id,JSON.stringify(expectedData)]);
   if(!row)throw Error('content_definition_conflict');
   await c.query('COMMIT');return row;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
}
