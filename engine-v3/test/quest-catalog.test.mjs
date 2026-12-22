import {spiritTotalPoints} from '../src/character/spirit.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {projectQuestCatalog,liveStoryEnemy} from '../src/content/quest-catalog.mjs';
const row={id:'q',data:{name:'Quest',mapId:'a',steps:[{mapId:'a',requirement:'kill',count:3,target:'mob'}]}};
test('catalog hides unmet prerequisites but retains started pinned quests',()=>{
 const gated={...row,data:{...row.data,legacyPrerequisite:{kind:'old',stage:2}}};
 assert.deepEqual(projectQuestCatalog([gated],'a'),[]);
 assert.deepEqual(projectQuestCatalog([{...gated,prerequisite_completed:true,prerequisite_step:1}],'a'),[]);
 assert.equal(projectQuestCatalog([{...gated,prerequisite_completed:true,prerequisite_step:2}],'a').length,1);
 assert.equal(projectQuestCatalog([{...gated,quest_id:'q',step_index:0}],'a').length,1);
});
test('catalog projects authoritative counters and hides completed or distant quests',()=>{
 const started={...row,quest_id:'q',step_index:0,counter:'2'};
 assert.equal(projectQuestCatalog([started],'a')[0].counterReady,false);
 assert.equal(projectQuestCatalog([{...started,counter:'3'}],'a')[0].counterReady,true);
 assert.deepEqual(projectQuestCatalog([{...started,completed:true}],'a'),[]);
 assert.deepEqual(projectQuestCatalog([started],'b'),[]);
});

test('readiness checks item costs together and never counts equipped items in the supplied bag totals',()=>{
 const gated={...row,quest_id:'q',data:{...row.data,steps:[{mapId:'a',requirement:'item',target:'stone',count:2,additionalItems:[{itemId:'stone',quantity:1}]}]}};
 const ctx={inventory:[{definition_id:'stone',upgrade_level:0,quantity:'2'}]};
 assert.equal(projectQuestCatalog([gated],'a',ctx)[0].requirementReady,false);
 ctx.inventory[0].quantity='3';
 assert.equal(projectQuestCatalog([gated],'a',ctx)[0].requirementReady,true);
});
test('spent spirit points and prior quest victories satisfy matching requirements',()=>{
 const make=s=>({...row,data:{...row.data,steps:[{mapId:'a',...s}]}});
 const spirit=(count,state)=>projectQuestCatalog([make({requirement:'spirit-point',count})],'a',{spiritPoints:spiritTotalPoints(state)})[0];
 // Poziom 2 to 5 wydanych punktów: sam awans nie zalicza większej liczby.
 assert.equal(spirit(5,{level:2,points:0}).requirementReady,true);
 assert.equal(spirit(8,{level:2,points:2}).requirementReady,false);
 assert.equal(spirit(8,{level:2,points:2}).counter,'7');
 assert.equal(projectQuestCatalog([{...make({requirement:'training',count:3}),counter:'3'}],'a',{})[0].requirementReady,true);
 const victory=make({requirement:'quest-victory',requiredQuestId:'old',requiredStepIndex:2});
 assert.equal(projectQuestCatalog([victory],'a',{counters:[{quest_id:'old',step_index:2,counter:'1'}]})[0].requirementReady,true);
});

test('quest preview preserves rewards, negative effects and climb timing without changing amounts',()=>{
 const q={...row,data:{...row.data,steps:[{mapId:'a',requirement:'climb',count:1,climb:{startButton:'Wchodzimy',rewardOnClear:true},rewards:[{type:'max-hp',amount:-20},{type:'item',item:'stone',amount:2,enhancement:3},{type:'none',amount:0}],additionalItems:[{itemId:'ticket',quantity:1}]}]}};
 const result=projectQuestCatalog([q],'a')[0];
 assert.deepEqual(result.rewards,[{type:'max-hp',item:null,amount:-20,enhancement:0},{type:'item',item:'stone',amount:2,enhancement:3}]);
 assert.equal(result.rewardOnClear,true);
 assert.equal(result.climbButton,'Wchodzimy');
 assert.deepEqual(result.additionalItems,[{itemId:'ticket',quantity:1}]);
});
test('legacy reward fields remain visible in catalog preview',()=>{
 const q={...row,data:{...row.data,steps:[{mapId:'a',requirement:'none',rewardType:'gold',rewardAmount:500}]}};
 assert.equal(projectQuestCatalog([q],'a')[0].rewards[0].amount,500);
});

test('unstarted editor quest appears on its first stage map rather than its associated map',()=>{
 const collector={id:'nowy-quest-3',data:{name:'Wyzwanie Zbieracza',mapId:'nowa-mapa-5',steps:[{mapId:'armyBase',requirement:'item',target:'quest-turtle-stone',count:50}]}};
 assert.equal(projectQuestCatalog([collector],'armyBase')[0].id,collector.id);
 assert.deepEqual(projectQuestCatalog([collector],'nowa-mapa-5'),[]);
});

test('scripted upgrade readiness reflects actual eligible inventory instances and additional costs',()=>{
 const q={...row,quest_id:'q',data:{...row.data,steps:[{mapId:'a',requirement:'upgrade',count:1,additionalItems:[{itemId:'fee',quantity:1}]}]}};
 const inventory=[{definition_id:'fee',upgrade_level:0,quantity:'1'}];
 assert.equal(projectQuestCatalog([q],'a',{inventory})[0].requirementReady,null);
 assert.equal(projectQuestCatalog([q],'a',{inventory,upgradeReady:new Map([['q',false]])})[0].requirementReady,false);
 assert.equal(projectQuestCatalog([q],'a',{inventory,upgradeReady:new Map([['q',true]])})[0].requirementReady,true);
 assert.equal(projectQuestCatalog([q],'a',{inventory:[],upgradeReady:new Map([['q',true]])})[0].requirementReady,false);
});

test('catalog exposes the actual current stage map and validated editor marker, not later stages',()=>{
 const q={...row,quest_id:'q',step_index:1,data:{...row.data,steps:[{mapId:'a',requirement:'none',point:{x:1,y:2}},{mapId:'b',requirement:'none',point:{x:30,y:40,label:'NPC',targetKind:'npc',ignored:true}}]}};
 assert.deepEqual(projectQuestCatalog([q],'a'),[]);
 const result=projectQuestCatalog([q],'b')[0];
 assert.equal(result.mapId,'b');
 assert.deepEqual(result.point,{x:30,y:40,label:'NPC',targetKind:'npc'});
 q.data.steps[1].point.x=-1;
 assert.equal(projectQuestCatalog([q],'b')[0].point,null);
});

test('quests hardcoded in main get their talk spot, only on the map they belong to',()=>{
 const make=(id,mapId,step_index,step={})=>({id,quest_id:id,step_index,data:{name:id,mapId,steps:Array.from({length:step_index+1},()=>({mapId,requirement:'none',...step}))}});
 const spot=(...args)=>projectQuestCatalog([make(...args)],args[1])[0].point;
 assert.equal(spot('lagoon-white-belt','laguna',0).range,70);
 assert.equal(spot('stadium-first-tournament','stadium',4).label,'Turniej sztuk walk');
 assert.equal(spot('stadium-first-tournament','stadium',5).label,'Wrota stadionu');
 assert.equal(spot('mountain-town-journey','mountainTown',2).label,'Miasto');
 assert.equal(spot('north-journey','mountainLake',0,{legacySceneryIndex:3}).label,'Zamek władcy lasu');
 assert.equal(spot('forest-bulma','mountain',0),null);
 assert.equal(spot('unknown-quest','forest',0),null);
});

test('hand-in items of the current step are listed with bag counts',()=>{
 const steps=[{mapId:'a',requirement:'none'},{mapId:'a',requirement:'kill',count:2,target:'mob',additionalItems:[{itemId:'staff',quantity:1}]},{mapId:'a',requirement:'white-belt'}];
 const at=(step_index,extra={})=>projectQuestCatalog([{id:'q',data:{name:'q',mapId:'a',steps},step_index,...extra}],'a',{level:1,inventory:[{definition_id:'staff',upgrade_level:4,quantity:'3'},{definition_id:'starter-white-belt',upgrade_level:1,quantity:'1'}]})[0].itemRequirements;
 assert.deepEqual(at(0),[]);
 assert.deepEqual(at(1,{quest_id:'q'}),[{itemId:'staff',need:1,have:3}]);
 assert.deepEqual(at(2,{quest_id:'q'}),[{itemId:'starter-white-belt',need:1,have:0}]);
});
test('no dialog announces the requirement of a later step',()=>{
 const talk={mapId:'a',requirement:'none'},steps=[talk,{mapId:'a',requirement:'item',target:'ball',count:1},talk,{mapId:'a',requirement:'kill',target:'mob',count:5}];
 for(const id of ['q','mountain-wanderer','island-master-training'])for(const step of [0,2]){
  const q=projectQuestCatalog([{id,data:{name:'q',mapId:'a',steps},step_index:step,...(step?{quest_id:id}:{})}],'a',{level:1,inventory:[]})[0];
  assert.deepEqual(q.itemRequirements,[]);assert.equal(q.offerRequirement,undefined);assert.equal(q.requirement,'none');
 }
});
test('a step that moves the hero says where to',()=>{
 const at=teleport=>projectQuestCatalog([{id:'q',data:{name:'q',mapId:'a',steps:[{mapId:'a',requirement:'none',teleport}]},step_index:0,quest_id:'q'}],'a',{level:1,inventory:[]})[0].travel;
 assert.deepEqual(at({mapId:'b',mode:'spawn'}),{mapId:'b'});
 assert.equal(at(undefined),undefined);
});
test('a started quest keeps its pinned step but the marker follows the published point of that step',()=>{
 const old={...row,data:{...row.data,steps:[{...row.data.steps[0],point:{x:321,y:1030,label:'Stary',targetKind:'scenery'}}]},quest_id:'q',step_index:0};
 const at=extra=>projectQuestCatalog([{...old,...extra}],'a')[0];
 assert.deepEqual(at({published_point:{x:381,y:1101,label:'Nowy',targetKind:'free'},published_map:'a'}).point,{x:381,y:1101,label:'Nowy',targetKind:'free'});
 assert.equal(at({published_point:{x:381,y:1101},published_map:'a'}).count,3);
 assert.equal(at({published_point:{x:381,y:1101},published_map:'b'}).point.x,321);
 assert.equal(at({published_point:null,published_map:null}).point.x,321);
});

test('a started story fight shows and uses the enemy of the published step, never a stale pinned one',()=>{
 const step={mapId:'a',requirement:'story',count:1,enemy:{name:'Boss',race:'ziemianin',hp:1000,attack:90}};
 const nerfed={...step,enemy:{...step.enemy,hp:400,attack:30}};
 assert.equal(liveStoryEnemy(step,nerfed).hp,400);
 assert.equal(liveStoryEnemy(step,null).hp,1000);
 assert.equal(liveStoryEnemy(step,{requirement:'kill'}).hp,1000);
 assert.equal(liveStoryEnemy({...step,scriptedDefeat:true},nerfed).hp,1000);
 const started={id:'q',data:{name:'Q',mapId:'a',steps:[step]},quest_id:'q',step_index:0,published_step:nerfed};
 assert.equal(projectQuestCatalog([started],'a')[0].enemy.attack,30);
 assert.equal(projectQuestCatalog([{...started,published_step:null}],'a')[0].enemy.attack,90);
});
