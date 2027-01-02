import {WorldEditorRepository} from '../battle/world-editor-repository.mjs';
import {WorldEditorPublication} from '../battle/world-editor-publication.mjs';
import {auditWorldReferences} from '../battle/world-publication-audit.mjs';
import {reviewWorldGeometry} from '../battle/world-geometry-review.mjs';
import {readActiveWorldPublication} from '../battle/world-published-catalog.mjs';
import {diffDefinitions,retiredItemIssues} from './studio-references.mjs';
import {fishingItemIds,validateFishingRules} from './fishing-rules.mjs';
import {readPendingPickupPromises,reviewPendingPickupContent} from './pending-pickup-promises.mjs';
import {auditPendingQuestObjectives} from './studio-quest-objectives.mjs';
import {auditCustomAssetReferences} from './custom-assets.mjs';
import {reviewStoryProgression} from '../battle/world-story-review.mjs';
import {auditPublishedItems,auditPersistedItems,auditPersistedIdentities,auditPendingTournamentRewards,auditActiveBattleCatalogs,auditPendingQuestRewards,auditPendingDailyRewards,auditPendingCraftRewards} from './studio-runtime-compatibility.mjs';
import {createHash} from 'node:crypto';
import {auditStudioContent} from './studio-audit.mjs';
import {lowerToUpgradeLimit} from './upgrade-limit.mjs';
// JSON object property order is not a content change. Array order remains significant.
const canonical=value=>value instanceof Date?value.toJSON():Array.isArray(value)?value.map(canonical):value!==null&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const hash=rows=>createHash('sha256').update(JSON.stringify(canonical(rows))).digest('hex');
// Map catalog order is incidental; preserve ordering within each map definition.
const fingerprint=(revisionId,rows,maps)=>hash([revisionId,rows,[...maps].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)]);
const runtimeAudits=[auditPublishedItems,auditPersistedItems,auditPersistedIdentities,auditPendingTournamentRewards,auditActiveBattleCatalogs,auditPendingQuestRewards,auditPendingDailyRewards,auditPendingCraftRewards];
async function auditRuntime(c,id,definitions,maps){
 const issues=[];
 for(const audit of runtimeAudits)issues.push(...(await audit(c,id)).issues);
 issues.push(...(await auditPendingQuestObjectives(c,id,definitions)).issues);
 issues.push(...reviewPendingPickupContent(await readPendingPickupPromises(c),definitions,maps).issues);
 // Bez zasad statystyk mobów żadna walka na mapie nie ruszy (wersje sprzed migracji 212), więc takiej wersji nie da się włączyć.
 if(!definitions.some(d=>d.kind==='combat_rules'&&d.id==='world_mob_stats'))issues.push({kind:'combat_rules',definition_id:'world_mob_stats',reason:'missing_mob_rules',affected:'1',
  message:'Ta wersja nie ma zasad statystyk mobów, więc walki na mapie by nie ruszyły. Nie można jej włączyć.'});
 return {ok:issues.length===0,issues};
}
const contentMaps=definitions=>{
 const ids=new Set();
 for(const d of definitions){
  if(d.kind==='quest')for(const s of d.data.steps??[]){ids.add(s.mapId);if(s.teleport)ids.add(s.teleport.mapId);}
  if(d.kind==='pickup'||d.kind==='enemy'&&['mob','boss'].includes(d.data.mode))ids.add(d.data.mapId);
 }
 return ids;
};
// Wydanie z mapami: świat aktywuje się w tej samej transakcji co treść albo wcale.
// Nowa mapa i mapa, której treść zaczyna wymagać w tym wydaniu, muszą przejść przegląd geometrii.
// Braki istniejące już przed wydaniem nie blokują go; blokują tylko te, które wydanie wprowadza.
async function activateWorld(pool,c,{revisionId,expectedPublicationId,actorAccountId},{definitions,previousDefinitions,previousBroken,geometry}){
 const publication=new WorldEditorPublication(pool);
 const before=await readActiveWorldPublication(c);
 const candidate=await publication.publishInTransaction(c,{revisionId,expectedPublicationId,actorAccountId},{geometry});
 const {approvedMapIds,review}=await publication.approveInTransaction(c,{publicationId:candidate.id,actorAccountId},{geometry});
 // Osierocone odwołania mapa ↔ treść odrzucają całe wydanie.
 const reported=new Set(previousBroken.map(i=>JSON.stringify(i)));
 const broken=(await auditWorldReferences(c,(await readActiveWorldPublication(c)).snapshot)).filter(i=>!reported.has(JSON.stringify(i)));
 if(broken.length)throw Object.assign(Error('release_reference_failed'),{details:broken.slice(0,20)});
 const known=new Set((before?.snapshot.maps??[]).map(m=>m.id)),approved=new Set(approvedMapIds);
 const needed=contentMaps(definitions),alreadyNeeded=contentMaps(previousDefinitions);
 const failed=review.maps.filter(m=>!approved.has(m.mapId)&&before&&(!known.has(m.mapId)||needed.has(m.mapId)&&!alreadyNeeded.has(m.mapId))).map(m=>m.mapId);
 if(failed.length)throw Object.assign(Error('release_geometry_failed'),{details:failed});
}
// Przywrócona wersja nie zna przedmiotów dodanych później, a raz opublikowane zostają:
// wchodzą do niej jako wycofane. Wersja sprzed łowienia nie ma też jego zasad, a gra i tak
// pozwala łowić, więc bierze opublikowane zasady razem z przedmiotami, które one dają.
async function publishedSince(c,baseId,rows){
 const known=new Set(rows.filter(d=>d.kind==='item').map(d=>d.id));
 const {rows:current}=await c.query("SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1 AND (kind='item' OR (kind='combat_rules' AND definition_id='fishing')) ORDER BY kind,definition_id",[baseId]);
 const fishing=rows.some(d=>d.kind==='combat_rules'&&d.id==='fishing')?undefined:current.find(d=>d.kind==='combat_rules');
 const fished=new Set(fishing?fishingItemIds(validateFishingRules(fishing.data)):[]);
 const items=current.filter(d=>d.kind==='item'&&!known.has(d.id)).map(d=>fished.has(d.id)?d:{...d,data:{...d.data,retired:true}});
 return fishing?[fishing,...items]:items;
}
// Historyczna rewizja pozostaje niezmieniona: przedmioty dostaje jej nowa kopia.
async function copyWithItems(c,base,target,items){
 const {rows:[copy]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,$2 FROM content_revisions WHERE id=$1 RETURNING id',[target.id,base.id]);
 await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2',[copy.id,target.id]);
 for(const d of items)await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,$2,$3,$4::jsonb)',[copy.id,d.kind,d.id,JSON.stringify(d.data)]);
 return copy;
}
// Silnik nie usuwa map (gracze mogą na nich stać): mapy dodane po przywracanej wersji zostają,
// bez NPC i warunków wskazujących na misje, których ta wersja nie zna.
export function restoredWorld(old,current,definitions){
 const known=new Set(old.maps.map(m=>m.id)),quests=new Set(definitions.filter(d=>d.kind==='quest').map(d=>d.id));
 const added=structuredClone((current?.maps??[]).filter(m=>!known.has(m.id)));
 for(const m of added){
  for(const n of m.npc??[])if(n.questId&&!quests.has(n.questId))delete n.questId;
  for(const p of m.portals??[])if(p.requiredQuestId&&!quests.has(p.requiredQuestId)){delete p.requiredQuestId;delete p.requiredQuestStep;}
 }
 return {...old,maps:[...structuredClone(old.maps),...added]};
}
const readDefinitions=async(c,id)=>(await c.query('SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1 ORDER BY kind,definition_id',[id])).rows;
export class StudioPublication{
 constructor(pool){this.pool=pool;}
 async history(){
  return (await this.pool.query("SELECT id,revision,status,parent_revision_id,published_at FROM content_revisions WHERE status IN ('published','archived') ORDER BY revision DESC LIMIT 100")).rows;
 }
 // Porównanie z opublikowaną wersją i wpływ na rozpoczęte misje oraz graczy na mapach.
 async changes(revisionId,worldDraft){
  const {rows:[base]}=await this.pool.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!base)throw Error('content_revision_missing');
  const definitions=diffDefinitions(await readDefinitions(this.pool,base.id),await readDefinitions(this.pool,revisionId));
  const {rows:pending}=await this.pool.query('SELECT quest_id,count(*)::int AS players FROM character_quest_progress WHERE NOT completed GROUP BY quest_id');
  const changed=new Map(definitions.filter(d=>d.kind==='quest').map(d=>[d.id,d]));
  const quests=pending.filter(p=>changed.has(p.quest_id)).map(p=>({id:p.quest_id,name:changed.get(p.quest_id).name,players:p.players,change:changed.get(p.quest_id).change}));
  let maps=[];
  if(worldDraft){
   const active=await readActiveWorldPublication(this.pool);
   const wrap=list=>(list??[]).map(m=>({kind:'map',id:m.id,data:m}));
   const {rows:occupied}=await this.pool.query('SELECT map_id,count(*)::int AS players FROM character_world_location GROUP BY map_id');
   const players=new Map(occupied.map(r=>[r.map_id,r.players]));
   maps=diffDefinitions(wrap(active?.snapshot.maps),wrap(worldDraft.snapshot.maps)).map(m=>({...m,fields:m.fields.map(x=>({path:x.path})),players:players.get(m.id)??0}));
  }
  return {definitions,maps,quests};
 }
 async review(revisionId,loadMaps){
  const {rows:[revision]}=await this.pool.query('SELECT id,status FROM content_revisions WHERE id=$1',[revisionId]);
  if(!revision)throw Error('content_revision_missing');
  const stored=await readDefinitions(this.pool,revisionId),maps=await loadMaps();
  // Wersję z historii sprawdzamy tak, jak wejdzie do gry: z przedmiotami opublikowanymi później.
  const {rows:[base]}=revision.status==='archived'?await this.pool.query("SELECT id FROM content_revisions WHERE status='published'"):{rows:[]};
  const carried=base?await publishedSince(this.pool,base.id,stored):[],rows=[...stored,...carried];
  const report=auditStudioContent(rows,maps);
  const artIssues=await auditCustomAssetReferences(this.pool,rows.map(r=>r.data));report.issues.push(...artIssues);report.ok=report.ok&&!artIssues.length;
  const runtime=await auditRuntime(this.pool,revisionId,rows,maps);
  // Przenoszone przedmioty wejdą do gry z definicjami opublikowanej wersji, więc ich braki liczy audyt na niej;
  // reszta pochodzi z zapisanej rewizji. Razem daje to ten sam wynik co audyt kopii przy przywracaniu.
  const added=new Set(carried.filter(d=>d.kind==='item').map(d=>d.id)),isCarried=i=>!i.kind&&added.has(i.definition_id);
  const runtimeIssues=runtime.issues.filter(i=>!isCarried(i));
  if(added.size)runtimeIssues.push(...(await auditRuntime(this.pool,base.id,rows,maps)).issues.filter(isCarried));
  const story=reviewStoryProgression(maps,rows);
  const retired=retiredItemIssues(rows);report.issues.push(...retired);report.ok=report.ok&&!retired.length;
  return {...report,story,ok:report.ok&&!runtimeIssues.length,runtimeIssues,fingerprint:fingerprint(revisionId,stored,maps)};
 }
 async activate({revisionId,expectedPublishedId,expectedFingerprint,actorAccountId,loadMaps,restore=false,world=/** @type {any} */(null),restoreMaps=false}){
  if(!actorAccountId)throw Error('content_actor_required');
  if(typeof expectedFingerprint!=='string'||!/^[a-f0-9]{64}$/.test(expectedFingerprint))throw Error('content_review_conflict');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   await c.query('SELECT pg_advisory_xact_lock(21472040)');
   await c.query('SELECT pg_advisory_xact_lock(21472038)');
   // NO KEY: zapis gracza z FK do rewizji nie czeka na nią z zajętą tabelą (NOWAIT by odmówił).
   const {rows:[base]}=await c.query("SELECT id FROM content_revisions WHERE status='published' FOR NO KEY UPDATE");
   // Ponowienie po utraconej odpowiedzi: to samo wydanie jest już aktywne.
   if(base&&revisionId===base.id&&expectedPublishedId!==base.id){
    const {rows:[last]}=await c.query('SELECT previous_revision_id,revision_id FROM content_studio_publication_log ORDER BY id DESC LIMIT 1');
    if(last?.revision_id===base.id&&last.previous_revision_id===expectedPublishedId){await c.query('COMMIT');return {revisionId:base.id,previousRevisionId:expectedPublishedId,replayed:true};}
   }
   if(!base||base.id!==expectedPublishedId||revisionId===base.id)throw Error('content_revision_conflict');
   let {rows:[target]}=await c.query('SELECT id,status,parent_revision_id FROM content_revisions WHERE id=$1 FOR NO KEY UPDATE',[revisionId]);
   if(!target)throw Error('content_revision_missing');
   if(target.status!==(restore?'archived':'draft'))throw Error('content_revision_conflict');
   if(!restore&&target.parent_revision_id!==base.id)throw Error('content_revision_conflict');
   // Do LOCK TABLE zapisy graczy idą normalnie. Wszystko przed nim czyta treść i mapy, których w tej
   // transakcji nikt nie zmieni (blokady doradcze i wiersze rewizji); fingerprint wiąże je z recenzją.
   let rows=await readDefinitions(c,revisionId);const maps=await loadMaps(c);
   if(fingerprint(revisionId,rows,maps)!==expectedFingerprint)throw Error('content_review_conflict');
   let activatedId=revisionId,kept=[];
   const carried=restore?await publishedSince(c,base.id,rows):[];
   if(carried.length){target=await copyWithItems(c,base,target,carried);activatedId=target.id;kept=carried.filter(d=>d.kind==='item').map(d=>d.id);rows=[...rows,...carried];}
   const report=auditStudioContent(rows,maps);
   if(!report.ok||retiredItemIssues(rows).length||(await auditCustomAssetReferences(c,rows.map(r=>r.data))).length)throw Error('content_audit_failed');
   const previousWorld=await readActiveWorldPublication(c);
   const previousDefinitions=await readDefinitions(c,base.id);
   const previousBroken=previousWorld?await auditWorldReferences(c,previousWorld.snapshot):[];
   if(restore&&restoreMaps){
    // Świat, który był aktywny razem z przywracaną wersją.
    const {rows:[entry]}=await c.query('SELECT COALESCE((SELECT world_revision_id FROM content_studio_publication_log WHERE revision_id=$1 ORDER BY id DESC LIMIT 1),(SELECT previous_world_revision_id FROM content_studio_publication_log WHERE previous_revision_id=$1 ORDER BY id DESC LIMIT 1)) AS id',[revisionId]);
    if(entry?.id&&entry.id!==previousWorld?.revision_id){
     const {rows:[old]}=await c.query('SELECT snapshot FROM world_editor_revisions WHERE id=$1',[entry.id]);
     const {rows:[heads]}=await c.query('SELECT (SELECT revision_id FROM world_editor_head) AS draft,(SELECT publication_id FROM world_editor_publication_head) AS publication');
     const draft=await new WorldEditorRepository(this.pool).saveInTransaction(c,{expectedRevisionId:heads.draft,actorAccountId,snapshot:restoredWorld(old.snapshot,previousWorld?.snapshot,rows)});
     world={revisionId:draft.id,expectedPublicationId:heads.publication};
    }
   }
   // Rewizja świata się nie zmienia, więc jej geometrię liczymy tu raz. Brak wiersza zgłosi publikacja świata.
   const {rows:[candidate]}=world?await c.query('SELECT snapshot FROM world_editor_revisions WHERE id=$1',[world.revisionId]):{rows:[]};
   const geometry=candidate&&reviewWorldGeometry(candidate.snapshot);
   // Refuse publication while any audited gameplay table
   // is being modified. NOWAIT avoids deadlocks with character-first transactions.
   await c.query("LOCK TABLE active_world_battles, daily_activity_day_rules, character_daily_activities, character_mail, character_map_pickup_claims, character_quest_progress, character_technique_books, character_techniques, characters, craft_attempts, inventory_items, market_offers, stored_items, tournaments IN SHARE MODE NOWAIT");
   if(!(await auditRuntime(c,activatedId,rows,maps)).ok)throw Error('content_runtime_conflict');
   await lowerToUpgradeLimit(c,previousDefinitions,rows);
   await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[base.id]);
   await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[target.id]);
   if(world)await activateWorld(this.pool,c,{...world,actorAccountId},{definitions:rows,previousDefinitions,previousBroken,geometry});
   else if(previousWorld){
    // Sama treść też nie może osierocić NPC, portali ani spotkań na aktywnych mapach.
    const reported=new Set(previousBroken.map(i=>JSON.stringify(i)));
    const broken=(await auditWorldReferences(c,previousWorld.snapshot)).filter(i=>!reported.has(JSON.stringify(i)));
    if(broken.length)throw Object.assign(Error('release_reference_failed'),{details:broken.slice(0,20)});
   }
   const nextWorld=world?await readActiveWorldPublication(c):previousWorld;
   await c.query('INSERT INTO content_studio_publication_log(previous_revision_id,revision_id,actor_account_id,action,world_revision_id,previous_world_revision_id) VALUES($1,$2,$3,$4,$5,$6)',[base.id,target.id,actorAccountId,restore?'restore':'publish',nextWorld?.revision_id??null,previousWorld?.revision_id??null]);
   await c.query('COMMIT');return {revisionId:target.id,previousRevisionId:base.id,...(kept.length?{keptItems:kept}:{})};
  }catch(e){await c.query('ROLLBACK');if(e.code==='55P03')throw Error('content_runtime_busy');throw e;}finally{c.release();}
 }
}
