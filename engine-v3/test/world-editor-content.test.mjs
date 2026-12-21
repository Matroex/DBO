import test from 'node:test';
import assert from 'node:assert/strict';
import {createContentTabs,slugId,enemyId,newEnemy,blankStep,structureLocked,setRequirement,stepProblem,pickupProblem,previewTargets,pickPoint,requirementLabels} from '../public/world-editor-content.mjs';

test('ids are ascii and free',()=>{
 assert.equal(slugId('Żółw i Łódź!'),'zolw-i-lodz');
 assert.equal(slugId('Żółw',['zolw','zolw-2']),'zolw-3');
 assert.equal(slugId('???'),'quest');
 assert.equal(enemyId('mountainTown',1),'mountaintown:mob:0');
 assert.equal(enemyId('mountainTown',null),'mountaintown:boss');
 assert.equal(newEnemy('m',null).stats.hp,1);
 assert.equal(newEnemy('m',3).variant,3);
});
test('structure locks only for stage-numbered references',()=>{
 const q=(id,data)=>({id,data:{steps:[],...data}});
 assert.equal(structureLocked([q('a',{legacyPrerequisite:{kind:'b'}})],'b'),false);
 assert.equal(structureLocked([q('a',{legacyPrerequisite:{kind:'b',stage:3}})],'b'),true);
 assert.equal(structureLocked([q('a',{steps:[{requirement:'quest-victory',requiredQuestId:'b'}]})],'b'),true);
});
test('changing requirement drops type fields and keeps unknown ones',()=>{
 const step={...blankStep('m'),custom:7,killVariants:[1],requirement:'kill',target:'Wilk',count:5};
 setRequirement(step,'upgrade');
 assert.equal(step.custom,7);assert.equal(step.killVariants,undefined);assert.equal(step.count,1);
 assert.equal(stepProblem(step),null);
 setRequirement(step,'climb');
 assert.equal(step.upgradePolicy,undefined);assert.equal(step.target,'high-tower');assert.equal(step.climb.rewardOnClear,true);
 for(const requirement of Object.keys(requirementLabels)){
  const s=setRequirement(blankStep('m'),requirement);
  const needsChoice=['item','loot','boss','kill','quest','quest-victory'].includes(requirement);
  assert.equal(stepProblem(s)!==null,needsChoice,requirement);
 }
});
test('incomplete rewards and pickups are reported',()=>{
 assert.ok(stepProblem({...blankStep('m'),rewards:[{type:'item',item:'',amount:1}]}));
 assert.ok(stepProblem({...blankStep('m'),button:' '}));
 const p={itemId:'i',x:1,y:2,amount:1,when:'always'};
 assert.equal(pickupProblem(p),null);
 assert.ok(pickupProblem({...p,x:undefined}));
 assert.ok(pickupProblem({...p,amount:101}));
 assert.ok(pickupProblem({...p,when:'after',questId:'q'}));
 assert.equal(pickupProblem({...p,when:'complete',questId:'q'}),null);
});
test('map points snap to targets and stay inside the map',()=>{
 const map={sizeX:10,sizeY:10,npc:[{x:50,y:60,label:'Bulma'}],scenery:[{x:100,y:100,width:20,height:40,label:'Dom'},{x:1,y:1}],portals:[],mobs:{x:200,y:200}};
 assert.deepEqual(previewTargets(map).map(t=>[t.targetKind,t.x,t.y]),[['npc',50,60],['scenery',110,120],['mobs',200,200]]);
 assert.deepEqual(pickPoint(map,53,62,10),{x:50,y:60,label:'Bulma',targetKind:'npc'});
 assert.deepEqual(pickPoint(map,999,-5,10,'Arena'),{x:320,y:0,label:'Arena',targetKind:'free'});
});
test('factory needs no DOM',()=>{
 const tabs=createContentTabs({hosts:{}});
 assert.equal(tabs.hasUnsaved(),false);
 assert.deepEqual(tabs.quests(),[]);
});

test('invisible points are offered as quest targets with a number instead of a name',()=>{
 const map={sizeX:20,sizeY:20,spawn:{x:5,y:6,hidden:true},npc:[{x:50,y:60,hidden:true,label:''},{x:70,y:80,label:'Ala'}],dungeon:{x:9,y:9}};
 assert.deepEqual(previewTargets(map).map(t=>[t.targetKind,t.label]),[['npc','NPC 1 (punkt)'],['npc','Ala'],['spawn','Start'],['dungeon','Loch']]);
 assert.equal(pickPoint(map,52,62,10).label,'NPC 1 (punkt)');
});
test('story drop: the author picks mob and chance, the server checks them',async()=>{
 const {validateStudioDefinition}=await import('../src/content/studio-validators.mjs');
 const s=setRequirement(blankStep('m'),'loot');
 s.target='i';assert.ok(stepProblem(s));
 s.drop={mapId:'m',enemyId:'m:boss',chancePct:2.5};assert.equal(stepProblem(s),null);
 const quest=steps=>({id:'q',name:'Q',mapId:'m',steps});
 validateStudioDefinition('quest',quest([s,{...blankStep('m'),requirement:'item',target:'i',drop:s.drop}]));
 for(const bad of [{...s,drop:undefined},{...s,count:2},{...s,drop:{...s.drop,chancePct:101}},{...blankStep('m'),drop:s.drop}])
  assert.throws(()=>validateStudioDefinition('quest',quest([bad])),/invalid_content_definition/);
 setRequirement(s,'none');assert.equal(s.drop,undefined);
});
