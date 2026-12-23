import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyCompetitiveRules,validateCompetitiveRules,competitiveReferenceIssues,arenaFameCost} from '../src/content/competitive-rules.mjs';
import {arenaFameChange} from '../src/battle/arena-fame.mjs';
import {tournamentCategories} from '../src/battle/tournament-rules.mjs';
test('legacy competitive defaults and configurable fame transfer',()=>{
 const d=legacyCompetitiveRules();assert.equal(d.arena.fightLimit,10);assert.equal(d.tournament.fee,10000);assert.deepEqual(validateCompetitiveRules(d),d);
 d.arena.fameBand=50;d.arena.fameTransfer=3;assert.equal(arenaFameCost(701n,500n,d.arena),12n);assert.deepEqual(arenaFameChange(701n,500n,'win',0n,d.arena),{player:-12n,opponent:12n});
 assert.equal(competitiveReferenceIssues(d,new Map()).length,12);
});
test('invalid economic and admission parameters are rejected',()=>{
 for(const mutate of [d=>d.arena.refreshLimit=101,d=>d.arena.fameBand=0,d=>d.arena.cooldownMinutes=-1,d=>d.tournament.fee=-1,d=>delete d.tournament.categories['1-20'],d=>d.tournament.categories['1-20'].premium=1.5,d=>d.pvp.zenkaiBoostPerLevel=-1,d=>d.pvp.zenkaiBoostPerLevel='2',d=>d.pvp={}]){
  const d=legacyCompetitiveRules();mutate(d);assert.throws(()=>validateCompetitiveRules(d),/invalid_content_definition/);
 }
});
test('rules published before the Zenkai Boost multiplier get the default',()=>{
 const old=legacyCompetitiveRules();delete old.pvp;
 assert.equal(validateCompetitiveRules(old).pvp.zenkaiBoostPerLevel,2);
});
test('tournament categories run from 1-20 to 500+ with small, medium and large chests',()=>{
 const names=Object.keys(tournamentCategories);
 assert.deepEqual(names,['1-20','21-50','51-100','101-149','150-199','200-249','250-299','300-349','350-399','400-449','450-499','500+']);
 // Zakresy nie zachodzą na siebie i przylegają do siebie.
 names.reduce((end,name)=>{assert.equal(tournamentCategories[name].min,end+1,name);return tournamentCategories[name].max;},0);
 assert.ok(tournamentCategories['500+'].max>=1000000);
 const chest=name=>tournamentCategories[name].chest;
 for(const name of ['101-149'])assert.equal(chest(name),'turniej-skrzynka-mala');
 for(const name of ['150-199','200-249','250-299','300-349','350-399'])assert.equal(chest(name),'turniej-skrzynka-srednia',name);
 for(const name of ['400-449','450-499','500+'])assert.equal(chest(name),'turniej-skrzynka-duza',name);
 // Domyślne zasady i walidator znają te same kategorie, a starsza rewizja z trzema kategoriami nadal przechodzi.
 assert.deepEqual(Object.keys(legacyCompetitiveRules().tournament.categories),names);
 const old=legacyCompetitiveRules();for(const name of names.slice(3))delete old.tournament.categories[name];
 assert.doesNotThrow(()=>validateCompetitiveRules(old));
});
