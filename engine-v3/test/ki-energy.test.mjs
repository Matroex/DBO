import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {itemDefinitionView} from '../src/inventory/item-view.mjs';
import {quoteUpgrade} from '../dist/domain/upgrade.js';
import {canSetInventoryUpgrade} from '../src/inventory/repository.mjs';

test('KI stages are per instance, independent of smith upgrades and backed by animated WebP',()=>{
 for(const color of ['niebieska','czerwona','zielona','biala','ciemnofioletowa']){
  const id='energia-ki-'+color;
  const d={slot:'energia',stackable:false,image:'assets/items/'+id+'-01.webp'};
  assert.equal(quoteUpgrade(id,0,{catalog:new Map([[id,d]])}),null);
  assert.equal(canSetInventoryUpgrade(d),false);
  for(const kiStage of [1,2,3,4,5]){
   const view=itemDefinitionView(d,{}, {definition_id:id,attributes:{kiStage}});
   assert.equal(view.image,'assets/items/'+id+'-0'+kiStage+'.webp');
   assert.ok(readFileSync(new URL('../../'+view.image,import.meta.url)).includes('ANIM'));
  }
  for(const kiStage of [undefined,0,6,2.5,'3']){
   assert.equal(itemDefinitionView(d,{}, {definition_id:id,attributes:{kiStage}}).kiStage,1);
  }
 }
 const quest={slot:'quest',image:'assets/items/quest-ki-energy.png'};
 assert.equal(itemDefinitionView(quest,{}, {definition_id:'quest-ki-energy',attributes:{kiStage:4}}).image,quest.image);
});
