import test from 'node:test';
import assert from 'node:assert/strict';
import {auditStudioContent} from '../src/content/studio-audit.mjs';
const maps=[{id:'laguna'}];
const quest=(id,step={})=>({kind:'quest',id,data:{id,name:id,mapId:'laguna',steps:[{mapId:'laguna',dialog:'Test',button:'Dalej',requirement:'none',count:1,rewards:[],...step}]}});
test('valid quest audit',()=>assert.equal(auditStudioContent([quest('a')],maps).ok,true));
test('missing references and cyclic quest dependencies are flagged',()=>{
 const result=auditStudioContent([quest('a',{requirement:'quest',requiredQuestId:'b',rewards:[{type:'item',item:'absent',amount:1}]}),quest('b',{requirement:'quest',requiredQuestId:'a',teleport:{mapId:'unknown',mode:'spawn',x:0,y:0}})],maps);
 assert.equal(result.ok,false);
 for(const code of ['dependency_cycle','missing_reward_item','missing_teleport_map'])assert.ok(result.issues.some(i=>i.code===code),code);
});
test('victory dependency must point to a story battle',()=>{
 const result=auditStudioContent([quest('a',{requirement:'quest-victory',requiredQuestId:'b',requiredStepIndex:0}),quest('b')],maps);
 assert.ok(result.issues.some(i=>i.code==='missing_story_step'));
});

test('only the intentionally unreleased fisherman requirement is exempt from missing item checks',()=>{
 const q=quest('central-forest-fisherman');
 q.data.steps=[...q.data.steps,...q.data.steps,...q.data.steps,{...q.data.steps[0],requirement:'item',target:'stara-pamiatka-rodzinna'}];
 const unrelated=quest('other',{requirement:'item',target:'stara-pamiatka-rodzinna'});
 const result=auditStudioContent([q,unrelated],maps);
 assert.ok(!result.issues.some(i=>i.id===q.id&&i.step===3&&i.code==='missing_item'));
 assert.ok(result.issues.some(i=>i.id==='other'&&i.code==='missing_item'));
 q.data.steps[3].target='another-missing-item';
 assert.ok(auditStudioContent([q],maps).issues.some(i=>i.id===q.id&&i.step===3&&i.code==='missing_item'));
});

test('kill requirements resolve enemy names on the correct map rather than definition IDs',()=>{
 const mob={kind:'enemy',id:'mob-1',data:{mode:'mob',name:'Leśny wojownik',mapId:'laguna'}};
 const q=quest('hunt',{requirement:'kill',target:'Leśny wojownik'});
 const issues=()=>auditStudioContent([q,mob],maps).issues;
 assert.ok(!issues().some(i=>i.code==='missing_kill_enemy'));
 q.data.steps[0].target='mob-1';
 assert.ok(issues().some(i=>i.code==='missing_kill_enemy'));
 q.data.steps[0].target='Leśny wojownik';mob.data.mapId='other';
 assert.ok(issues().some(i=>i.code==='missing_kill_enemy'));
});

test('boss quest requires a boss definition on the same map',()=>{
 const boss={kind:'enemy',id:'boss-1',data:{mode:'boss',name:'Boss',mapId:'laguna'}};
 const q=quest('hunt',{requirement:'boss',target:'boss-1'});
 const missing=()=>auditStudioContent([q,boss],maps).issues.some(i=>i.code==='missing_boss');
 assert.equal(missing(),false);
 boss.data.mode='mob';assert.equal(missing(),true);
 boss.data.mode='boss';boss.data.mapId='other';assert.equal(missing(),true);
});

test('kill variant restrictions report each configured missing enemy variant',()=>{
 const mob={kind:'enemy',id:'laguna:mob:1',data:{mode:'mob',name:'Wojownik',mapId:'laguna',variant:2,level:1}};
 const q=quest('hunt',{requirement:'kill',target:'Wojownik',killVariants:[0,2]});
 const missing=()=>auditStudioContent([q,mob],maps).issues.some(i=>i.code==='missing_kill_variant');
 assert.equal(missing(),true);
 q.data.steps[0].killVariants=[0,1];assert.equal(missing(),true);
 q.data.steps[0].killVariants=[1];assert.equal(missing(),false);
 q.data.steps[0].killVariants=[];assert.equal(missing(),false);
});

test('quest upgrade requires at least one eligible catalog item',()=>{
 const item={kind:'item',id:'sword',data:{name:'Sword',slot:'bron',stackable:false,qualityIds:['common']}};
 const q=quest('smith',{requirement:'upgrade',target:'sword',upgradeFrom:0,upgradeTo:1});
 const missing=()=>auditStudioContent([q,item],maps).issues.some(i=>i.code==='missing_upgrade_candidate');
 assert.equal(missing(),false);
 q.data.steps[0].target='missing';assert.equal(missing(),true);
 q.data.steps[0].upgradePolicy={selection:'any',mode:'relative',slots:['bron'],value:1};assert.equal(missing(),false);
 q.data.steps[0].upgradePolicy.slots=['buty'];assert.equal(missing(),true);
 q.data.steps[0].upgradePolicy.slots=['bron'];item.data.stackable=true;assert.equal(missing(),true);
});

test('malformed quest restrictions are reported rather than crashing publication audit',()=>{
 const mob={kind:'enemy',id:'laguna:mob:0',data:{mode:'mob',name:'Wojownik',mapId:'laguna',variant:1,level:1}};
 const hunt=quest('hunt',{requirement:'kill',target:'Wojownik',killVariants:{length:1}});
 const smith=quest('smith',{requirement:'upgrade',upgradePolicy:{selection:'any',mode:'relative',slots:42,value:1}});
 const report=auditStudioContent([hunt,smith,mob],maps);
 assert.equal(report.ok,false);
 for(const id of ['hunt','smith'])assert.ok(report.issues.some(i=>i.id===id&&i.code==='invalid_definition'));
});

test('quest and teleport coordinates are checked against their respective map dimensions',()=>{
 const world=[{id:'laguna',sizeX:10,sizeY:20},{id:'town',sizeX:20,sizeY:10}];
 const q=quest('travel',{point:{x:321,y:100},teleport:{mapId:'town',mode:'spawn',x:500,y:321}});
 let report=auditStudioContent([q],world);
 assert.ok(report.issues.some(i=>i.code==='quest_point_outside_map'));
 assert.ok(report.issues.some(i=>i.code==='teleport_outside_map'));
 q.data.steps[0].point.x=300;q.data.steps[0].teleport.y=300;
 report=auditStudioContent([q],world);
 assert.equal(report.ok,true);
});

test('quest audit rejects enhancement rewards for stackable items',()=>{
 const item={kind:'item',id:'material',data:{name:'Material',slot:'materiał',stackable:true,qualityIds:['common']}};
 const q=quest('reward',{rewards:[{type:'item',item:'material',amount:1,enhancement:1}]});
 const check=()=>auditStudioContent([q,item],maps).issues.some(i=>i.code==='invalid_reward_enhancement');
 assert.equal(check(),true);
 q.data.steps[0].rewards[0].enhancement=0;assert.equal(check(),false);
 q.data.steps[0].rewards[0].enhancement=1;item.data.stackable=false;assert.equal(check(),false);
});

test('plan rules identity mismatch is reported before publication',()=>{
 const result=auditStudioContent([{kind:'plan_rules',id:'plans',data:{id:'different'}}],maps);
 assert.ok(result.issues.some(i=>i.id==='plans'&&i.code==='identity_mismatch'));
});

test('built-in maps and particle drops do not block publishing',()=>{
 const {issues}=auditStudioContent([
  {id:'kwatera:boss',kind:'enemy',data:{mode:'boss',mapId:'kwatera',drops:[]}},
  {id:'particles',kind:'combat_rules',data:{particles:[{id:'zenkai',name:'Zenkai',visible:true}]}},
  {id:'world_particles',kind:'loot_table',data:{rows:[{itemId:'particle:zenkai'},{itemId:'particle:brak'}]}}
 ],[]);
 assert.deepEqual(issues.filter(i=>i.code==='missing_map'),[]);
 assert.deepEqual(issues.filter(i=>i.code==='missing_drop_item').map(i=>i.target),['particle:brak']);
});
