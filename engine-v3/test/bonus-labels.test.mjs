import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {reductionRows,isCurved,baseBonusLines,bonusName,creatorBonuses} from '../src/client/bonus-labels.mjs';
import {spiritEquipmentModifiers} from '../src/character/spirit-modifiers.mjs';
import {statisticsExtras} from '../src/character/combat-stats-http.mjs';
import {curveReductions} from '../src/battle/player-snapshot.mjs';
import {resolveStoredPlans} from '../src/battle/stored-plans.mjs';
import {resolveTechniqueBonuses} from '../src/battle/technique-bonuses.mjs';
import {discounted} from '../src/character/shop.mjs';
import {itemTooltipView} from '../src/inventory/item-view.mjs';

const scaling={flatGrowth:1.5,maxUpgrade:10,percentTarget:5,percentTargetLevel:9,qualityMultipliers:[1,1.1,1.25,1.5,2]};
const linesFor=(slot,base,attributes={})=>baseBonusLines(itemTooltipView({item_scaling:scaling,itemDefs:new Map()},
 {definition_id:'x',quality_id:'common',upgrade_level:0,attributes},{slot,base,stackable:false,qualityIds:['common']}).stats,String);

test('broń z bonusami z kreatora pokazuje je wszystkie',()=>{
 assert.deepEqual(linesFor('bron',{attackValuePct:2,critChance:3,expBonusPct:10}),
  ['Wartość ataku +2%','Szansa na trafienie krytyczne +3%','Premia do doświadczenia +10%']);
});
test('pas Saiyan po przekuciu pokazuje szansę na krytyk i odziedziczoną obronę',()=>{
 assert.deepEqual(linesFor('pas',{critChance:1},{inheritance:{defense:12}}),['Szansa na trafienie krytyczne +1%','Obrona +12']);
});
test('nieznane, niedziałające i zerowe bonusy nie trafiają do dymka',()=>{
 assert.deepEqual(baseBonusLines({costam:5,combineChancePct:2,runeChancePct:1,adventureChancePct:1,ki:0,hp:10,maxHp:99},String),['HP +10']);
});
test('kreator proponuje wszystkie bonusy, procentowe z „%”, czekające z dopiskiem',()=>{
 assert.equal(bonusName('critChance'),'Szansa na trafienie krytyczne (%)');
 assert.equal(bonusName('defense'),'Obrona');
 assert.equal(bonusName('runeChancePct'),'Szansa na osadzenie runy (%) — jeszcze nie działa');
 assert.equal(bonusName('strength'),'Siła');
 for(const key of ['merchantDiscountPct','combineChancePct','adventureChancePct','techniqueDamagePct','attackPair','essenceAttackPair','fixed_raceDamage_majin','strength','speed','endurance','intelligence'])assert.ok(key in creatorBonuses(),key);
});
test('bonusy wpisane przedmiotowi działają jak te z planów',()=>{
 const item=resolveStoredPlans({attackPair:10,fixed_raceDamage_majin:2},'bron',{plans:[['attackPair',4,2]]});
 assert.deepEqual([item.planAttackPvm,item.planAttackPvp,item.raceDamage_majin],[14,7,2]);
 assert.equal(resolveTechniqueBonuses({stats:{},equipment:[{techniqueDamagePct:1,techniqueDamageBonusPct:2}],skills:{techniqueAttack:0},questBonuses:{techniqueDamagePct:0}}).techniqueDamagePct,3);
 assert.deepEqual(baseBonusLines({attackPair:10,merchantDiscountPct:5,strength:3},String),['Wartość ataku (PvM–PvP) +10–5','Ceny u handlarzy −5%','Siła +3']);
 assert.equal(discounted(100,5),95);assert.equal(discounted(1,10),1);
});
test('zakresy ataku, minusy i klucze pokazane jako znaki',()=>{
 assert.deepEqual(baseBonusLines({attackMin:5,attackMax:6,bossRespawnMinutes:2,moveSpeedPct:-10,critChance:1},String,{skip:['critChance']}),
  ['Wartość ataku 5–6 (PvM–PvP)','Czas odrodzenia bossa −2 min','Szybkość ruchu −10%']);
});
test('bonusy pokazane w dymku działają na postać',()=>{
 assert.deepEqual(spiritEquipmentModifiers([{resolved:{spiritualPointChancePct:2,spiritualEarnChancePct:3}}]),{signChancePct:2,earnChancePct:3,extraPointChancePct:2});
 assert.equal(statisticsExtras({stats:{},equipment:[{expBonusPct:4}]}).passive.expBonusPct,4);
});

const ui=readFileSync(new URL('../public/legacy-ui.mjs',import.meta.url),'utf8')
 .replaceAll(/from '\.\/(item-categories|display-number|bonus-labels)\.mjs'/g,(_,name)=>"from '"+new URL('../src/client/'+name+'.mjs',import.meta.url).href+"'");
const {tooltipMarkup}=await import('data:text/javascript;base64,'+Buffer.from('const document={addEventListener(){}};\n'+ui).toString('base64'));

test('dymek: bonusy przedmiotu białe, z dodań kolorowe, tytuł też je pokazuje',()=>{
 const html=tooltipMarkup({definition_id:'x',quality_id:'common',definition:{name:'Pas',slot:'pas',stackable:false},view:{stats:{critChance:1},planBonuses:[['dropChancePct',1,0]]}});
 assert.match(html,/<div class="tip-base">Szansa na trafienie krytyczne \+1%<\/div><div style="color:#598cff !important">\+1% Szansa na drop/);
 assert.match(tooltipMarkup({definition_id:'t',quality_id:'common',definition:{name:'T',slot:'tytul',stackable:false},view:{stats:{strength:2}}}),/<div class="tip-base">Siła \+2<\/div>/);
});

test('[46b] statystyki pokazują, ile redukcji naprawdę działa',()=>{
 assert.deepEqual(reductionRows({k:100,raw:{enemyStrengthReductionPct:150,raceReduction_majin:300}},String),[['Siła przeciwnika','150% (działa 60%)'],['Redukcja obrażeń od Majina (razem z ogólną)','300% (działa 75%)']]);
 assert.ok(isCurved('armorPenetration')&&!isCurved('critChance'));
});

test('[46b] redukcje ze sprzętu: suma ze wszystkich przedmiotów, potem krzywa',()=>{
 const x=curveReductions([{enemyStrengthReductionPct:60,enemyStatsReductionPct:40},{enemyStrengthReductionPct:50,enemyAttackReductionPct:300,damageReductionPct:20,raceReduction_majin:10}],100);
 const sum=key=>x.equipment.reduce((n,item)=>n+(item[key]??0),0);
 assert.equal(sum('enemyStrengthReductionPct'),60);assert.equal(sum('enemySpeedReductionPct'),100*40/140);assert.equal(sum('enemyAttackReductionPct'),75);
 assert.equal(sum('enemyStatsReductionPct'),0);assert.equal(sum('damageReductionPct'),20,'redukcje trafień liczy silnik');
 assert.equal(x.raw.enemyStrengthReductionPct,150);assert.equal(x.raw.raceReduction_majin,30);
});
