import test from 'node:test';
import assert from 'node:assert/strict';
import {readOrb,addOrbProgress,transferOrbBar,upgradeOrb,worldFightDamage,orbView,orbWaiting,orbPower,orbExpTable,orbName,orbQuality,duelDamage} from '../src/inventory/ki-orb.mjs';
import {trainingReward} from '../src/character/training.mjs';
import {fitsEquipmentSet,wornKey,itemCategories} from '../src/client/item-categories.mjs';

const orb=extra=>({...readOrb({}),...extra});

test('tabela EXP kuli: 49 progów od 100 do 83000',()=>{
 assert.equal(orbExpTable.length,49);
 assert.deepEqual([orbExpTable[0],orbExpTable[4],orbExpTable[5],orbExpTable[9],orbExpTable[10],orbExpTable[14],orbExpTable[15],orbExpTable[19],orbExpTable[44],orbExpTable[45],orbExpTable[48]],
  [100,500,1000,5000,10000,15000,20000,24000,74000,80000,83000]);
});

test('nazwy i jakości zmieniają się z poziomem',()=>{
 for(const [level,name,quality] of [[1,'Słaba','common'],[10,'Słaba','common'],[11,'Średnia','uncommon'],[21,'Silna','rare'],[31,'Boska','epic'],[41,'Zniszczenia','legendary'],[49,'Zniszczenia','legendary'],[50,'Anielska','mythic']]){
  assert.equal(orbName(level),'Kula Energii KI - '+name);assert.equal(orbQuality(level),quality);
 }
});

test('nadmiar paska przechodzi dalej: 6 h treningu to dwa przekazania',()=>{
 let o=addOrbProgress(orb(),{train:6});
 o=transferOrbBar(o,'train');o=transferOrbBar(o,'train');
 assert.throws(()=>transferOrbBar(o,'train'),/orb_bar_not_full/);
 assert.equal(o.bars.train.v,0);
 // 2000 EXP: 100+200+300+400+500 → poziom 6, 500 EXP zapasu; moc 2×3 z przekazań i 5×5 z poziomów.
 assert.deepEqual([o.level,o.exp,orbPower(o)],[6,500,31]);
});

test('obrażenia: liczy się najlepsza pojedyncza walka, bez podwójnego użycia',()=>{
 let o=addOrbProgress(orb(),{damage:{fight:'a',total:9000}});
 o=addOrbProgress(o,{damage:{fight:'b',total:8000}});
 assert.equal(o.bars.damage.v,9000);
 o=addOrbProgress(o,{damage:{fight:'b',total:25000}});
 o=transferOrbBar(o,'damage');
 o=addOrbProgress(o,{damage:{fight:'b',total:25000}});
 assert.equal(o.bars.damage.v,15000);
 assert.throws(()=>transferOrbBar(o,'damage'),/orb_bar_not_full/);
 assert.equal(addOrbProgress(o,{damage:{fight:'c',total:21000}}).bars.damage.v,21000);
});

test('na mapie obrażenia z kolejnych mobów się nie sumują, boss to jedna walka',()=>{
 const kills=[{enemy:{max:6000}},{enemy:{max:7000}},{enemy:{max:6000}}];
 const mobs=worldFightDamage({mode:'mob',totalDamage:19000,kills:3},kills,'b1');
 assert.equal(mobs.total,7000);
 assert.equal(addOrbProgress(orb(),{damage:mobs}).bars.damage.v,7000);
 assert.equal(worldFightDamage({mode:'mob',totalDamage:500,kills:0},[],'b1'),null);
 assert.deepEqual(worldFightDamage({mode:'boss',totalDamage:19000,kills:0},[],'b2'),{fight:'b2',total:19000});
});

test('bramka jakości: pełny EXP blokuje przekazania, paski rosną, przycisk wymaga wszystkiego',()=>{
 let o=orb({level:10,exp:orbExpTable[9],power:55,players:10,frags:50});
 assert.ok(orbWaiting(o));
 o=addOrbProgress(o,{mob:30});
 assert.equal(o.bars.mob.v,30);
 assert.throws(()=>transferOrbBar(o,'mob'),/orb_waiting_quality/);
 assert.throws(()=>upgradeOrb(o,499),/orb_requirements/);
 assert.throws(()=>upgradeOrb({...o,power:54},500),/orb_requirements/);
 const up=upgradeOrb(o,500);
 assert.deepEqual([up.level,up.exp,up.players,up.frags,up.power],[11,0,0,0,55]);
 assert.equal(up.bars.mob.v,30);
});

test('nadmiar EXP ponad bramkę nie przepada i poziom 50 jest końcem',()=>{
 const o=addOrbProgress(orb({level:9,exp:0}),{train:2});
 const at=transferOrbBar({...o,exp:3900},'train');
 assert.equal(at.level,10);assert.equal(at.exp,900);
 const top=transferOrbBar(addOrbProgress(orb({level:50}),{mob:10}),'mob');
 assert.deepEqual([top.level,top.exp,top.power],[50,0,1]);
});

test('okno dostaje tylko procenty pasków',()=>{
 const view=orbView({definition_id:'energia-ki-czerwona',attributes:{orb:{bars:{mob:{v:5,n:0}}}}},500);
 assert.equal(view.attribute,'strength');
 assert.deepEqual(view.bars[0],{key:'mob',pct:50,ready:false});
 assert.deepEqual(view.requirements[0],{key:'level',have:1,required:10});
 assert.equal(view.canUpgrade,false);
});

test('obrażenia z dziennika pojedynku według strony',()=>{
 const log=[{side:'player',events:[{kind:'hit',damage:10},{kind:'bleedTick',damage:3}]},{side:'enemy',events:[{kind:'technique',damage:7},{kind:'bleedTick',damage:2}]}];
 assert.equal(duelDamage(log,'player'),12);assert.equal(duelDamage(log,'enemy'),10);
});

test('jedno miejsce na kulę i +20% do bazy treningu tylko jej atrybutu',()=>{
 const d={slot:'energia',stackable:false};
 assert.ok(fitsEquipmentSet('energia-ki-biala',d,'main')&&fitsEquipmentSet('energia-ki-biala',d,'pvp'));
 assert.equal(wornKey('pvp','energia'),'main:energia');
 assert.deepEqual(itemCategories('energia-ki-biala',d),['kula-ki']);
 assert.equal(trainingReward('speed',1,10,{orbAttribute:'speed'}),60);
 assert.equal(trainingReward('ki',1,10,{orbAttribute:'speed'}),50);
});
