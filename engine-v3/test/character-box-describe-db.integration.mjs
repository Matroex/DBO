import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {marketView} from '../src/character/market-http.mjs';
import {describeBoxes} from '../src/character/character-box.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';

const cards=Array.from({length:15},(_,i)=>({id:'p'+i,name:'p'+i,kind:'warrior',color:'yellow',cost:1,power:1000,rarity:i<12?'common':'rare',text:''}));

test('character boxes are described in bulk: constant query count, no data shared between boxes, none for sales history',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[live]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[next]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[live.id]);
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[live.id,next.id]);
  await pool.query("UPDATE content_definitions SET data=data||$2::jsonb WHERE revision_id=$1 AND definition_id='card_rules'",[next.id,JSON.stringify({enabled:true,cards})]);
  await publishRevision(pool,live.id,next.id);

  const auth=new AuthService(pool),characters=new CharacterService(pool);
  const account=async()=>(await auth.register('bxd_'+randomUUID().slice(0,8),'test-password')).id;
  const hero=async(owner,name)=>(await characters.create(owner,{name,raceId:'saiyan'})).id;
  const seller=await account(),buyer=await account();
  const shopper=await hero(buyer,'Opis Kupiec'),trader=await hero(seller,'Opis Handlarz');

  // Trzy zamknięte postacie o różnych danych; trzecia nie ma prawie nic.
  const packed=[];
  for(const [n,name] of ['Opis Pierwszy','Opis Drugi','Opis Pusty'].entries()){
   const id=await hero(seller,name),token=randomUUID();
   await pool.query('DELETE FROM inventory_items WHERE character_id=$1',[id]);
   await pool.query("UPDATE wallets SET balance=$2 WHERE character_id=$1 AND currency_id='gold'",[id,100+n]);
   if(n<2){
    await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot) VALUES($1,'starter-red-staff','common',1,'main:weapon')",[id]);
    await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) SELECT $1,'starter-red-staff','common',1,s FROM generate_series(0,$2::int) s",[id,n]);
    await pool.query("INSERT INTO character_titles(character_id,title_id) SELECT $1,'opis-'||s FROM generate_series(0,$2::int) s",[id,n]);
    await pool.query("INSERT INTO character_cards(character_id,card_id,normal) SELECT $1,'p'||s,1 FROM generate_series(0,$2::int) s",[id,n+1]);
   }
   await pool.query('UPDATE characters SET account_id=NULL,deleted_account_id=$2,deleted_at=now(),packed_box=$3 WHERE id=$1',[id,seller,token]);
   packed.push({id,name,token});
  }
  const row=token=>({definition_id:'skrzynia-postaci',attributes:{characterBox:token},definition:{image:'x'}});
  const c=await pool.connect();
  try{
   let queries=0;
   const counting={query:(...args)=>{queries++;return c.query(...args);}};
   const run=async tokens=>{queries=0;const rows=await describeBoxes(counting,tokens.map(row));return {rows,queries};};
   await run(packed.map(p=>p.token));// rozgrzanie pamięci treści
   const alone=[];for(const p of packed)alone.push(await run([p.token]));
   const together=await run([...packed.map(p=>p.token),packed[0].token,randomUUID()]);
   assert.equal(together.queries,alone[0].queries,'query count must not grow with the number of boxes');
   assert.deepEqual(together.rows.slice(0,3).map(r=>r.box),alone.map(a=>a.rows[0].box));
   assert.deepEqual(together.rows[3].box,alone[0].rows[0].box);
   assert.equal(together.rows[4].box,undefined);
   assert.deepEqual(together.rows.slice(0,3).map(r=>[r.box.name,r.box.wallets.gold,r.box.worn.length,r.box.titles,r.box.cards.owned]),
    [['Opis Pierwszy','100',1,1,2],['Opis Drugi','101',1,2,3],['Opis Pusty','102',0,0,0]]);
   const [first,second,empty]=together.rows.slice(0,3).map(r=>r.box.bagCells);
   assert.ok(first>0&&second>first&&empty===0,'bag cells: '+[first,second,empty]);
  }finally{c.release();}

  // Skrzynia w historii sprzedaży nie jest opisywana, a w otwartej ofercie tak.
  await pool.query("UPDATE wallets SET balance=5000 WHERE character_id=ANY($1::uuid[]) AND currency_id='gold'",[[trader,shopper]]);
  const list=async(token,cell)=>{
   const {rows:[item]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,'skrzynia-postaci','common',1,$2,$3) RETURNING id",[trader,cell,{characterBox:token}]);
   return (await changeMarket(pool,seller,trader,{action:'list',itemId:item.id,quantity:1,price:10,operationId:randomUUID()})).offerId;
  };
  const sold=await list(packed[0].token,40),open=await list(packed[1].token,41);
  await changeMarket(pool,buyer,shopper,{action:'buy',offerId:sold,operationId:randomUUID()});
  const view=await marketView(pool,seller,trader);
  assert.equal(view.offers.find(o=>o.id===open).box.name,'Opis Drugi');
  assert.equal(view.ownOffers.find(o=>o.id===open).box.name,'Opis Drugi');
  assert.equal(view.history.find(o=>o.id===sold).box,undefined);
 }finally{await pool.end();}
});
