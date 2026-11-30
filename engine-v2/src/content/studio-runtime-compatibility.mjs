// Read-only compatibility check for persisted items before activating a revision.
// Publication remains restricted to the disposable lab.
export async function auditPersistedItems(c,revisionId){
 const {rows}=await c.query(`WITH used AS (
  SELECT definition_id,quality_id,quantity,'inventory' AS source FROM inventory_items
  UNION ALL SELECT definition_id,quality_id,quantity,'market' FROM market_offers WHERE status='open'
  UNION ALL SELECT attachment->>'definitionId',attachment->>'qualityId',CASE WHEN jsonb_typeof(attachment->'quantity')='number' THEN (attachment->>'quantity')::numeric ELSE NULL END,'mail' FROM character_mail WHERE attachment IS NOT NULL AND claimed_at IS NULL
 ), issues AS (
  SELECT u.source,u.definition_id,u.quality_id,CASE WHEN d.definition_id IS NULL THEN 'missing_definition' WHEN NOT COALESCE((d.data->'qualityIds') ? u.quality_id,false) THEN 'missing_quality' WHEN d.data->'stackable' IS DISTINCT FROM 'true'::jsonb AND u.quantity>1 AND u.source<>'mail' THEN 'invalid_stack' ELSE NULL END AS reason
  FROM used u LEFT JOIN content_definitions d ON d.revision_id=$1 AND d.kind='item' AND d.definition_id=u.definition_id
 ) SELECT source,definition_id,quality_id,reason,count(*)::text AS affected FROM issues WHERE reason IS NOT NULL GROUP BY source,definition_id,quality_id,reason ORDER BY source,definition_id,quality_id,reason`,[revisionId]);
 return {ok:rows.length===0,issues:rows};
}
