// Read-only compatibility check for persisted items before activating a revision.
// Publication remains restricted to the disposable lab.
export async function auditPersistedItems(c,revisionId){
 const {rows}=await c.query(`WITH used AS (
  SELECT definition_id,quality_id,quantity,'inventory' AS source,equipment_slot FROM inventory_items
  UNION ALL SELECT definition_id,quality_id,quantity,'market',NULL::text FROM market_offers WHERE status='open'
  UNION ALL SELECT attachment->>'definitionId',attachment->>'qualityId',CASE WHEN jsonb_typeof(attachment->'quantity')='number' THEN (attachment->>'quantity')::numeric ELSE NULL END,'mail',NULL::text FROM character_mail WHERE attachment IS NOT NULL AND claimed_at IS NULL
 ), issues AS (
  SELECT u.source,u.definition_id,u.quality_id,CASE WHEN d.definition_id IS NULL THEN 'missing_definition' WHEN u.equipment_slot IS NOT NULL AND ((split_part(u.equipment_slot,':',1) NOT IN ('main','pvp') OR u.equipment_slot IS DISTINCT FROM split_part(u.equipment_slot,':',1)||':'||(d.data->>'slot')) OR d.data->'stackable' IS DISTINCT FROM 'false'::jsonb) THEN 'invalid_equipment_slot' WHEN jsonb_typeof(d.data->'qualityIds') IS DISTINCT FROM 'array' OR NOT COALESCE((d.data->'qualityIds') ? u.quality_id,false) THEN 'missing_quality' WHEN jsonb_typeof(d.data->'stackable') IS DISTINCT FROM 'boolean' THEN 'invalid_stackability' WHEN u.quantity IS NULL OR u.quantity<1 OR trunc(u.quantity)<>u.quantity OR (u.source='mail' AND u.quantity>4000) THEN 'invalid_quantity' WHEN d.data->'stackable' IS DISTINCT FROM 'true'::jsonb AND u.quantity>1 AND u.source<>'mail' THEN 'invalid_stack' ELSE NULL END AS reason
  FROM used u LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=u.definition_id
 ) SELECT source,definition_id,quality_id,reason,count(*)::text AS affected FROM issues WHERE reason IS NOT NULL GROUP BY source,definition_id,quality_id,reason ORDER BY source,definition_id,quality_id,reason`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}

 // Owned techniques and character races are resolved from the current catalog.
export async function auditPersistedIdentities(c,revisionId){
 const {rows}=await c.query(`WITH used AS (
 SELECT 'technique' AS kind,technique_id AS definition_id FROM character_techniques
 UNION ALL SELECT 'race',race_id FROM characters
 UNION ALL SELECT 'quest',quest_id FROM character_quest_progress
 ) SELECT u.kind,u.definition_id,count(*)::text AS affected FROM used u
 LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind=u.kind AND d.definition_id=u.definition_id
 WHERE d.definition_id IS NULL GROUP BY u.kind,u.definition_id ORDER BY u.kind,u.definition_id`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}
