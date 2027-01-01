import {tournamentCategories} from '../battle/tournament-rules.mjs';
// Read-only compatibility check for persisted items before activating a revision.
// Publication remains restricted to the disposable lab.
// Limit 4000 na przesyłkę jak przy odbiorze: załącznik z rows (przeniesione stosy) go nie ma.
export async function auditPersistedItems(c,revisionId){
 const {rows}=await c.query(`WITH used AS (
  SELECT definition_id,quality_id,quantity,'inventory' AS source,equipment_slot,false AS capped FROM inventory_items
  UNION ALL SELECT definition_id,quality_id,quantity,'storage',NULL::text,false FROM stored_items
  UNION ALL SELECT definition_id,quality_id,quantity,'market',NULL::text,false FROM market_offers WHERE status='open'
  UNION ALL SELECT attachment->>'definitionId',attachment->>'qualityId',CASE WHEN jsonb_typeof(attachment->'quantity')='number' THEN (attachment->>'quantity')::numeric ELSE NULL END,'mail',NULL::text,NOT attachment ? 'rows' FROM character_mail WHERE attachment IS NOT NULL AND claimed_at IS NULL
 ), issues AS (
  SELECT u.source,u.definition_id,u.quality_id,CASE WHEN d.definition_id IS NULL THEN 'missing_definition' WHEN u.equipment_slot IS NOT NULL AND ((split_part(u.equipment_slot,':',1) NOT IN ('main','pvp') OR u.equipment_slot IS DISTINCT FROM split_part(u.equipment_slot,':',1)||':'||(d.data->>'slot')) OR d.data->'stackable' IS DISTINCT FROM 'false'::jsonb OR (pd.data->>'category' IS DISTINCT FROM d.data->>'category' AND (split_part(u.equipment_slot,':',1)='pvp') IS DISTINCT FROM (d.data->>'category'='pvp'))) THEN 'invalid_equipment_slot' WHEN jsonb_typeof(d.data->'qualityIds') IS DISTINCT FROM 'array' OR NOT COALESCE((d.data->'qualityIds') ? u.quality_id,false) THEN 'missing_quality' WHEN jsonb_typeof(d.data->'stackable') IS DISTINCT FROM 'boolean' THEN 'invalid_stackability' WHEN u.quantity IS NULL OR u.quantity<1 OR trunc(u.quantity)<>u.quantity OR (u.capped AND u.quantity>4000) THEN 'invalid_quantity' WHEN d.data->'stackable' IS DISTINCT FROM 'true'::jsonb AND u.quantity>1 AND u.source<>'mail' THEN 'invalid_stack' ELSE NULL END AS reason
  FROM used u LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=u.definition_id
  LEFT JOIN (SELECT pdd.definition_id,pdd.data FROM content_definitions pdd JOIN content_revisions pr ON pr.id=pdd.revision_id AND pr.status='published' WHERE pdd.kind='item') pd ON pd.definition_id=u.definition_id
 ) SELECT source,definition_id,quality_id,reason,count(*)::text AS affected FROM issues WHERE reason IS NOT NULL GROUP BY source,definition_id,quality_id,reason ORDER BY source,definition_id,quality_id,reason`,[revisionId]);
 // Odblokowany tytuł nie ma już przedmiotu w plecaku, więc jego definicja nie może zniknąć ani zmienić rodzaju.
 const {rows:titles}=await c.query(`SELECT 'title' AS source,t.title_id AS definition_id,NULL::text AS quality_id,'missing_definition' AS reason,count(*)::text AS affected FROM character_titles t LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=t.title_id WHERE d.definition_id IS NULL OR d.data->>'slot' IS DISTINCT FROM 'tytul' GROUP BY t.title_id ORDER BY t.title_id`,[revisionId]);
 rows.push(...titles);
 return {ok:rows.length===0,issues:rows};
}

// Raz opublikowany przedmiot zostaje w treści: nagrodę wylosowaną wcześniej (łup, boss grupowy,
// łowienie, łowca) przyznaje dopiero późniejszy odbiór. Gracze przestają go dostawać po wycofaniu.
export async function auditPublishedItems(c,revisionId){
 const {rows}=await c.query(`SELECT 'published' AS source,p.definition_id,'removed_published_item' AS reason,'1' AS affected,COALESCE(p.data->>'name',p.definition_id) AS name
 FROM content_definitions p JOIN content_revisions r ON r.id=p.revision_id AND r.status='published'
 LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=p.definition_id
 WHERE p.kind='item' AND d.definition_id IS NULL ORDER BY p.definition_id`,[revisionId]);
 const issues=rows.map(({name,...issue})=>({...issue,message:'Przedmiot „'+name+'” ['+issue.definition_id+'] był już opublikowany i nie można go usunąć. Zostaw go w treści i wycofaj ze sklepów oraz dropu.'}));
 return {ok:issues.length===0,issues};
}

// Owned techniques and character races are resolved from the current catalog.
export async function auditPersistedIdentities(c,revisionId){
 const {rows}=await c.query(`WITH used AS (
 SELECT 'technique' AS kind,technique_id AS definition_id FROM character_techniques
 UNION ALL SELECT 'technique',technique_id FROM character_technique_books
 UNION ALL SELECT 'race',race_id FROM characters
 UNION ALL SELECT 'quest',quest_id FROM character_quest_progress WHERE NOT completed
 ) SELECT u.kind,u.definition_id,count(*)::text AS affected FROM used u
 LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind=u.kind AND d.definition_id=u.definition_id
 WHERE d.definition_id IS NULL GROUP BY u.kind,u.definition_id ORDER BY u.kind,u.definition_id`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}

 // Pending tournament rewards are pinned to the revision at enrollment.
 // A restored catalog must still be able to represent the reward when granted.
export async function auditPendingTournamentRewards(c,revisionId){
 const {rows}=await c.query(`WITH rewards AS (
 SELECT t.id,COALESCE(cfg.data->'tournament'->'categories'->t.category->>'chest',r.definition_id) AS definition_id,t.revision_id
 FROM tournaments t JOIN jsonb_each_text($2::jsonb) AS r(category,definition_id) ON r.category=t.category
 LEFT JOIN content_definitions cfg ON cfg.revision_id=t.revision_id AND cfg.kind='combat_rules' AND cfg.definition_id='competitive_rules' WHERE t.finished_at IS NULL
 ), pinned AS (
 SELECT r.definition_id,COALESCE(old.data->>'defaultQualityId',old.data->'qualityIds'->>0) AS quality_id
 FROM rewards r LEFT JOIN content_definitions old ON old.revision_id=r.revision_id AND old.kind='item' AND old.definition_id=r.definition_id
 ) SELECT 'tournament' AS source,p.definition_id,p.quality_id,'missing_pending_reward' AS reason,count(*)::text AS affected FROM pinned p
 LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=p.definition_id
 WHERE d.definition_id IS NULL OR jsonb_typeof(d.data->'qualityIds') IS DISTINCT FROM 'array' OR jsonb_typeof(d.data->'stackable') IS DISTINCT FROM 'boolean' OR NOT COALESCE((d.data->'qualityIds') ? p.quality_id,false)
 GROUP BY p.definition_id,p.quality_id ORDER BY p.definition_id,p.quality_id`,[revisionId,JSON.stringify(Object.fromEntries(Object.entries(tournamentCategories).map(([category,rules])=>[category,rules.chest])))]);
 return {ok:rows.length===0,issues:rows};
}

 // Running battles can still award items from an older immutable revision.
 // Conservatively retain item identities and their default qualities for that revision.
export async function auditActiveBattleCatalogs(c,revisionId){
 const {rows}=await c.query(`WITH active AS (
 SELECT DISTINCT revision_id FROM active_world_battles WHERE status='running'
 ), pinned AS (
 SELECT DISTINCT old.definition_id,COALESCE(old.data->>'defaultQualityId',old.data->'qualityIds'->>0) AS quality_id
 FROM active a JOIN content_definitions old ON old.revision_id=a.revision_id AND old.kind='item'
 ) SELECT 'active_battle' AS source,p.definition_id,p.quality_id,'missing_pinned_item' AS reason,count(*)::text AS affected FROM pinned p
 LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=p.definition_id
 WHERE d.definition_id IS NULL OR jsonb_typeof(d.data->'qualityIds') IS DISTINCT FROM 'array' OR jsonb_typeof(d.data->'stackable') IS DISTINCT FROM 'boolean' OR NOT COALESCE((d.data->'qualityIds') ? p.quality_id,false)
 GROUP BY p.definition_id,p.quality_id ORDER BY p.definition_id,p.quality_id`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}

 // Incomplete quests are pinned to their acceptance revision. Preserve rewards
 // from remaining steps, including the legacy single-reward format.
export async function auditPendingQuestRewards(c,revisionId){
 const {rows}=await c.query(`WITH remaining AS (
 SELECT p.revision_id,s.step
 FROM character_quest_progress p
 JOIN content_definitions q ON q.revision_id=p.revision_id AND q.kind='quest' AND q.definition_id=p.quest_id
 CROSS JOIN LATERAL jsonb_array_elements(q.data->'steps') WITH ORDINALITY s(step,n)
 WHERE NOT p.completed AND s.n>p.step_index
 ), rewards AS (
 SELECT DISTINCT r.revision_id,x.reward->>'type' AS kind,x.reward->>'item' AS definition_id
 FROM remaining r CROSS JOIN LATERAL jsonb_array_elements(COALESCE(r.step->'rewards',jsonb_build_array(jsonb_build_object('type',r.step->>'rewardType','item',r.step->>'rewardItem')))) x(reward)
 WHERE x.reward->>'type' IN ('item','technique-unlock')
 ), pinned AS (
 SELECT r.kind,r.definition_id,CASE WHEN r.kind='item' THEN COALESCE(old.data->>'defaultQualityId',old.data->'qualityIds'->>0) END AS quality_id
 FROM rewards r LEFT JOIN content_definitions old ON old.revision_id=r.revision_id AND old.kind='item' AND old.definition_id=r.definition_id
 ) SELECT 'quest_reward' AS source,p.definition_id,p.quality_id,'missing_pending_reward' AS reason,count(*)::text AS affected
 FROM pinned p LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind=CASE WHEN p.kind='item' THEN 'item' ELSE 'technique' END AND d.definition_id=p.definition_id
 WHERE d.definition_id IS NULL OR (p.kind='item' AND (jsonb_typeof(d.data->'qualityIds') IS DISTINCT FROM 'array' OR jsonb_typeof(d.data->'stackable') IS DISTINCT FROM 'boolean' OR NOT COALESCE((d.data->'qualityIds') ? p.quality_id,false)))
 GROUP BY p.definition_id,p.quality_id ORDER BY p.definition_id,p.quality_id`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}

// Only today's promises can still be claimed; previous days are closed.
export async function auditPendingDailyRewards(c,revisionId){
 const {rows}=await c.query(`WITH promises AS (
 SELECT revision_id,rules FROM daily_activity_day_rules WHERE activity_day=(now() AT TIME ZONE 'Europe/Warsaw')::date
 UNION
 SELECT reward_revision_id,rules FROM character_daily_activities WHERE activity_day=(now() AT TIME ZONE 'Europe/Warsaw')::date AND claimed_mask<>7
 ), rewards AS (
 SELECT DISTINCT p.revision_id,i->>'itemId' AS definition_id FROM promises p
 CROSS JOIN LATERAL jsonb_array_elements(p.rules->'tasks') t
 CROSS JOIN LATERAL jsonb_array_elements(t->'reward'->'items') i
 ), pinned AS (
 SELECT r.definition_id,COALESCE(old.data->>'defaultQualityId',old.data->'qualityIds'->>0) AS quality_id,old.data->>'stackable' AS stackable,old.data->>'slot' AS slot
 FROM rewards r LEFT JOIN content_definitions old ON old.revision_id=r.revision_id AND old.kind='item' AND old.definition_id=r.definition_id
 ) SELECT 'daily_reward' AS source,p.definition_id,p.quality_id,'missing_pending_reward' AS reason,count(*)::text AS affected FROM pinned p
 LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=p.definition_id
 WHERE d.definition_id IS NULL OR p.quality_id IS NULL OR NOT COALESCE((d.data->'qualityIds') ? p.quality_id,false) OR d.data->>'stackable' IS DISTINCT FROM p.stackable OR d.data->>'slot' IS DISTINCT FROM p.slot
 GROUP BY p.definition_id,p.quality_id ORDER BY p.definition_id,p.quality_id`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}

 // Already-paid crafting results must remain deliverable after a content update.
export async function auditPendingCraftRewards(c,revisionId){
 const {rows}=await c.query(`WITH pending AS (
 SELECT a.result->>'definitionId' AS definition_id,old.data AS pinned
 FROM craft_attempts a LEFT JOIN content_definitions old ON old.revision_id=a.revision_id AND old.kind='item' AND old.definition_id=a.result->>'definitionId'
 WHERE a.status='pending'
 ) SELECT 'craft_reward' AS source,p.definition_id,'common' AS quality_id,'missing_pending_reward' AS reason,count(*)::text AS affected
 FROM pending p LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=p.definition_id
 WHERE p.pinned IS NULL OR d.definition_id IS NULL OR d.data->'stackable' IS DISTINCT FROM 'false'::jsonb OR d.data->>'slot' IS DISTINCT FROM p.pinned->>'slot' OR NOT COALESCE((d.data->'qualityIds') ? 'common',false)
 GROUP BY p.definition_id ORDER BY p.definition_id`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}
