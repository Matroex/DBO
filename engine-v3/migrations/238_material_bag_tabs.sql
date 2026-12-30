-- [T-018] Zakładki plecaka I–III (pola 0–179) na wszystko poza materiałami, IV–VI (180–359) tylko na materiały.
-- Jednorazowo przestawia rzeczy graczy. Czego jego część nie przyjmie (także spoza 360), idzie na pocztę bez terminu
-- ważności: załącznik niesie te same wiersze (id, ilości, ulepszenie, jakość, bonusy, powiązanie).
-- Energie KI nie zajmują plecaka, więc ich nie ruszamy. Magazyn i kapsuła (stored_items) nie mają podziału.
-- Ponowne uruchomienie nic nie zmienia: wszystko leży już w swojej części.
DO $$
DECLARE
 unit record;
 hero uuid;
 anchors boolean[];
 covered boolean[];
 taken boolean[];
 rod_cells boolean[];
 spare int;
 lo int;
 cell int;
 place int;
 step int;
 fits boolean;
BEGIN
 LOCK TABLE inventory_items IN SHARE ROW EXCLUSIVE MODE;

 -- Jednostka to stos z jednego pola: te same przedmiot, jakość, ulepszenie i bonusy.
 CREATE TEMP TABLE bag_units ON COMMIT DROP AS
 WITH defs AS (
  SELECT DISTINCT ON (d.definition_id) d.definition_id,d.data->>'slot' AS slot
  FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id
  WHERE d.kind='item'
  ORDER BY d.definition_id,(r.status='published') DESC,r.revision DESC
 )
 SELECT i.character_id,i.bag_slot,i.definition_id,i.quality_id,i.upgrade_level,i.attributes,
  -- Jak isMaterialItem w src/client/inventory-view.mjs: plany, zwoje i czipy to „Użytkowe”.
  coalesce(d.slot='materiał' AND i.definition_id NOT IN ('reinforcement-plans','change-scroll','addition-chip','updating-chip','lost-enhancement-scroll','lost-change-stone'),false) AS material,
  CASE d.slot WHEN 'wedka' THEN 3 WHEN 'bron' THEN 2 WHEN 'zbroja' THEN 2 WHEN 'stroj' THEN 2 ELSE 1 END AS height,
  -- Wędki z trwającego łowienia nie wolno usunąć (trigger), więc dostaje miejsce jako pierwsza.
  bool_or(EXISTS(SELECT 1 FROM fishing_sessions f WHERE f.rod_id=i.id AND f.ends_at>clock_timestamp())) AS fishing,
  sum(i.quantity) AS quantity,
  array_agg(i.id) AS ids,
  jsonb_agg(jsonb_build_object('id',i.id,'quantity',i.quantity) ORDER BY i.id) AS item_rows,
  NULL::int AS placed
 FROM inventory_items i LEFT JOIN defs d ON d.definition_id=i.definition_id
 WHERE i.bag_slot IS NOT NULL AND d.slot IS DISTINCT FROM 'energia-ki'
 GROUP BY i.character_id,i.bag_slot,i.definition_id,i.quality_id,i.upgrade_level,i.attributes,d.slot;

 -- Bez indeksu i statystyk każda postać i każdy przenoszony stos czytają całą tabelę (czas rósł kwadratowo).
 CREATE INDEX ON bag_units(character_id);
 ANALYZE bag_units;

 FOR hero IN SELECT DISTINCT character_id FROM bag_units LOOP
  anchors:=array_fill(false,ARRAY[360]);
  covered:=array_fill(false,ARRAY[360]);
  rod_cells:=array_fill(false,ARRAY[360]);
  -- Kratki rzeczy, które mogą zostać na miejscu: przenoszona wędka omija je, gdy ma gdzie.
  taken:=array_fill(false,ARRAY[360]);
  FOR unit IN SELECT u.bag_slot,u.height FROM bag_units u WHERE u.character_id=hero AND NOT u.fishing
   AND ((u.bag_slot BETWEEN 0 AND 179 AND NOT u.material) OR (u.bag_slot BETWEEN 180 AND 359 AND u.material)) LOOP
   FOR step IN 0..unit.height-1 LOOP
    IF (unit.bag_slot+6*step)/60=unit.bag_slot/60 THEN taken[unit.bag_slot+6*step+1]:=true; END IF;
   END LOOP;
  END LOOP;
  -- Najpierw wędka w użyciu, potem rzeczy już w swojej części (zostają na miejscu), na końcu przenoszone.
  FOR unit IN
   SELECT u.ctid AS row_id,u.*,CASE WHEN u.fishing THEN 0 WHEN (u.bag_slot BETWEEN 0 AND 179 AND NOT u.material) OR (u.bag_slot BETWEEN 180 AND 359 AND u.material) THEN 1 ELSE 2 END AS priority
   FROM bag_units u WHERE u.character_id=hero
   ORDER BY priority,u.bag_slot,u.definition_id,u.ids
  LOOP
   lo:=CASE WHEN unit.material THEN 180 ELSE 0 END;
   place:=NULL;
   -- Zapisana rzecz pod wysokim przedmiotem zachowuje pole, tak jak w interfejsie.
   IF unit.priority=1 AND NOT anchors[unit.bag_slot+1] AND NOT rod_cells[unit.bag_slot+1] THEN
    place:=unit.bag_slot;
   END IF;
   -- Identyczny stos już w tej części: dołącza do jego pola.
   IF place IS NULL THEN
    SELECT u.placed INTO place FROM bag_units u
     WHERE u.character_id=hero AND u.placed>=lo AND u.placed<lo+180 AND u.definition_id=unit.definition_id AND u.quality_id=unit.quality_id
      AND u.upgrade_level=unit.upgrade_level AND u.attributes=unit.attributes
     ORDER BY u.placed LIMIT 1;
   END IF;
   IF place IS NULL THEN
    -- Własne pole, jeśli mieści się w części (wędka), inaczej pierwsze wolne. Wędka w użyciu próbuje dwa razy:
    -- najpierw obok rzeczy zostających na miejscu, potem gdziekolwiek (one się wtedy przenoszą).
    FOR spare IN CASE WHEN unit.fishing THEN 0 ELSE 1 END..1 LOOP
     FOREACH cell IN ARRAY array_prepend(unit.bag_slot,ARRAY(SELECT generate_series(lo,lo+179))) LOOP
      CONTINUE WHEN cell<lo OR cell>=lo+180;
      fits:=true;
      FOR step IN 0..unit.height-1 LOOP
       -- Wysoki przedmiot nie wychodzi poza kartę (60 pól).
       IF (cell+6*step)/60<>cell/60 THEN fits:=false; EXIT; END IF;
       IF anchors[cell+6*step+1] OR covered[cell+6*step+1] OR (spare=0 AND taken[cell+6*step+1]) THEN fits:=false; EXIT; END IF;
      END LOOP;
      IF fits THEN place:=cell; EXIT; END IF;
     END LOOP;
     EXIT WHEN place IS NOT NULL;
    END LOOP;
   END IF;

   IF place IS NULL THEN
    INSERT INTO character_mail(recipient_id,sender_label,subject,body,attachment,kind,expires_at)
    VALUES(unit.character_id,'System','Ekwipunek: przedmiot czeka na poczcie',
     'Zakładki IV–VI plecaka są teraz tylko na materiały, a reszta mieści się w I–III. Na ten przedmiot zabrakło miejsca. Zrób miejsce i odbierz załącznik — ta wiadomość nie wygasa.',
     jsonb_build_object('definitionId',unit.definition_id,'qualityId',unit.quality_id,'quantity',unit.quantity,'upgradeLevel',unit.upgrade_level,'attributes',unit.attributes,'rows',unit.item_rows),
     'system','infinity');
    DELETE FROM inventory_items WHERE id=ANY(unit.ids);
   ELSE
    anchors[place+1]:=true;
    FOR step IN 1..unit.height-1 LOOP
     IF (place+6*step)/60=place/60 THEN
      covered[place+6*step+1]:=true;
      IF unit.fishing AND place<>unit.bag_slot THEN rod_cells[place+6*step+1]:=true; END IF;
     END IF;
    END LOOP;
    UPDATE bag_units u SET placed=place WHERE u.ctid=unit.row_id;
    IF place<>unit.bag_slot THEN
     UPDATE inventory_items SET bag_slot=place WHERE id=ANY(unit.ids);
    END IF;
   END IF;
  END LOOP;
 END LOOP;
 DROP TABLE bag_units;
END $$;
