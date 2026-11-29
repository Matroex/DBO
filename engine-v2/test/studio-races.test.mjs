import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {ContentStudioRepository} from '../src/content/studio-repository.mjs';
test('race availability is a boolean and only existing supported race identities are editable',()=>{
 const race={name:'Majin',creationEnabled:false};
 assert.deepEqual(validateStudioDefinition('race',race,'majin'),race);
 assert.throws(()=>validateStudioDefinition('race',{...race,creationEnabled:'true'},'majin'),/invalid_content_definition/);
 assert.throws(()=>validateStudioDefinition('race',race,'unknown'),/invalid_content_definition/);
});
test('race editing cannot alter other metadata',async()=>{
 const repo=new ContentStudioRepository({connect:async()=>{throw Error('unexpected connection');}});
 await assert.rejects(repo.edit({revisionId:'draft',kind:'race',id:'majin',expectedData:{name:'Majin',creationEnabled:false},data:{name:'Other',creationEnabled:true}}),/invalid_content_identity/);
});

import {auditStudioContent} from '../src/content/studio-audit.mjs';
test('publication rejects a race catalog with no playable race',()=>{
 const races=[{kind:'race',id:'saiyan',data:{name:'Saiyan',creationEnabled:false}},{kind:'race',id:'ziemianin',data:{name:'Ziemianin',creationEnabled:false}}];
 assert.ok(auditStudioContent(races,[]).issues.some(i=>i.code==='no_enabled_creation_race'));
 races[0].data.creationEnabled=true;
 assert.equal(auditStudioContent(races,[]).ok,true);
});
test('publication detects an item that references a missing race',()=>{
 const issues=auditStudioContent([{kind:'item',id:'example',data:{requiredRace:'missing'}}],[]).issues;
 assert.ok(issues.some(i=>i.code==='missing_item_race'&&i.target==='missing'));
});
