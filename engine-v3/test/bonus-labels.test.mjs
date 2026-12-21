import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {baseBonusLines,bonusName,creatorBonuses} from '../src/client/bonus-labels.mjs';
import {spiritEquipmentModifiers} from '../src/character/spirit-modifiers.mjs';
import {statisticsExtras} from '../src/character/combat-stats-http.mjs';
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
test('niedziałające bonusy, zera i pojedyncze atrybuty sprzętu są pomijane',()=>{
 const stats={techniqueDamagePct:5,merchantDiscountPct:2,strength:4,ki:0,attackPair:3,hp:10,maxHp:99};
 assert.deepEqual(baseBonusLines(stats,String),['HP +10']);
 assert.deepEqual(baseBonusLines({strength:4},String,{title:true}),['Siła +4']);
 for(const key of ['techniqueDamagePct','merchantDiscountPct','combineChancePct','runeChancePct','adventureChancePct','attackPair','essenceAttackPair','fixed_raceDamage_majin','strength'])assert.equal(bonusName(key),null,key);
});
test('procentowe mają % w nazwie, stałe nie; lista kreatora zna tylko działające',()=>{
 assert.equal(bonusName('critChance'),'Szansa na trafienie krytyczne (%)');
 assert.equal(bonusName('defense'),'Obrona');
 assert.ok(!('strength' in creatorBonuses()));assert.ok('strength' in creatorBonuses(true));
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
