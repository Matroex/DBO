// [L34] Liczba zapytań przy przeniesieniu ze schowka, przy tych samych wynikach.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {seedWorld,countingPool,account,hero} from './helpers/item-cache-world.mjs';
import {StorageService,CapsuleService} from '../src/character/storage.mjs';

const loadMap=async()=>({npc:[{keeperId:'cache-keeper',x:0,y:0}]});
// Porządkowanie stosów (restackBag) poznajemy po jego odczycie całego plecaka.
const restacks=log=>log.filter(q=>/quantity,bag_slot,attributes FROM inventory_items WHERE character_id=\$1/.test(q.sql)).length;

test('[L34] schowki',async t=>{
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

 }finally{await pool.end();}
});
