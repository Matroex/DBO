import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {inventoryHandler} from '../src/inventory/inventory-http.mjs';
import {insertKi,kiView} from '../src/inventory/ki-energy.mjs';
import {createPlayerApi} from '../src/client/player-api.mjs';

test('magazyn energii: zwarta odpowiedź, a klient dostaje pełne wiersze przy odczycie i po akcji',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),characters=new CharacterService(pool);
  const {rows:[race]}=await pool.query("SELECT d.definition_id FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='race' AND d.data->'creationEnabled'='true'::jsonb LIMIT 1");
  const {id:account}=await auth.register('ki_'+randomUUID().slice(0,8),'test-password');
  const {id}=await characters.create(account,{name:'Magazynier',raceId:race.definition_id});
  const client=await pool.connect();
  const seeded=[];
  try{
   await client.query('BEGIN');
   for(let i=0;i<200;i++)seeded.push(await insertKi(client,id,{definitionId:'energia-ki-boga',quality:['dormant','rare','epic','mythic'][i%4],level:i%8,bound:i===0}));
   await client.query('COMMIT');
  }finally{client.release();}
  // Prawdziwy handler i prawdziwy player-api, połączone bez gniazda sieciowego.
  const handler=inventoryHandler({authenticate:async()=>({id:account})},pool);
  let sent='';
  const api=createPlayerApi({storage:{getItem:()=>JSON.stringify({token:'a'.repeat(43),activeAt:Date.now()}),setItem(){},removeItem(){}},
   fetchImpl:async(url,{method,headers,body})=>{
    const req=Object.assign(Readable.from([Buffer.from(body??'')]),{method,headers:{authorization:headers.Authorization,'content-type':headers['Content-Type']}});
    const reply=await handler(req,url);
    sent=JSON.stringify(reply.body);
    return {ok:reply.status===200,status:reply.status,json:async()=>JSON.parse(sent)};
   }});
  const {rows}=await pool.query("SELECT id,quality_id,upgrade_level,attributes FROM inventory_items WHERE character_id=$1 AND definition_id='energia-ki-boga'",[id]);
  const check=(inventory,expected)=>{
   const energies=new Map(inventory.items.filter(i=>i.definition?.slot==='energia-ki').map(i=>[i.id,i]));
   assert.equal(energies.size,expected.length);
   for(const row of expected){
    const got=energies.get(row.id);
    assert.equal(got.quality_id,row.quality_id);
    assert.equal(got.upgrade_level,row.upgrade_level);
    assert.deepEqual(got.attributes,row.attributes);
    assert.deepEqual(got.definition.ki,kiView('energia-ki-boga',row.quality_id,row.upgrade_level,row.attributes));
    assert.equal(got.definition.image,'assets/items/energia-ki-boga-'+row.quality_id+'.webp');
    assert.equal(got.definition.description.includes('Przypisano do postaci.'),!!row.attributes.dragonBound);
    assert.equal(got.bag_slot,null);assert.equal(got.sellable,false);
   }
  };
  check(await api.inventory(id),rows);
  assert.ok(Buffer.byteLength(sent)<45000,'200 energii to '+Buffer.byteLength(sent)+' B');
  const after=await api.kiAction(id,{action:'kiBurn',itemId:seeded[1].id});
  assert.equal(after.receipt.kiAction,'burn');
  check(after,rows.filter(row=>row.id!==seeded[1].id));
  assert.ok(JSON.parse(sent).kiStore,'odpowiedź po akcji też jest zwarta');
 }finally{await pool.end();}
});
