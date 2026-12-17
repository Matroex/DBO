-- Historia przekuć (attributes.lineage): odziedziczone bonusy liczą się z aktualnej zawartości, więc zmiana w kreatorze odświeża też już przekute przedmioty.
-- Dla istniejących przekutych przedmiotów z zestawów 100/250/500 odtwarzamy historię z ich ścieżki (biały → 100 → 250 → 500). Przedmioty bez śladu przekucia
-- (brak attributes.inheritance, np. z dropu lub od GM) nie dostają historii. Jakość źródła przyjmujemy jako domyślną jakość jego definicji.
CREATE OR REPLACE FUNCTION pg_temp.lineage_for(item_id text, rev uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE slot text; sayan text; white text; ids text[]; step text; q int; out jsonb:='[]'::jsonb; d jsonb;
BEGIN
 IF item_id ~ '^sayan-50-' THEN slot:=substr(item_id,10); ids:=ARRAY[]::text[];
 ELSIF item_id ~ '^sayan-250-' THEN slot:=substr(item_id,11); ids:=ARRAY['sayan-50-'||slot];
 ELSIF item_id ~ '^royal-500-.*-krola-saiyan$' THEN slot:=regexp_replace(item_id,'^royal-500-(.*)-krola-saiyan$','\1'); IF slot='pancerz' THEN slot:='zbroja'; END IF; ids:=ARRAY['sayan-50-'||slot,'sayan-250-'||slot];
 ELSIF item_id ~ '^earth-100-' THEN slot:=substr(item_id,11); ids:=ARRAY[]::text[];
 ELSIF item_id ~ '^earth-250-' THEN slot:=substr(item_id,11); ids:=ARRAY['earth-100-'||slot];
 ELSIF item_id ~ '^earth-500-' THEN slot:=substr(item_id,11); ids:=ARRAY['earth-100-'||slot,'earth-250-'||slot];
 ELSE RETURN NULL; END IF;
 white:=CASE slot WHEN 'miecz' THEN 'starter-red-staff' WHEN 'bron' THEN 'starter-red-staff' WHEN 'opaska' THEN 'white-headband' WHEN 'kolczyki' THEN 'white-earrings'
  WHEN 'naszyjnik' THEN 'white-amulet' WHEN 'zbroja' THEN 'starter-blue-kimono' WHEN 'rekawice' THEN 'white-gloves' WHEN 'pas' THEN 'starter-white-belt'
  WHEN 'pierscien' THEN 'white-ring' WHEN 'buty' THEN 'starter-black-boots' ELSE NULL END;
 IF white IS NULL THEN RETURN NULL; END IF;
 FOREACH step IN ARRAY ARRAY[white]||ids LOOP
  SELECT data INTO d FROM content_definitions WHERE revision_id=rev AND kind='item' AND definition_id=step;
  IF d IS NULL THEN RETURN NULL; END IF;
  q:=COALESCE(array_position(ARRAY['common','uncommon','rare','epic','legendary'],COALESCE(d->>'defaultQualityId',d->'qualityIds'->>0)),1)-1;
  out:=out||jsonb_build_array(jsonb_build_object('id',step,'q',q));
 END LOOP;
 RETURN out;
END $$;
DO $$
DECLARE rev uuid;
BEGIN
 SELECT id INTO rev FROM content_revisions WHERE status='published';
 UPDATE inventory_items SET attributes=attributes||jsonb_build_object('lineage',pg_temp.lineage_for(definition_id,rev))
  WHERE attributes ? 'inheritance' AND NOT attributes ? 'lineage' AND pg_temp.lineage_for(definition_id,rev) IS NOT NULL;
 UPDATE stored_items SET attributes=attributes||jsonb_build_object('lineage',pg_temp.lineage_for(definition_id,rev))
  WHERE attributes ? 'inheritance' AND NOT attributes ? 'lineage' AND pg_temp.lineage_for(definition_id,rev) IS NOT NULL;
 UPDATE market_offers SET attributes=attributes||jsonb_build_object('lineage',pg_temp.lineage_for(definition_id,rev))
  WHERE attributes ? 'inheritance' AND NOT attributes ? 'lineage' AND pg_temp.lineage_for(definition_id,rev) IS NOT NULL;
END $$;
