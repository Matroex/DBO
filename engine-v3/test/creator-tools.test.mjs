import test from 'node:test';
import assert from 'node:assert/strict';
import {findReferences,retiredItemIssues,diffDefinitions} from '../src/content/studio-references.mjs';
import {legacyUpgradeTuning,validateUpgradeTuning} from '../src/content/upgrade-definition.mjs';
import {defaultFishingRules} from '../src/content/fishing-rules.mjs';
import {restoredWorld} from '../src/content/studio-publication.mjs';
import {quoteUpgrade} from '../dist/domain/upgrade.js';

test('references, retired sources and diff',()=>{
 const defs=[{kind:'item',id:'ruda',data:{name:'Ruda',retired:true}},
  {kind:'recipe',id:'smith-crafting',data:{chi:{outputs:['ruda'],materials:[]}}},
  {kind:'recipe',id:'equipment-upgrades',data:{upgradeRecipes:{'saiyan:ruda:1':{}}}}];
 assert.deepEqual(findReferences(defs,[],{kind:'item',id:'ruda'}).map(r=>r.id),['smith-crafting','equipment-upgrades']);
 assert.equal(retiredItemIssues(defs)[0].code,'retired_item_source');
 assert.deepEqual(diffDefinitions(defs,defs),[]);
 assert.equal(diffDefinitions(defs,defs.slice(1))[0].change,'removed');
});

test('retired items are reported in chest rules',()=>{
 const retired=id=>({kind:'item',id,data:{retired:true}});
 const chests={kind:'combat_rules',id:'chest_rules',data:{chests:[{chestId:'skrzynka',keyId:'klucz',pool:[{itemId:'ruda'}]}]}};
 assert.deepEqual(retiredItemIssues([retired('skrzynka'),retired('klucz'),retired('ruda'),chests]).map(i=>i.target),['skrzynka','klucz','ruda']);
});

test('published upgrade tuning changes quotes; defaults stay as main',()=>{
 const catalog=new Map([['starter-red-staff',{id:'starter-red-staff',name:'Kij',slot:'weapon'}]]);
 const quote=rules=>quoteUpgrade('starter-red-staff',0,{race:'saiyan',catalog,rules});
 assert.deepEqual(quote(validateUpgradeTuning(legacyUpgradeTuning())),quote(undefined));
 const tuning=legacyUpgradeTuning();tuning.goldPerStep=123;tuning.chances=tuning.chances.map(()=>50);
 assert.equal(quote(tuning).chance,50);assert.equal(quote(tuning).gold,123);
 assert.equal(quote({...tuning,blockedSlots:['weapon']}),null);
 assert.throws(()=>validateUpgradeTuning({...tuning,goldPerStep:-1}),/invalid_content_definition/);
});

test('restore keeps later maps without references to unknown quests',()=>{
 const merged=restoredWorld({version:1,maps:[{id:'a'}]},{maps:[{id:'a',x:1},{id:'b',npc:[{questId:'new'}],portals:[{requiredQuestId:'new',requiredQuestStep:1,to:'a'}]}]},[]);
 assert.deepEqual(merged.maps,[{id:'a'},{id:'b',npc:[{}],portals:[{to:'a'}]}]);
});

test('retired items are reported in trader stock and fishing rules',()=>{
 const retired=id=>({kind:'item',id,data:{retired:true}});
 const targets=defs=>retiredItemIssues(defs).map(i=>i.id+':'+i.target);
 const shops={kind:'combat_rules',id:'shops',data:{traders:[{id:'handlarz',stock:[{itemId:'ruda',price:1}]}]}};
 assert.deepEqual(targets([retired('ruda'),shops]),['shops:ruda']);
 const fishing={kind:'combat_rules',id:'fishing',data:defaultFishingRules()};
 fishing.data.shell=[{weight:1,itemId:'perla'}];
 const ids=['przyneta-robaki','smazona-'+fishing.data.fish[0].rawId.slice(5),'perla'];
 assert.deepEqual(targets([...ids.map(retired),fishing]),ids.map(id=>'fishing:'+id));
 // Bez własnej definicji łowienie działa na zasadach domyślnych.
 assert.deepEqual(targets([retired('wedka')]),['fishing:wedka']);
});
