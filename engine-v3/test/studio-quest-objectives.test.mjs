import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPendingQuestObjectives} from '../src/content/studio-quest-objectives.mjs';
const item=(id,slot='materiał')=>({kind:'item',id,data:{slot,stackable:slot==='materiał'}});
const mob=(variant,name)=>({kind:'enemy',id:'armybase:mob:'+(variant-1),data:{mode:'mob',mapId:'armyBase',name,variant}});
const row=(step,index=0,id='old-quest')=>({quest_id:id,step_index:index,step,affected:'2'});
test('old quest objectives are checked against the new live catalog independently of edited dialogs or rewards',()=>{
 const rows=[
 row({requirement:'item',target:'badge',additionalItems:[{itemId:'radar',quantity:1}]}),
 row({requirement:'kill',target:'Najemnik',mapId:'armyBase',killVariants:[0,1,2]},1),
 row({requirement:'boss',target:'armybase:boss',mapId:'armyBase'},2),
 row({requirement:'upgrade',target:'weapon',count:1,upgradeFrom:0,upgradeTo:1},3),
 row({requirement:'quest-victory',requiredQuestId:'other',requiredStepIndex:0},4)
 ];
 const defs=[item('badge'),item('radar'),item('weapon','bron'),mob(1,'Najemnik'),mob(2,'Najemnik (Silny)'),mob(3,'Najemnik (Super)'),{kind:'enemy',id:'armybase:boss',data:{mode:'boss',mapId:'armyBase'}},{kind:'quest',id:'other',data:{steps:[{requirement:'story'}]}}];
 assert.deepEqual(reviewPendingQuestObjectives(rows,defs),{ok:true,issues:[]});
 const changed=defs.filter(d=>!['radar','armybase:mob:2','armybase:boss','weapon'].includes(d.id)).map(d=>d.id==='other'?{...d,data:{steps:[{requirement:'none'}]}}:d);
 const report=reviewPendingQuestObjectives(rows,changed);
 assert.equal(report.ok,false);
 assert.deepEqual(report.issues.map(i=>i.reason),['missing_required_item','missing_required_enemy_variant','missing_required_boss','missing_required_upgrade_item','missing_required_quest_victory']);
 assert.ok(report.issues.every(i=>i.affected==='2'));
});
test('intentional deferred heirloom is not treated as a missing item regression in other quests',()=>{
 const step={requirement:'item',target:'stara-pamiatka-rodzinna'};
 assert.equal(reviewPendingQuestObjectives([row(step,3,'central-forest-fisherman')],[]).ok,true);
 assert.equal(reviewPendingQuestObjectives([row(step,2,'central-forest-fisherman')],[]).ok,false);
 assert.equal(reviewPendingQuestObjectives([row(step,3,'another-quest')],[]).ok,false);
});
