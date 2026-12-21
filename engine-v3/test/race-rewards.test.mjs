import test from 'node:test';
import assert from 'node:assert/strict';
import {projectQuestCatalog} from '../src/content/quest-catalog.mjs';
import {auditStudioContent} from '../src/content/studio-audit.mjs';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {raceLabels} from '../public/race-labels.mjs';
import {rewardPreview} from '../public/world-editor-content.mjs';
import {raceIds} from '../dist/domain/content.js';

const common={type:'gold',amount:5},own=race=>({type:'technique-unlock',item:'t-'+race,amount:1,race});
const paid=race=>({type:'gold',amount:1,race});
const data=rewards=>({id:'q',name:'Q',mapId:'a',steps:[{mapId:'a',dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards}]});
const offered=(rewards,race)=>projectQuestCatalog([{id:'q',data:data(rewards)}],'a',{race})[0].rewards.map(r=>r.item??r.type);
const warnings=rewards=>auditStudioContent([{kind:'quest',id:'q',data:data(rewards)}],[{id:'a'}]);

test('every race sees the common reward and only its own',()=>{
 assert.deepEqual(Object.keys(raceLabels).sort(),[...raceIds].sort());
 const all=[common,...raceIds.map(own)];
 for(const race of raceIds)assert.deepEqual(offered(all,race),['gold','t-'+race]);
 for(const race of raceIds)assert.deepEqual(offered([common],race),['gold'],'quest bez pola race');
});
test('audit warns about races without a reward but does not block',()=>{
 assert.deepEqual(warnings([common]).warnings,[]);
 assert.deepEqual(warnings(raceIds.map(paid)).warnings,[]);
 assert.deepEqual(warnings([common,paid('saiyan')]).warnings,[]);
 for(const race of raceIds){
  const report=warnings(raceIds.filter(r=>r!==race).map(paid));
  assert.equal(report.ok,true);
  assert.deepEqual(report.warnings,[{id:'q',step:0,code:'missing_race_reward',target:raceLabels[race]}]);
 }
});
test('validator rejects an unknown race and preview names the race',()=>{
 validateStudioDefinition('quest',data(raceIds.map(own)),'q');
 for(const race of ['human','',null])assert.throws(()=>validateStudioDefinition('quest',data([{...common,race}]),'q'));
 assert.equal(rewardPreview({...common,race:'saiyan'}),'Nagroda (Saiyan): Złoto ×5');
 assert.equal(rewardPreview(common),'Nagroda: Złoto ×5');
});
