import test from 'node:test';
import assert from 'node:assert/strict';
import {itemDefinitionView} from '../src/inventory/item-view.mjs';
import {createPlayerApi} from '../src/client/player-api.mjs';
import {packKiStore} from '../src/client/inventory-view.mjs';

const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const definition={name:'KI Boga',slot:'energia-ki',stackable:false,defaultQualityId:'dormant',image:'assets/items/energia-ki-boga.webp'};
// Wiersz taki, jak składa go odpowiedź ekwipunku.
function energy(n,quality,level,attributes,description=''){
 const row={id:uuid(n),definition_id:'energia-ki-boga',quality_id:quality,upgrade_level:level,quantity:'1',bag_slot:null,equipment_slot:null,attributes};
 const view=itemDefinitionView(definition,{usable:false,multi:false},row);
 return {...row,definition:{...view,description,categories:['energia-ki']},sellable:false};
}
const bag={id:uuid(900),definition_id:'ki-remnants',quality_id:'common',upgrade_level:0,quantity:'7',bag_slot:0,equipment_slot:null,attributes:{},definition:{name:'Pozostałości KI',slot:'materiał'}};
const worn={id:uuid(901),definition_id:'starter-red-staff',quality_id:'common',upgrade_level:0,quantity:'1',bag_slot:null,equipment_slot:'main:bron',attributes:{},definition:{name:'Kij',slot:'bron'}};

// Odpowiedź przechodzi przez JSON i player-api, jak w przeglądarce.
async function received(items){
 const body=JSON.stringify({capacity:6000,...packKiStore(items)});
 const api=createPlayerApi({storage:{getItem:()=>JSON.stringify({token:'a'.repeat(43),activeAt:Date.now()}),setItem(){},removeItem(){}},
  fetchImpl:async()=>({ok:true,status:200,json:async()=>JSON.parse(body)})});
 return {body,inventory:await api.inventory(uuid(1))};
}

test('klient dostaje z upakowanego magazynu energii te same wiersze i tę samą kolejność',async()=>{
 const items=[bag,worn,
  energy(1,'dormant',0,{bonuses:['raceReduction']}),
  energy(2,'mythic',7,{bonuses:['raceReduction','raceReduction'],timeMs:3600000}),
  energy(3,'mythic',2,{bonuses:['raceReduction'],timeMs:0,dragonBound:true},'Przypisano do postaci.'),
  energy(4,'dormant',0,{bonuses:['raceReduction']})];
 const {inventory}=await received(items);
 assert.deepEqual(inventory,{capacity:6000,items});
});

test('1000 energii nie powtarza w odpowiedzi definicji ani linii bonusów',async()=>{
 const items=Array.from({length:1000},(_,i)=>energy(i,'rare',i%8,{bonuses:['raceReduction']}));
 const {body,inventory}=await received(items);
 assert.equal(inventory.items.length,1000);
 assert.ok(Buffer.byteLength(body)<120000,'odpowiedź ma '+Buffer.byteLength(body)+' B');
});
