import test from 'node:test';
import assert from 'node:assert/strict';
import {ContentStudioRepository} from '../src/content/studio-repository.mjs';
test('editing requires an original definition snapshot before opening a transaction',async()=>{
 let connections=0;
 const repo=new ContentStudioRepository({connect:async()=>{connections++;throw Error('unexpected connection');}});
 const data={name:'Test',slot:'bron',stackable:false,qualityIds:['common']};
 for(const expectedData of [undefined,null,[],42,'old'])await assert.rejects(repo.edit({revisionId:'draft',kind:'item',id:'sword',data,expectedData}),/content_definition_conflict/);
 assert.equal(connections,0);
});

test('incomplete original item snapshots yield a controlled structure conflict',async()=>{
 const repo=new ContentStudioRepository({connect:async()=>{throw Error('unexpected connection');}});
 const data={name:'Test',slot:'bron',stackable:false,qualityIds:['common']};
 for(const qualityIds of [undefined,null,{},'common'])await assert.rejects(repo.edit({revisionId:'draft',kind:'item',id:'sword',data,expectedData:{...data,qualityIds}}),/item_structure_conflict/);
});
