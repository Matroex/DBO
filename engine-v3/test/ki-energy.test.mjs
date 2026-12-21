import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {itemDefinitionView} from '../src/inventory/item-view.mjs';
import {quoteUpgrade} from '../dist/domain/upgrade.js';
import {quoteQuality} from '../dist/domain/quality-upgrade.js';
import {canSetInventoryUpgrade} from '../src/inventory/repository.mjs';

test('Kula KI: wygląd zależy od jakości, nazwa od poziomu, bez ulepszania u kowala',()=>{
 for(const color of ['niebieska','czerwona','zielona','biala','ciemnofioletowa']){
  const id='energia-ki-'+color;
  const d={slot:'energia',stackable:false,image:'assets/items/'+id+'-01.webp',qualityIds:['common','uncommon','rare','epic','legendary','mythic']};
  assert.equal(quoteUpgrade(id,0,{catalog:new Map([[id,d]])}),null);
  assert.equal(canSetInventoryUpgrade(d),false);
  assert.equal(quoteQuality(d,0,0),null);
  // Mityczna ma na razie grafikę legendarnej (ramkę daje interfejs).
  for(const [quality_id,stage] of [['common',1],['uncommon',2],['rare',3],['epic',4],['legendary',5],['mythic',5]]){
   const view=itemDefinitionView(d,{}, {definition_id:id,quality_id,attributes:{}});
   assert.equal(view.image,'assets/items/'+id+'-0'+stage+'.webp');
   assert.equal(view.name,'Kula Energii KI - Słaba');
   assert.ok(readFileSync(new URL('../../'+view.image,import.meta.url)).includes('ANIM'));
  }
 }
 const quest={slot:'quest',image:'assets/items/quest-ki-energy.png'};
 assert.equal(itemDefinitionView(quest,{}, {definition_id:'quest-ki-energy',attributes:{kiStage:4}}).image,quest.image);
});
