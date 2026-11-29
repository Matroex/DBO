import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
const q={id:'quest-a',name:'Quest',mapId:'map',steps:[{mapId:'map',dialog:'Test',button:'Dalej',requirement:'none',count:1,rewards:[]}]};
test('quest prerequisites accept valid completion dependencies and reject malformed ones',()=>{
 for(const p of [undefined,null,{kind:'quest-b'},{kind:'quest-b',stage:3}])assert.doesNotThrow(()=>validateStudioDefinition('quest',{...q,legacyPrerequisite:p}));
 for(const p of [true,{}, {kind:'quest-a'},{kind:'quest-b',stage:0},{kind:'quest-b',stage:1.5},{kind:'quest-b',stage:501}])assert.throws(()=>validateStudioDefinition('quest',{...q,legacyPrerequisite:p}),/invalid_content_definition/);
});
