// [L34][L35] Liczba zapytań przy przeniesieniu ze schowka i przy liście postaci do spakowania, przy tych samych wynikach.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {Readable} from 'node:stream';
import {randomUUID} from 'node:crypto';
import {seedWorld,countingPool,account,hero} from './helpers/item-cache-world.mjs';
import {StorageService,CapsuleService} from '../src/character/storage.mjs';
import {packBlockers} from '../src/character/character-box.mjs';
import {inventoryHandler} from '../src/inventory/inventory-http.mjs';

const loadMap=async()=>({npc:[{keeperId:'cache-keeper',x:0,y:0}]});
// Porządkowanie stosów (restackBag) poznajemy po jego odczycie całego plecaka.
const restacks=log=>log.filter(q=>/quantity,bag_slot,attributes FROM inventory_items WHERE character_id=\$1/.test(q.sql)).length;

test('[L34][L35] schowki i lista postaci do spakowania',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await seedWorld(pool);
  const dust=async()=>(await pool.query("SELECT quantity::text FROM inventory_items WHERE character_id=$1 AND definition_id='dragon-ball-dust'",[hero])).rows.map(r=>r.quantity);
  const stored=async(column,owner)=>{
   const id=randomUUID();
   await pool.query('INSERT INTO stored_items(id,'+column+",cell,definition_id,quality_id,quantity) VALUES($1,$2,1,'dragon-ball-dust','common',7)",[id,owner]);
   return id;
  };

  await t.test('magazyn → plecak porządkuje plecak raz przed i raz po ruchu',async()=>{
   const itemId=await stored('account_id',account),log=[];
   await new StorageService(countingPool(pool,log),{loadMap}).move(account,hero,'cache-keeper',{from:'warehouse',to:'bag',itemId,cell:null});
   console.log('warehouse→bag: zapytania',log.length,'restackBag',restacks(log));
   assert.deepEqual(await dust(),['507']);
   assert.equal(restacks(log),2);
  });
  await t.test('kapsuła → plecak nadal łączy stosy po ruchu',async()=>{
   const itemId=await stored('character_id',hero),log=[];
   await new CapsuleService(countingPool(pool,log)).move(account,hero,null,{from:'capsule',to:'bag',itemId,cell:null});
   console.log('capsule→bag: zapytania',log.length,'restackBag',restacks(log));
   assert.deepEqual(await dust(),['514']);
   assert.equal(restacks(log),2);
  });

  await t.test('lista do spakowania: stała liczba zapytań, blokady przy właściwej postaci, bez ekwipunku',async()=>{
   const add=async slot=>(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',$3,$3) RETURNING id",[account,'Box'+slot,slot])).rows[0].id;
   const list=async()=>{
    const log=[],handler=inventoryHandler({authenticate:async()=>({id:account})},countingPool(pool,log));
    const req=Object.assign(Readable.from([Buffer.from('{"action":"boxCandidates"}')]),{method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'}});
    const reply=await handler(req,'/api/v1/characters/'+hero+'/inventory');
    assert.equal(reply.status,200,JSON.stringify(reply.body));
    console.log('boxCandidates: postaci',reply.body.receipt.candidates.length,'zapytania',log.length);
    return {body:reply.body,queries:log.length};
   };
   const first=await add(1),one=await list();
   const travelling=await add(2),playing=await add(3),free=await add(4);
   await pool.query("INSERT INTO character_travel(character_id,map_id,x,y,arrives_at) VALUES($1,'m',1,1,now()+interval '1 hour')",[travelling]);
   await pool.query('INSERT INTO card_queue(character_id,deck) VALUES($1,$2)',[playing,'{}']);
   await pool.query("INSERT INTO training_queue(character_id,attribute,hours) VALUES($1,'strength',1)",[playing]);
   const many=await list();
   assert.equal(many.queries,one.queries);
   const expected=[];
   for(const [id,slot] of [[first,1],[travelling,2],[playing,3],[free,4]])expected.push({id,name:'Box'+slot,level:slot,blockers:await packBlockers(pool,id)});
   assert.deepEqual(expected.map(c=>c.blockers),[[],['Zakończ podróż.'],['Zakończ trening.','Przestań szukać przeciwnika w grze w karty.'],[]]);
   assert.deepEqual(many.body,{receipt:{candidates:expected}});
  });
 }finally{await pool.end();}
});
