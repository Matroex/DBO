import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
const q={id:'quest-a',name:'Quest',mapId:'map',steps:[{mapId:'map',dialog:'Test',button:'Dalej',requirement:'none',count:1,rewards:[]}]};
test('quest prerequisites accept valid completion dependencies and reject malformed ones',()=>{
 for(const p of [undefined,null,{kind:'quest-b'},{kind:'quest-b',stage:3}])assert.doesNotThrow(()=>validateStudioDefinition('quest',{...q,legacyPrerequisite:p}));
 for(const p of [true,{}, {kind:'quest-a'},{kind:'quest-b',stage:0},{kind:'quest-b',stage:1.5},{kind:'quest-b',stage:501}])assert.throws(()=>validateStudioDefinition('quest',{...q,legacyPrerequisite:p}),/invalid_content_definition/);
});

test('pickup draft cannot change the identity of the selected definition',()=>{
 const pickup={id:'pickup-a',mapId:'map',itemId:'item',x:10,y:20,amount:1,when:'always'};
 assert.doesNotThrow(()=>validateStudioDefinition('pickup',pickup,'pickup-a'));
 assert.throws(()=>validateStudioDefinition('pickup',pickup,'pickup-b'),/invalid_pickup_definition/);
});

test('quest draft cannot change the selected definition identity',()=>{
 assert.doesNotThrow(()=>validateStudioDefinition('quest',q,'quest-a'));
 assert.throws(()=>validateStudioDefinition('quest',q,'quest-b'),/invalid_content_definition/);
});
