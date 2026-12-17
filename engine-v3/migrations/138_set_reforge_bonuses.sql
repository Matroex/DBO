-- Zestawy 100/250/500 (Saiyan i Ziemianin): nowe bonusy bazowe za przekucie i własne skalowanie procentów.
-- Zestaw 100: dziedziczy połowę białego setu + stałe bonusy bazowe. Zestaw 250: bonusy procentowe (1% rośnie do 10% na +9), dziedziczone są tylko procenty.
-- Zestaw 500: procenty bez limitu, każde ulepszenie +1%. Wartości z tego pliku zastępują dotychczasowe statystyki bazowe tych przedmiotów.
DO $$
DECLARE old_id uuid; new_id uuid;
BEGIN
 SELECT id INTO STRICT old_id FROM content_revisions WHERE status='published' FOR UPDATE;
 INSERT INTO content_revisions(schema_version,parent_revision_id)
 SELECT schema_version,id FROM content_revisions WHERE id=old_id RETURNING id INTO new_id;
 INSERT INTO content_definitions(revision_id,kind,definition_id,data)
 SELECT new_id,kind,definition_id,data FROM content_definitions WHERE revision_id=old_id;
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueAttackMin":10,"techniqueAttackMax":10},"growth":{"keys":{"attackSpeedPct":{"target":20}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-miecz';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueAttackMin":10,"techniqueAttackMax":10},"growth":{"keys":{"attackSpeedPct":{"target":20}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-bron';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"attackValuePct":1,"techniqueValuePct":1,"averageDamagePct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-miecz';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"attackValuePct":1,"techniqueValuePct":1,"averageDamagePct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-bron';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"expBonusPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-miecz-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"expBonusPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-bron';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxHp":50}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-opaska';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxHp":50}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-opaska';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxHpPct":1,"defensePct":1,"critChance":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-opaska';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxHpPct":1,"defensePct":1,"critChance":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-opaska';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"particleDoubleChancePct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-opaska-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"particleDoubleChancePct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-opaska';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueAttackMin":10,"techniqueAttackMax":10}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-kolczyki';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueAttackMin":10,"techniqueAttackMax":10}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-kolczyki';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueValuePct":1,"attackValuePct":1,"averageTechniqueDamagePct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-kolczyki';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueValuePct":1,"attackValuePct":1,"averageTechniqueDamagePct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-kolczyki';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"allStatsPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-kolczyki-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"allStatsPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-kolczyki';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defense":20}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-naszyjnik';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defense":20}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-naszyjnik';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defensePct":1,"maxHpPct":1,"monsterDamageReductionPct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-naszyjnik';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defensePct":1,"maxHpPct":1,"monsterDamageReductionPct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-naszyjnik';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueCritDamage":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-naszyjnik-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueCritDamage":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-naszyjnik';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"moveSpeedPct":-10,"maxHp":50}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-zbroja';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"moveSpeedPct":-10,"maxHp":50}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-zbroja';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"moveSpeedPct":-15,"maxHpPct":1,"defensePct":1,"criticalDamageReduction":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-zbroja';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"moveSpeedPct":-15,"maxHpPct":1,"defensePct":1,"criticalDamageReduction":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-zbroja';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"moveSpeedPct":-10,"critDamage":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-pancerz-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"moveSpeedPct":-10,"critDamage":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-zbroja';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxKi":50}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-rekawice';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxKi":50}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-rekawice';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxKiPct":1,"defensePct":1,"allStatsPct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-rekawice';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"maxKiPct":1,"defensePct":1,"allStatsPct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-rekawice';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"expBonusPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-rekawice-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"expBonusPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-rekawice';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"critChance":1},"growth":{"keys":{"critChance":{"target":10}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-pas';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"critChance":1},"growth":{"keys":{"critChance":{"target":10}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-pas';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defensePct":1,"allStatsPct":1},"growth":{"default":{"target":10},"keys":{"critChance":{"target":15}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-pas';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defensePct":1,"allStatsPct":1},"growth":{"default":{"target":10},"keys":{"critChance":{"target":15}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-pas';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"particleTripleChancePct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-pas-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"particleTripleChancePct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-pas';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueAttackMin":10,"techniqueAttackMax":10}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-pierscien';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueAttackMin":10,"techniqueAttackMax":10}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-pierscien';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueValuePct":1,"attackValuePct":1,"averageTechniqueDamagePct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-pierscien';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueValuePct":1,"attackValuePct":1,"averageTechniqueDamagePct":1},"growth":{"default":{"target":10}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-pierscien';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"expBonusPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-pierscien-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"expBonusPct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-pierscien';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defense":20},"growth":{"keys":{"moveSpeedPct":{"target":10}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-50-buty';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defense":20},"growth":{"keys":{"moveSpeedPct":{"target":10}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-100-buty';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defensePct":1,"allStatsPct":1},"growth":{"default":{"target":10},"keys":{"moveSpeedPct":{"target":20}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='sayan-250-buty';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"defensePct":1,"allStatsPct":1},"growth":{"default":{"target":10},"keys":{"moveSpeedPct":{"target":20}}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-250-buty';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueValuePct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='royal-500-buty-krola-saiyan';
 UPDATE content_definitions SET data=(data-'growth')||'{"base":{"techniqueValuePct":10},"growth":{"default":{"perLevel":1}}}'::jsonb WHERE revision_id=new_id AND kind='item' AND definition_id='earth-500-buty';
 UPDATE content_revisions SET status='archived' WHERE id=old_id;
 UPDATE content_revisions SET status='published' WHERE id=new_id;
END $$;
