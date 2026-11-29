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
