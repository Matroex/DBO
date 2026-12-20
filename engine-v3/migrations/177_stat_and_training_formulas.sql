-- Nowe wzory statystyk: Siła ×0,25 = atak, Wytrzymałość ×1,25 = maks. HP (+ bazowe), Wytrzymałość ×0,5 = obrona,
-- KI ×1,25 = atak technik (+ bazowy), KI ×0,75 = maks. KI (+ bazowe), redukcja technik 1% za każdy 1% przewagi inteligencji (max 50%).
-- Trening: dłuższy = baza × godziny^1,2 (wykładnik w polu hourMultiplier). Premia 50 za każde 25 poziomów jest w kodzie.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=data||'{"attackPerStrength":0.25,"defensePerEndurance":0.5}'::jsonb
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='attributes';
 UPDATE content_definitions SET data=(data-'kiPerIntelligence')||'{"hpPerEndurance":1.25,"kiPerKi":0.75}'::jsonb
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='vitals';
 UPDATE content_definitions SET data=data||'{"kiAttackFactor":1.25,"intelligenceReductionFactor":1,"maxIntelligenceReduction":0.5}'::jsonb
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='techniques';
 UPDATE content_definitions SET data=data||'{"hourMultiplier":1.2}'::jsonb
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='training';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
