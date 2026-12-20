import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {validateItemDefinition,defaultItemQuality} from '../src/content/item-definition.mjs';
import {itemCategories,kiQualities,fitsEquipmentSet} from '../src/client/item-categories.mjs';
import {itemDefinitionView} from '../src/inventory/item-view.mjs';
import {quoteQuality} from '../dist/domain/quality-upgrade.js';

test('KI koła mają siedem grafik niezależnych od kowala i kiStage',()=>{
 const images=new Set();
 for(const slug of ['ataku','mocy','ducha','mistrzostwa','boga','zniszczenia','demonow','zaswiatow']){
  const id='energia-ki-'+slug;
  const d=validateItemDefinition({name:id,slot:'energia-ki',stackable:false,image:'assets/items/'+id+'-dormant.webp',qualityIds:kiQualities,defaultQualityId:'dormant'});
  assert.equal(defaultItemQuality(d),'dormant');
  assert.throws(()=>validateItemDefinition({...d,slot:'zbroja'}));
  assert.deepEqual(itemCategories(id,d),['energia-ki']);
  assert.equal(fitsEquipmentSet(id,d,'main'),false);
  for(const [i,quality_id] of kiQualities.entries()){
   assert.equal(quoteQuality(d,i,100),null);
   const v=itemDefinitionView(d,{},{definition_id:id,quality_id,attributes:{kiStage:4}});
   assert.equal(v.image,'assets/items/'+id+'-'+quality_id+'.webp');
   assert.ok(existsSync(new URL('../../'+v.image,import.meta.url)));
   images.add(v.image);
  }
 }
 assert.equal(images.size,56);
});
