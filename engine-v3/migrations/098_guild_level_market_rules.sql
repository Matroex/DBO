ALTER TABLE market_offers ADD COLUMN commission_bps integer NOT NULL DEFAULT 1000 CHECK(commission_bps BETWEEN 0 AND 10000);
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published';
 INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,CASE WHEN kind='combat_rules' AND definition_id='guild_rules' AND NOT (data ? 'levelBonuses') THEN jsonb_set(data,'{levelBonuses}','{"percentFrom":40,"hpStart":10,"hpPerLevel":20,"statsAfter":10,"statsPerLevel":10,"attackAfter":20,"attackPerLevel":1,"kiFrom":31,"kiStart":100,"kiPerLevel":50,"hpPctStart":1,"hpPctPerLevel":1,"kiPctStart":1,"kiPctPerLevel":1,"statsPctStart":1,"statsPctPerLevel":0.5,"damagePctStart":1,"damagePctPerLevel":0.5,"defensePctStart":1,"defensePctPerLevel":0.5,"mobLevelAt50":120}'::jsonb) ELSE data END FROM content_definitions WHERE revision_id=old_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES(new_id,'combat_rules','market_rules','{"commissionBps":1000,"maxQuantity":4000,"maxPrice":999999999999}'::jsonb) ON CONFLICT DO NOTHING;
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
