-- Nowe kategorie turniejowe 101-149 ... 450-499 i 500+. Skrzynka: mała do 149, średnia do 399, duża dalej.
DO $$
DECLARE c text; old_id uuid; new_id uuid;
BEGIN
 -- Tabela turniejów znała tylko trzy kategorie; stare ograniczenie zastępujemy pełną listą.
 SELECT conname INTO c FROM pg_constraint WHERE conrelid='tournaments'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%category%';
 IF c IS NOT NULL THEN EXECUTE format('ALTER TABLE tournaments DROP CONSTRAINT %I',c); END IF;
 ALTER TABLE tournaments ADD CONSTRAINT tournaments_category_check CHECK(category IN ('1-20','21-50','51-100','101-149','150-199','200-249','250-299','300-349','350-399','400-449','450-499','500+'));
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=jsonb_set(data,'{tournament,categories}',data->'tournament'->'categories'||
  '{"101-149":{"premium":5,"chest":"turniej-skrzynka-mala"},
    "150-199":{"premium":10,"chest":"turniej-skrzynka-srednia"},"200-249":{"premium":10,"chest":"turniej-skrzynka-srednia"},
    "250-299":{"premium":10,"chest":"turniej-skrzynka-srednia"},"300-349":{"premium":10,"chest":"turniej-skrzynka-srednia"},
    "350-399":{"premium":10,"chest":"turniej-skrzynka-srednia"},
    "400-449":{"premium":13,"chest":"turniej-skrzynka-duza"},"450-499":{"premium":13,"chest":"turniej-skrzynka-duza"},
    "500+":{"premium":13,"chest":"turniej-skrzynka-duza"}}'::jsonb)
  WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='competitive_rules';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
