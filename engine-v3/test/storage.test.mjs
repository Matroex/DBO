import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {placeStack,parseStorage} from '../src/character/storage.mjs';
import {emptyStorageRules,validateStorageRules,capsuleSlots} from '../src/content/storage-rules.mjs';

const row=(definition_id,cell,slot='materiał')=>({definition_id,quality_id:'common',upgrade_level:0,attributes:{},cell,definition:{slot}});

test('placeStack: łączy identyczne stosy i nie nadpisuje zajętych pól',()=>{
 const box=[row('pyl',0),row('miecz',1,'bron')]; // miecz zajmuje pola 1 i 7
 assert.equal(placeStack(box,row('pyl',99),null,30),0);
 assert.equal(placeStack(box,row('kamien',99),null,30),2);
 assert.equal(placeStack(box,row('pyl',99),0,30),0);
 assert.throws(()=>placeStack(box,row('kamien',99),0,30),/cell_occupied/);
 assert.throws(()=>placeStack(box,row('kamien',99),7,30),/cell_occupied/);
 assert.throws(()=>placeStack(box,row('kamien',99),30,30),/cell_occupied/);
 // wysoki przedmiot potrzebuje dwóch pól w pionie
 assert.throws(()=>placeStack([],row('miecz',99,'bron'),24,30),/cell_occupied/);
 assert.throws(()=>placeStack(Array.from({length:30},(_,i)=>row('x'+i,i)),row('kamien',99),null,30),/storage_full/);
});

test('domyślne ustawienia Bulmy: kapsuła od 30 do 60 slotów, zgodne z migracją',async()=>{
 const rules=validateStorageRules(emptyStorageRules());
 assert.deepEqual([0,1,5].map(level=>capsuleSlots(rules,level)),[30,36,60]);
 assert.equal(rules.upgradePrices.length,5);
 const sql=await readFile(new URL('../migrations/122_bulma_storage.sql',import.meta.url),'utf8');
 assert.deepEqual(JSON.parse(/'combat_rules','keepers','(\{.*\})'/.exec(sql)[1]),emptyStorageRules());
 assert.throws(()=>validateStorageRules({...rules,baseSlots:60}),/invalid_storage_rules/);
});

test('parseStorage: odrzuca zły kierunek i zbędne pola',()=>{
 const parse=parseStorage('capsule'),itemId='11111111-1111-1111-1111-111111111111';
 assert.ok(parse('move',{from:'bag',to:'capsule',itemId,cell:null}));
 assert.equal(parse('move',{from:'bag',to:'bag',itemId,cell:null}),null);
 assert.equal(parse('move',{from:'warehouse',to:'bag',itemId,cell:null}),null);
 assert.equal(parse('move',{from:'bag',to:'capsule',itemId,cell:-1}),null);
 assert.equal(parse('unlock',{price:5,extra:1}),null);
});
