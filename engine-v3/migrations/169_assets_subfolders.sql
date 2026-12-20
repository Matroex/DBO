-- 46 plików luzem z assets/ przeniesiono do podfolderów (docs/specs/assets-subfolders/spec.md).
-- Przepisuje ścieżki, które GM/admin mógł zapisać w edytorze map i kreatorze treści.
CREATE FUNCTION pg_temp.move_loose_assets(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $f$
 SELECT regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(t,
  '(assets/|engine-art/)(dziki-las|gora-krola-lasu|jezioro-pod-gorami|laguna-mapa|las-centralny|las-wysokiej-wiezy|miasto-pod-gorami|stadion-1|wyspa-genialnego-zolwia|portal-uniwersalny|portal-lesny|skrzynia-lesnego-wojownika)\.(png|webp)','\1maps/\2.\3','g'),
  '(assets/|engine-art/)(bulma-npc|drwal|krillin-npc|lesny-wojownik-boss|opiekun-laguny|posterunek-czerwonej-wstegi|roshi-npc|rybak|wedrowiec-npc|zagubiona-kobieta)\.(png|webp)','\1npc/\2.\3','g'),
  '(assets/|engine-art/)(saiyan|ziemianin|demon-mrozu|nameczanin|majin)\.(png|webp)','\1races/\2.\3','g'),
  '(assets/|engine-art/)(goku-walk|player-goku)\.(png|webp)','\1player/\2.\3','g'),
  '(assets/|engine-art/)(login-background)\.(png|webp)','\1ui/\2.\3','g')
$f$;

UPDATE world_editor_revisions SET snapshot=pg_temp.move_loose_assets(snapshot::text)::jsonb
WHERE snapshot::text<>pg_temp.move_loose_assets(snapshot::text);

-- Przeniesienie pliku to nie zmiana treści: poprawiamy w miejscu także rewizje published/archived,
-- bo kreator potrafi przywrócić archiwalną rewizję. Strażnik wraca w tej samej transakcji.
ALTER TABLE content_definitions DISABLE TRIGGER content_definition_guard;
UPDATE content_definitions SET data=pg_temp.move_loose_assets(data::text)::jsonb
WHERE data::text<>pg_temp.move_loose_assets(data::text);
ALTER TABLE content_definitions ENABLE TRIGGER content_definition_guard;

DROP FUNCTION pg_temp.move_loose_assets(text);
