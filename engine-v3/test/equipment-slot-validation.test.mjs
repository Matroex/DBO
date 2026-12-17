import test from 'node:test';
import assert from 'node:assert/strict';
import {equipItem} from '../src/inventory/equipment.mjs';
test('non-equipment slots cannot be used to equip inventory items',async()=>{
 let queries=0;
 const c={query:async()=>{queries++;throw Error('unexpected query');}};
 for(const slot of ['quest','uzytkowy','unknown'])await assert.rejects(equipItem(c,{characterId:'test',itemId:'item',revisionId:'rev',set:'main',slot}),/Wrong equipment slot/);
 assert.equal(queries,0);
});
test('server keeps weapons and armor in their own set',async()=>{
 for(const [slot,category,set,allowed] of [
  ['bron',undefined,'main',true],['bron',undefined,'pvp',false],['bron','pvp','main',false],['bron','pvp','pvp',true],
  ['zbroja',undefined,'main',true],['zbroja',undefined,'pvp',false],
  ['zbroja','pvp','main',false],['zbroja','pvp','pvp',true]
 ]){
  const writes=[];
  const c={query:async(sql,params)=>{
   if(sql.includes('FROM characters'))return {rowCount:1,rows:[{level:1,race_id:'earthling'}]};
   if(sql.includes('JOIN content_definitions'))return {rowCount:1,rows:[{quantity:'1',definition_id:'test',data:{slot,category,stackable:false}}]};
   if(sql.startsWith('SELECT id'))return {rowCount:0};
   if(sql.startsWith('UPDATE inventory_items'))writes.push(params);
   else throw Error('unexpected query '+sql);
  }};
  const equip=equipItem(c,{characterId:'test',itemId:'item',revisionId:'rev',set,slot});
  if(allowed){await equip;assert.deepEqual(writes,[['item',set+':'+slot]]);}
  else{await assert.rejects(equip,/Wrong item category/);assert.deepEqual(writes,[]);}
 }
});
