-- Same definicje materiałów. Źródła zdobycia pozostają do ustawienia w kreatorze.
DO $$
DECLARE old_id uuid; new_id uuid; rules jsonb; medal record; tier integer;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;

 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,'item',slug,
  '{"slot":"materiał","qualityIds":["common"],"defaultQualityId":"common","requiredLevel":1,"stackable":true,"sellable":false,"sell":0,"base":{}}'::jsonb
  || jsonb_build_object('name',label,'image','assets/items/'||slug||'.png')
 FROM (VALUES
  ('czaszka-pterodaktyla','Czaszka pterodaktyla'),
  ('kiel-tyranozaura','Kieł tyranozaura'),
  ('plyta-grzbietowa-stegozaura','Płyta grzbietowa stegozaura'),
  ('rog-triceratopsa','Róg triceratopsa'),
  ('skorupa-jaja-dinozaura','Skorupa jaja dinozaura'),
  ('pioro-ognistego-ptaka','Pióro ognistego ptaka'),
  ('luska-rzecznego-smoka','Łuska rzecznego smoka'),
  ('pazur-niedzwiedzia-bandyty','Pazur niedźwiedzia bandyty'),
  ('was-olbrzymiego-suma','Wąs olbrzymiego suma'),
  ('zab-pustynnego-wilka','Ząb pustynnego wilka'),
  ('kolec-olbrzymiego-jeza','Kolec olbrzymiego jeża'),
  ('plytka-skorupy-zolwia','Płytka skorupy żółwia'),
  ('szczypce-kraba-olbrzyma','Szczypce kraba olbrzyma'),
  ('pletwa-latajacej-ryby','Płetwa latającej ryby'),
  ('zadlo-pustynnego-skorpiona','Żądło pustynnego skorpiona'),
  ('kreg-olbrzymiego-weza','Kręg olbrzymiego węża'),
  ('kwiat-wody-bogow','Kwiat wody bogów'),
  ('strak-fasoli-zen','Strąk fasoli Zen'),
  ('korzen-z-gory-paozu','Korzeń z Góry Paozu'),
  ('lisc-wachlarzowca','Liść wachlarzowca'),
  ('jagody-z-gory-ognia','Jagody z Góry Ognia'),
  ('ped-bambusa-pustelnika','Pęd bambusa pustelnika'),
  ('grzyb-przemiany','Grzyb przemiany'),
  ('szyszka-wysokogorska','Szyszka wysokogórska'),
  ('kwiat-smoczego-oddechu','Kwiat smoczego oddechu'),
  ('owoc-rajskiego-drzewa','Owoc rajskiego drzewa'),
  ('ciern-diabelskiej-rozy','Cierń diabelskiej róży'),
  ('klos-ryzu-z-pol-paozu','Kłos ryżu z pól Paozu'),
  ('miazsz-pustynnego-kaktusa','Miąższ pustynnego kaktusa'),
  ('koralowiec-z-wyspy-zolwia','Koralowiec z wyspy żółwia'),
  ('nasiono-swietego-drzewa','Nasiono świętego drzewa'),
  ('platki-wisni-z-turnieju','Płatki wiśni z turnieju'),
  ('kora-drzewa-ajisa','Kora drzewa Ajisa'),
  ('sadzonka-ajisy','Sadzonka Ajisy'),
  ('perla-z-morz-namek','Perła z mórz Namek'),
  ('sok-z-nameczanskiej-agawy','Sok z nameczańskiej agawy'),
  ('rog-smoka-porungi','Róg smoka Porungi'),
  ('glina-ze-smoczej-figurki','Glina ze smoczej figurki'),
  ('czulki-nameczanskiej-zaby','Czułki nameczańskiej żaby'),
  ('rozgwiazda-z-namek','Rozgwiazda z Namek'),
  ('nasiona-saibamenow','Nasiona Saibamenów'),
  ('kwas-saibamena','Kwas Saibamena'),
  ('futro-wielkiej-malpy','Futro wielkiej małpy'),
  ('soczewka-kapsuly-desantowej','Soczewka kapsuły desantowej'),
  ('zywica-z-planety-vegeta','Żywica z planety Vegeta'),
  ('skala-z-planety-krola-kaio','Skała z planety króla Kaio'),
  ('luska-z-wezowej-drogi','Łuska z Wężowej Drogi'),
  ('jedwab-z-szat-kaio','Jedwab z szat Kaio'),
  ('cewka-komory-grawitacyjnej','Cewka komory grawitacyjnej'),
  ('zawor-kapsuly-hoi-poi','Zawór kapsuły Hoi-Poi'),
  ('ogniwo-maszyny-czasu','Ogniwo maszyny czasu'),
  ('smiglo-robota-zwiadowczego','Śmigło robota zwiadowczego'),
  ('przekaznik-armii-czerwonej-wstegi','Przekaźnik Armii Czerwonej Wstęgi'),
  ('przegub-androida','Przegub androida'),
  ('sztuczne-sciegno','Sztuczne ścięgno'),
  ('oko-robota-strazniczego','Oko robota strażniczego'),
  ('filtr-komory-leczniczej','Filtr komory leczniczej'),
  ('probka-plynu-regeneracyjnego','Próbka płynu regeneracyjnego'),
  ('rdzen-nieskonczonej-energii','Rdzeń nieskończonej energii'),
  ('absorber-energii-androida','Absorber energii androida'),
  ('wylinka-cella','Wylinka Cella'),
  ('plytka-biopancerza-cella','Płytka biopancerza Cella'),
  ('blona-skrzydla-cyborga','Błona skrzydła cyborga'),
  ('zarodek-z-inkubatora','Zarodek z inkubatora'),
  ('fragment-kokonu-buu','Fragment kokonu Buu'),
  ('masa-regeneracyjna-majina','Masa regeneracyjna Majina'),
  ('skamieniala-kropla-sliny-dabury','Skamieniała kropla śliny Dabury'),
  ('wosk-pieczeci-czarnoksieznika','Wosk pieczęci czarnoksiężnika'),
  ('esencja-cukrowej-przemiany','Esencja cukrowej przemiany'),
  ('odlamek-kachinu','Odłamek kachinu'),
  ('odlamany-jelec-miecza-z','Odłamany jelec miecza Z'),
  ('piasek-komnaty-ducha-i-czasu','Piasek Komnaty Ducha i Czasu'),
  ('nic-z-plaszcza-demona','Nić z płaszcza demona'),
  ('kadzidlo-z-palacu-enmy','Kadzidło z pałacu Enmy'),
  ('kwiat-z-zaswiatow','Kwiat z zaświatów'),
  ('owoc-drzewa-kaioshinow','Owoc drzewa Kaioshinów'),
  ('kamien-z-areny-zaswiatow','Kamień z areny zaświatów'),
  ('atrament-z-ksiegi-wyrokow','Atrament z księgi wyroków'),
  ('puch-magicznego-dywanu','Puch magicznego dywanu'),
  ('kropla-magicznego-nektaru','Kropla magicznego nektaru'),
  ('krysztal-czasu','Kryształ czasu'),
  ('odlamek-pierscienia-czasu','Odłamek pierścienia czasu'),
  ('roza-z-aury-rose','Róża z aury Rosé'),
  ('iskra-zniszczenia','Iskra zniszczenia'),
  ('pioro-anielskiej-aury','Pióro anielskiej aury'),
  ('okruch-areny-turnieju-mocy','Okruch areny Turnieju Mocy'),
  ('luska-super-smoka','Łuska Super Smoka'),
  ('odlamek-szkla-z-planety-vampa','Odłamek szkła z planety Vampa'),
  ('zuwacz-bestii-z-vampy','Żuwacz bestii z Vampy'),
  ('strzep-futra-ba','Strzęp futra Ba'),
  ('ruda-z-planety-m2','Ruda z planety M2'),
  ('nanowlokno-tsufulian','Nanowłókno Tsufulian'),
  ('kropla-plynnego-metalu-baby','Kropla płynnego metalu Baby'),
  ('fragment-maski-generala-rilldo','Fragment maski generała Rilldo'),
  ('luska-lodowego-smoka','Łuska lodowego smoka'),
  ('rdzen-slonecznego-smoka','Rdzeń słonecznego smoka'),
  ('chityna-robaka-fuzji','Chityna robaka fuzji'),
  ('odlamek-pancerza-tamagamiego','Odłamek pancerza Tamagamiego'),
  ('pylek-kwiatu-z-krolestwa-demonow','Pyłek kwiatu z Królestwa Demonów'),
  ('fragment-trzeciego-oka','Fragment Trzeciego Oka')
 ) AS materials(slug,label);

 -- Zostaw grafiki wybrane wcześniej przez operatora i wszystkie reguły zdobywania.
 SELECT data INTO STRICT rules FROM content_definitions
 WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='medals';
 FOR medal IN SELECT value->>'id' AS slug, ordinality-1 AS idx
  FROM jsonb_array_elements(rules->'medals') WITH ORDINALITY
  WHERE value->>'id' IN (
   'pogromca-potworow',
   'mistrz-sztuk-walk',
   'niepokonany',
   'cierpliwy',
   'rozmowca',
   'najsilniejszy',
   'mistrz-ki',
   'weteran',
   'poszukiwacz',
   'wytrwaly',
   'medrzec',
   'wojownik',
   'saiyan',
   'pustelnik',
   'zolw',
   'niezrownany',
   'blyskawica',
   'fala',
   'najwyzszy',
   'wszechmogacy'
  )
 LOOP
  FOR tier IN 0..4 LOOP
   IF coalesce(rules->'medals'->(medal.idx::int)->'tiers'->tier->>'image','')='' THEN
    rules:=jsonb_set(rules,ARRAY['medals',medal.idx::text,'tiers',tier::text,'image'],
      to_jsonb('assets/items/medal-'||medal.slug||'-'||(tier+1)||'.png'));
   END IF;
  END LOOP;
 END LOOP;
 UPDATE content_definitions SET data=rules
 WHERE revision_id=new_id AND kind='combat_rules' AND definition_id='medals';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
