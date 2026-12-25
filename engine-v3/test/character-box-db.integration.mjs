import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {execFileSync} from 'node:child_process';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {PremiumShopService} from '../src/character/premium-shop.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {marketView} from '../src/character/market-http.mjs';
import {inventoryHandler} from '../src/inventory/inventory-http.mjs';

test('character box: pack, block, market sale, open, limit and parallel requests',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),characters=new CharacterService(pool);
  const {rows:[race]}=await pool.query("SELECT d.definition_id FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='race' AND d.data->'creationEnabled'='true'::jsonb LIMIT 1");
  const account=async()=>(await auth.register('box_'+randomUUID().slice(0,8),'test-password')).id;
  const hero=async(owner,name)=>(await characters.create(owner,{name,raceId:race.definition_id})).id;
  const handler=inventoryHandler({authenticate:async token=>({id:token.slice(0,36)})},pool);
  // Token testowy to id konta dopełnione do 43 znaków.
  const call=async(owner,id,input)=>{
   const req=Readable.from([Buffer.from(JSON.stringify(input??{}))]);
   Object.assign(req,{method:input?'POST':'GET',headers:{authorization:'Bearer '+owner+'aaaaaaa','content-type':'application/json'}});
   return handler(req,'/api/v1/characters/'+id+'/inventory');
  };
  const ok=async(...args)=>{const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r.body));return r.body;};
  const fails=async(code,...args)=>assert.equal((await call(...args)).body.error,code);
  const one=async(sql,values)=>(await pool.query(sql,values)).rows[0];

  const seller=await account(),buyer=await account();
  const user=await hero(seller,'Uzytkownik'),packed=await hero(seller,'Pakowany'),second=await hero(seller,'Drugi'),shopper=await hero(buyer,'Kupiec');
  await pool.query("UPDATE wallets SET balance=5000 WHERE character_id=ANY($1::uuid[]) AND currency_id IN ('zeni','gold')",[[user,shopper]]);
  await pool.query("UPDATE wallets SET balance=77 WHERE character_id=$1",[packed]);
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'starter-red-staff','common',1,0)",[packed]);
  await pool.query("INSERT INTO character_storage(character_id,warehouse,capsule_level) VALUES($1,true,1)",[packed]);
  await pool.query("INSERT INTO character_shop_effects(character_id,item_id,starts_at,ends_at) VALUES($1,'kula-doswiadczenia',now(),now()+interval '7 days')",[packed]);
  const shop=new PremiumShopService(pool);
  for(let i=0;i<2;i++)await shop.buy(seller,user,'own',{operationId:randomUUID(),key:'skrzynia-postaci',option:1,expectedPrice:999});
  const boxes=async id=>(await ok(id===shopper?buyer:seller,id)).items.filter(i=>i.definition_id==='skrzynia-postaci');
  let [box]=await boxes(user);
  assert.equal(box.quantity,'2');assert.equal(box.attributes.dragonBound,undefined);assert.equal(box.definition.usable,true);
  const icon=state=>'assets/items/skrzynia-postaci-'+state+'.png';
  assert.equal(box.definition.image,icon('pusta'));
  await fails('item_bound',seller,user,{action:'destroy',itemId:box.id});

  // Lista bez używającej postaci; blokady.
  const list=(await ok(seller,user,{action:'boxCandidates'})).receipt.candidates;
  assert.deepEqual(list.map(c=>c.name),['Pakowany','Drugi']);
  const pack=(targetId,name,itemId=box.id,operationId=randomUUID())=>({action:'boxPack',itemId,targetId,name,operationId});
  await fails('box_character',seller,user,pack(user,'Uzytkownik'));
  await fails('box_character',seller,user,pack(shopper,'Kupiec'));
  await fails('box_name_mismatch',seller,user,pack(packed,'pakowany '));
  const blocked=async(sql,clean,text)=>{
   await pool.query(sql,[packed]);
   const [row]=(await ok(seller,user,{action:'boxCandidates'})).receipt.candidates;
   assert.match(row.blockers.join(' '),text);
   await fails('box_blocked',seller,user,pack(packed,'Pakowany'));
   await pool.query(clean,[packed]);
  };
  const guild=await one('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Box '+randomUUID().slice(0,8),randomUUID().slice(0,4),packed]);
  await blocked("INSERT INTO guild_members(guild_id,character_id) VALUES('"+guild.id+"',$1)",'DELETE FROM guild_members WHERE character_id=$1',/gildię/);
  await blocked("INSERT INTO market_offers(seller_id,definition_id,quality_id,upgrade_level,quantity,attributes,price) VALUES($1,'starter-red-staff','common',0,1,'{}',5)",'DELETE FROM market_offers WHERE seller_id=$1',/targu/);
  await blocked("INSERT INTO training_jobs(character_id,kind,starts_at,ends_at,status) VALUES($1,'attribute',now(),now()+interval '1 hour','active')",'DELETE FROM training_jobs WHERE character_id=$1',/trening/);
  await blocked("INSERT INTO training_queue(character_id,attribute,hours) VALUES($1,'strength',1)",'DELETE FROM training_queue WHERE character_id=$1',/trening/);
  await blocked("INSERT INTO character_travel(character_id,map_id,x,y,arrives_at) VALUES($1,'m',1,1,now()+interval '1 hour')",'DELETE FROM character_travel WHERE character_id=$1',/podróż/);
  await blocked('UPDATE dragon_balls SET holder_id=$1,map_id=NULL,x=NULL,y=NULL WHERE star=1','UPDATE dragon_balls SET holder_id=NULL WHERE holder_id=$1',/Kule/);

  await blocked("INSERT INTO character_mail(recipient_id,sender_label,subject,body,attachment) VALUES($1,'GM','Prezent','x','{}')","DELETE FROM character_mail WHERE recipient_id=$1",/załączniki/);

  // Poczta i znajomi nie jadą w skrzyni, także po drugiej stronie.
  const mail=(to,from,extra={})=>pool.query('INSERT INTO character_mail(recipient_id,sender_id,sender_label,subject,body,attachment,claimed_at,action) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[to,from,'x','Temat','x',extra.attachment??null,extra.claimed??null,extra.action??null]);
  await mail(packed,shopper);
  await mail(packed,null,{attachment:{},claimed:new Date()});
  await mail(shopper,packed);
  await mail(second,null,{action:{type:'friend_invite',fromId:packed}});
  await mail(second,shopper);
  await pool.query('INSERT INTO character_friends(requester_id,addressee_id,accepted_at) VALUES($1,$2,now()),($3,$1,null),($1,$4,null),($3,$4,now())',[packed,shopper,second,user]);

  // Dwa równoległe pakowania tej samej postaci dwiema skrzyniami z jednego stosu: powstaje jedna.
  const snapshot=async()=>({stats:(await pool.query('SELECT stat_id,value::text FROM character_stats WHERE character_id=$1 ORDER BY 1',[packed])).rows,
   wallets:(await pool.query('SELECT currency_id,balance::text FROM wallets WHERE character_id=$1 ORDER BY 1',[packed])).rows,
   items:(await pool.query('SELECT id,definition_id,quantity::text,bag_slot FROM inventory_items WHERE character_id=$1 ORDER BY id',[packed])).rows});
  const before=await snapshot();
  const race2=await Promise.all([call(seller,user,pack(packed,'Pakowany')),call(seller,user,pack(packed,'Pakowany'))]);
  assert.deepEqual(race2.map(r=>r.status).sort(),[200,409]);
  assert.deepEqual((await characters.list(seller)).map(c=>c.name),['Uzytkownik','Drugi']);
  assert.deepEqual(await snapshot(),before);
  assert.equal((await one('SELECT count(*)::int AS n FROM character_mail WHERE recipient_id=$1 OR sender_id=$1',[packed])).n,0);
  assert.deepEqual((await pool.query('SELECT recipient_id,sender_id FROM character_mail WHERE recipient_id=ANY($1::uuid[]) ORDER BY sender_id NULLS LAST',[[shopper,second]])).rows,
   [{recipient_id:second,sender_id:shopper},{recipient_id:shopper,sender_id:null}]);
  assert.deepEqual((await pool.query('SELECT requester_id,addressee_id FROM character_friends WHERE requester_id=ANY($1::uuid[]) OR addressee_id=ANY($1::uuid[])',[[packed,second,shopper,user]])).rows,[{requester_id:second,addressee_id:user}]);
  const all=await boxes(user);
  assert.equal(all.length,2);
  box=all.find(i=>i.box);const empty=all.find(i=>!i.box);
  assert.equal(box.box.name,'Pakowany');assert.equal(box.box.wallets.gold,'77');assert.equal(box.box.bagCells,2);
  assert.equal(box.definition.image,icon('zapakowana'));assert.equal(empty.definition.image,icon('pusta'));
  await fails('box_full',seller,user,pack(second,'Drugi',box.id));
  await fails('box_empty',seller,user,{action:'boxOpen',itemId:empty.id,operationId:randomUUID()});

  // Postać trzymająca zapakowaną skrzynię nie daje się usunąć.
  await assert.rejects(characters.remove(seller,user,'Uzytkownik'),/holds_character_box/);

  // Targ: skrzynia przechodzi do kupca razem z opisem.
  const listed=await changeMarket(pool,seller,user,{action:'list',itemId:box.id,quantity:1,price:100,operationId:randomUUID()});
  await assert.rejects(characters.remove(seller,user,'Uzytkownik'),/holds_character_box/);
  const shownOffer=(await marketView(pool,buyer,shopper)).offers.find(o=>o.id===listed.offerId);
  assert.equal(shownOffer.box.name,'Pakowany');assert.equal(shownOffer.definition.image,icon('zapakowana'));
  await changeMarket(pool,buyer,shopper,{action:'buy',offerId:listed.offerId,operationId:randomUUID()});
  const [bought]=await boxes(shopper);

  // Limit postaci: nic się nie dzieje.
  await pool.query('UPDATE accounts SET character_limit=5 WHERE id=$1',[buyer]);
  const fillers=[];for(let i=0;i<4;i++)fillers.push(await hero(buyer,'Pelny '+i));
  const open=()=>({action:'boxOpen',itemId:bought.id,operationId:randomUUID()});
  await fails('box_slot_limit',buyer,shopper,open());
  assert.equal((await boxes(shopper)).length,1);
  await characters.remove(buyer,fillers[0],'Pelny 0');
  await characters.remove(buyer,fillers[1],'Pelny 1');
  const namesake=await hero(buyer,'pakowany');
  await fails('box_name_taken',buyer,shopper,open());
  await characters.remove(buyer,namesake,'pakowany');

  // Dwa równoległe otwarcia i kopia przedmiotu nie dublują postaci.
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,'skrzynia-postaci','common',1,50,$2)",[second,bought.attributes]);
  const opened=await Promise.all([call(buyer,shopper,open()),call(buyer,shopper,open())]);
  assert.deepEqual(opened.map(r=>r.status).sort(),[200,409]);
  const mine=(await characters.list(buyer)).find(c=>c.name==='Pakowany');
  assert.equal(mine.id,packed);
  assert.deepEqual(await snapshot(),before);
  const storage=await one('SELECT warehouse,capsule_level FROM character_storage WHERE character_id=$1',[packed]);
  assert.deepEqual([storage.warehouse,storage.capsule_level],[false,1]);
  const [copy]=await boxes(second);
  await fails('box_empty',seller,second,{action:'boxOpen',itemId:copy.id,operationId:randomUUID()});
  assert.equal((await call(seller,packed)).status,404);

  // Usunięcie konta sprzedawcy nie rusza sprzedanej skrzyni; usunięcie konta trzymającego ją kasuje też postać w środku.
  const a=await account(),b=await account();
  const packer=await hero(a,'Pakujacy'),sold=await hero(a,'Sprzedany'),holder=await hero(b,'Trzymajacy');
  await pool.query("UPDATE wallets SET balance=5000 WHERE character_id=ANY($1::uuid[]) AND currency_id IN ('zeni','gold')",[[packer,holder]]);
  await shop.buy(a,packer,'own',{operationId:randomUUID(),key:'skrzynia-postaci',option:1,expectedPrice:999});
  const [own]=(await ok(a,packer)).items.filter(i=>i.definition_id==='skrzynia-postaci');
  await ok(a,packer,{action:'boxPack',itemId:own.id,targetId:sold,name:'Sprzedany',operationId:randomUUID()});
  const offer=await changeMarket(pool,a,packer,{action:'list',itemId:own.id,quantity:1,price:1,operationId:randomUUID()});
  await changeMarket(pool,b,holder,{action:'buy',offerId:offer.offerId,operationId:randomUUID()});
  const erase=async id=>{const {login}=await one('SELECT login FROM accounts WHERE id=$1',[id]);execFileSync('node',['tools/delete-account.mjs',login],{input:login+'\n',stdio:['pipe','ignore','inherit']});};
  await erase(a);
  assert.equal((await one('SELECT name FROM characters WHERE id=$1 AND packed_box IS NOT NULL',[sold]))?.name,'Sprzedany');
  await erase(b);
  assert.deepEqual(await one('SELECT name,packed_box FROM characters WHERE id=$1',[sold]),{name:'Usunięta postać',packed_box:null});
 }finally{await pool.end();}
});
