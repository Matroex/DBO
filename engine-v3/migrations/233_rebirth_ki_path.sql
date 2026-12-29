-- [T-009] Ścieżka Energii KI: poziomy węzłów (2 na odrodzenie) i efekty węzłów 1–16.
-- tree_nodes zostaje liczbą otwartych węzłów; pusta lista poziomów = po jednym poziomie na otwarty węzeł.
ALTER TABLE character_rebirth ADD COLUMN tree_levels integer[] NOT NULL DEFAULT '{}';
-- Samoczynne odpalanie umiejętności drzewka na mapie; gracz może je wyłączyć.
ALTER TABLE character_rebirth ADD COLUMN tree_auto boolean NOT NULL DEFAULT true;

DO $$
DECLARE old_id uuid; new_id uuid; ki jsonb := '[{"name":"Iskra Zenkai","description":"Szansa na Zenkai Power po walce PvM.","effect":"zenkaiPvm","value":0.1,"step":0.4,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Pamięć KI","description":"Więcej zdobywanego doświadczenia.","effect":"overLevel","value":0,"step":50,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Dyscyplina KI","description":"Większa bazowa wartość treningu.","effect":"trainings","value":0,"step":10,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Porażenie KI","description":"Umiejętność: szansa porazić przeciwnika obrażeniami równymi części Twojej KI.","effect":"kiZap","value":10,"step":10,"levels":10,"cost":1,"extra":20,"kiCost":15,"kiCostStep":0,"cooldown":21},{"name":"Naładowany Cios","description":"Twoje ataki są silniejsze o część Twojej KI.","effect":"kiAttack","value":10,"step":1,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Obieg Energii","description":"Część KI rozkłada się po równo na siłę, szybkość, wytrzymałość i inteligencję.","effect":"kiShare","value":10,"step":2,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Przebijający Promień","description":"Część obrażeń Twoich technik pomija redukcję obrażeń technik.","effect":"kiIgnore","value":10,"step":4,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Pancerz Aury","description":"Twoja wytrzymałość rośnie o część Twojej KI.","effect":"kiEndurance","value":10,"step":1,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Mącenie Umysłu","description":"Inteligencja przeciwnika spada o część Twojej KI.","effect":"kiMind","value":10,"step":1,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Wyssanie KI","description":"Umiejętność: szansa wyssać połowę KI przeciwnika.","effect":"kiDrain","value":1,"step":1,"levels":10,"cost":1,"extra":50,"kiCost":4000,"kiCostStep":500,"cooldown":8},{"name":"Głęboka Medytacja","description":"Mocniejszy trening KI.","effect":"kiTraining","value":1,"step":0.5,"levels":10,"cost":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Przytłaczająca Aura","description":"Gdy masz więcej KI, przeciwnik traci tę różnicę. Kolejne poziomy: siła, szybkość, wytrzymałość, inteligencja, KI.","effect":"kiAura","value":0,"step":1,"levels":5,"cost":1,"extra":50,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Dezintegracja","description":"Szansa zacząć dezintegrację: do końca walki przeciwnik traci co turę część maks. HP.","effect":"kiDisintegrate","value":1,"step":0.1,"levels":10,"cost":1,"extra":10,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Przebudzenie Mocy","description":"Szansa zacząć walkę z podwojoną KI.","effect":"kiAwaken","value":1,"step":0.4,"levels":10,"cost":1,"extra":100,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Dominacja KI","description":"Każdy 1% przewagi KI nad przeciwnikiem zwiększa bazowe obrażenia technik.","effect":"kiDominance","value":1500,"step":4500,"levels":10,"cost":1,"extra":100,"kiCost":0,"kiCostStep":0,"cooldown":0},{"name":"Przeładowanie KI","description":"Umiejętność: szansa na przeładowanie, po którym techniki są silniejsze do końca walki.","effect":"kiOverload","value":1,"step":0.5,"levels":10,"cost":1,"extra":100,"kiCost":50,"kiCostStep":0,"cooldown":21}]';
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 -- Także otwarte szkice. Nazwy i opisy wpisane w kreatorze zostają; inne ścieżki dostają tylko nowe pola.
 UPDATE content_definitions d SET data=jsonb_set(jsonb_set(d.data,'{tree,levelsPerRebirth}','2'),'{tree,paths}',(
  SELECT jsonb_object_agg(p.key,(
   SELECT jsonb_agg(CASE WHEN p.key='ki'
     THEN ki->(n.i::int-1) || jsonb_build_object('name',n.node->'name') || CASE WHEN n.node->>'description'<>'' AND n.i>1 THEN jsonb_build_object('description',n.node->'description') ELSE '{}'::jsonb END
     ELSE '{"step":0,"levels":1,"extra":0,"kiCost":0,"kiCostStep":0,"cooldown":0}'::jsonb || n.node END ORDER BY n.i)
   FROM jsonb_array_elements(p.value) WITH ORDINALITY AS n(node,i)))
  FROM jsonb_each(d.data#>'{tree,paths}') p))
 WHERE d.kind='combat_rules' AND d.definition_id='rebirth'
  AND d.revision_id IN (SELECT id FROM content_revisions WHERE id=new_id OR status='draft' AND id<>old_id);
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
