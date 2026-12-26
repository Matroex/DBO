// Obietnica: równoległe operacje graczy nie tworzą i nie niszczą przedmiotów ani złota.
// Uruchomienie (w engine-v3/): npm run test:db -- ../.claude/skills/verify-dbo-races/races.mjs
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {explore,describe} from './explore.mjs';
import {changeMarket} from '../../../engine-v3/src/character/market.mjs';
import {StorageService,CapsuleService} from '../../../engine-v3/src/character/storage.mjs';
import {CharacterService} from '../../../engine-v3/src/character/service.mjs';
import {claimMailAttachment,deliverMail} from '../../../engine-v3/src/character/mail.mjs';
import {inventoryHandler} from '../../../engine-v3/src/inventory/inventory-http.mjs';
import {stackKey} from '../../../engine-v3/src/inventory/repository.mjs';
import {marketCommission} from '../../../engine-v3/src/content/market-rules.mjs';
import {isEquipmentSlot,fitsEquipmentSet} from '../../../engine-v3/src/client/item-categories.mjs';

const pg=createRequire(new URL('../../../engine-v3/package.json',import.meta.url))('pg');
const preemptions=Number(process.env.RACE_PREEMPTIONS??2);
const only=process.env.RACE_ONLY;
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:20});
const monitor=new pg.Client({connectionString:process.env.DATABASE_URL});
await monitor.connect();
after(async()=>{await monitor.end();await pool.end();});

const price=100,warehousePrice=100,keeperId='race-keeper';
const published="content_revisions r ON r.id=d.revision_id AND r.status='published'";
const storageMap={loadMap:async()=>({npc:[{keeperId,x:0,y:0}]})};

// Treść do testów: tani magazyn u jednego NPC, jeden stos i jedna sztuka wyposażenia z opublikowanej rewizji.
// Opublikowanej treści nie wolno zmieniać, więc robimy nową rewizję, jak migracje.
{
 const c=await pool.connect();
 await c.query('BEGIN');
 const {rows:[{id:old}]}=await c.query("SELECT id FROM content_revisions WHERE status='published' FOR UPDATE");
 const {rows:[{id:next}]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old]);
 await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,CASE WHEN kind='combat_rules' AND definition_id='keepers' THEN data||$3::jsonb ELSE data END FROM content_definitions WHERE revision_id=$1",
  [old,next,JSON.stringify({keepers:[{id:keeperId,name:'Bulma',greeting:''}],warehousePrice})]);
 await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[old]);
 await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[next]);
 await c.query('COMMIT');c.release();
}
const items=(await pool.query(`SELECT d.definition_id id,d.data FROM content_definitions d JOIN ${published} WHERE d.kind='item' AND d.definition_id NOT LIKE 'quest-%' AND COALESCE(d.data->>'tradeable','true')<>'false' AND d.data->>'questItem' IS DISTINCT FROM 'true' AND jsonb_array_length(d.data->'qualityIds')>0 ORDER BY d.definition_id`)).rows;
const stack=items.find(i=>i.data.stackable===true&&!['energia-ki','quest','questitem','fabularny'].includes(i.data.slot));
const gear=items.find(i=>i.data.stackable===false&&isEquipmentSlot(i.data.slot)&&fitsEquipmentSet(i.id,i.data,'main')&&(i.data.requiredLevel??1)===1&&!i.data.requiredRace&&!i.data.requiredRaces);
assert.ok(stack&&gear,'published content needs a stackable item and a wearable item');

async function world(){
 const names=new Map(),players=[];
 const account=async()=>(await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'x') RETURNING id",['race_'+randomUUID()])).rows[0].id;
 const api={
  async player(name,{gold=0,accountId,slot=0}={}){
   accountId??=await account();
   const {rows:[{id}]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',$3) RETURNING id",[accountId,name+'-'+randomUUID().slice(0,8),slot]);
   await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',$2)",[id,gold]);
   await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'race-map',0,0,now())",[id]);
   names.set(id,name);const player={id,accountId,name};players.push(player);return player;
  },
  async item(player,def,{quantity=1,bag=0}={}){
   return (await pool.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,$3,$4,$5) RETURNING id',[player.id,def.id,def.data.qualityIds[0],quantity,bag])).rows[0].id;
  },
  async offer(player,def,{quantity=1,bag=0}={}){
   const itemId=await api.item(player,def,{quantity,bag});
   return (await changeMarket(pool,player.accountId,player.id,{action:'list',itemId,quantity,price,operationId:randomUUID()})).offerId;
  },
  async stored(owner,column,def,{quantity=1}={}){
   const id=randomUUID();
   await pool.query('INSERT INTO stored_items(id,'+column+',definition_id,quality_id,quantity,cell) VALUES($1,$2,$3,$4,$5,0)',[id,owner,def.id,def.data.qualityIds[0],quantity]);
   return id;
  },
  async storage(player,{warehouse=false,capsule=null}={}){
   await pool.query('INSERT INTO character_storage(character_id,warehouse,capsule_level) VALUES($1,$2,$3)',[player.id,warehouse,capsule]);
  },
  async mail(player,def,quantity){
   return (await deliverMail(pool,{recipientId:player.id,senderLabel:'race',subject:'race',body:'',attachment:{definitionId:def.id,qualityId:def.data.qualityIds[0],quantity}})).id;
  },
  // Stan świata bez losowych identyfikatorów, żeby przebiegi dało się porównać.
  async state(){
   const ids=players.map(p=>p.id),accounts=players.map(p=>p.accountId);
   const who=id=>names.get(id)??(id===null?null:'?');
   const rows=async(sql,params)=>(await pool.query(sql,params)).rows;
   const sorted=list=>list.map(x=>JSON.stringify(x)).sort().map(x=>JSON.parse(x));
   const owned=(list)=>sorted(list.map(({character_id,account_id,...r})=>({owner:character_id?who(character_id):'konto '+who(players.find(p=>p.accountId===account_id)?.id),...r})));
   return {
    gold:sorted((await rows("SELECT character_id,balance::text FROM wallets WHERE character_id=ANY($1) AND currency_id='gold'",[ids])).map(r=>[who(r.character_id),r.balance])),
    ledger:sorted((await rows('SELECT character_id,delta::text,reason FROM wallet_ledger WHERE character_id=ANY($1)',[ids])).map(r=>[who(r.character_id),r.delta,r.reason])),
    bag:owned(await rows('SELECT character_id,definition_id,quality_id,upgrade_level,quantity::text,attributes,bag_slot,equipment_slot FROM inventory_items WHERE character_id=ANY($1)',[ids])),
    stored:owned(await rows('SELECT character_id,account_id,definition_id,quality_id,upgrade_level,quantity::text,attributes,cell FROM stored_items WHERE character_id=ANY($1) OR account_id=ANY($2)',[ids,accounts])),
    offers:sorted((await rows('SELECT seller_id,buyer_id,status,definition_id,quantity::text,price::text,commission_bps FROM market_offers WHERE seller_id=ANY($1)',[ids])).map(({seller_id,buyer_id,...r})=>({seller:who(seller_id),buyer:who(buyer_id),...r}))),
    mail:sorted((await rows('SELECT recipient_id,attachment,claimed_at IS NOT NULL claimed FROM character_mail WHERE recipient_id=ANY($1)',[ids])).map(r=>({to:who(r.recipient_id),...r.attachment,claimed:r.claimed}))),
    warehouses:(await rows('SELECT count(*)::int n FROM character_storage WHERE warehouse AND character_id=ANY($1)',[ids]))[0].n,
    deleted:sorted((await rows('SELECT id FROM characters WHERE id=ANY($1) AND deleted_at IS NOT NULL',[ids])).map(r=>who(r.id)))
   };
  }
 };
 return api;
}

// Sztuki w plecaku, schowkach, otwartych ofertach i nieodebranej poczcie.
// Usunięcie postaci anuluje jej oferty bez zwrotu (celowo), więc te też liczymy.
function totals(s){
 const items={};
 const add=(id,n)=>{items[id]=(items[id]??0n)+BigInt(n);};
 for(const r of [...s.bag,...s.stored])add(r.definition_id,r.quantity);
 for(const o of s.offers)if(o.status==='open'||o.status==='cancelled'&&s.deleted.includes(o.seller))add(o.definition_id,o.quantity);
 for(const m of s.mail)if(!m.claimed)add(m.definitionId,m.quantity);
 let gold=s.gold.reduce((n,[,balance])=>n+BigInt(balance),0n)+BigInt(s.warehouses*warehousePrice);
 for(const o of s.offers)if(o.status==='sold')gold+=marketCommission(BigInt(o.price),o.commission_bps);
 return {gold,items:Object.fromEntries(Object.entries(items).sort())};
}
function conserved(before,after){
 const show=t=>JSON.stringify(t,(_,v)=>typeof v==='bigint'?v.toString():v);
 // Portfele i magazyny sprzed operacji są w before, więc opłaty i prowizje liczymy jako różnicę.
 if(show(totals(before))!==show(totals(after)))return 'suma złota lub przedmiotów się zmieniła: '+show(totals(before))+' → '+show(totals(after));
 const cells=new Map();
 for(const row of after.bag){
  if(row.bag_slot===null)continue;
  const cell=row.owner+':'+row.bag_slot,key=stackKey(row);
  if(cells.has(cell)&&cells.get(cell)!==key)return 'dwa różne przedmioty na jednym polu plecaka '+cell;
  cells.set(cell,key);
 }
}

const short=value=>value?.replayed?'ok (powtórka)':'ok';
const market=(p,input)=>async db=>short(await changeMarket(db,p.accountId,p.id,input));
const buy=(p,offerId,operationId=randomUUID())=>market(p,{action:'buy',offerId,operationId});
const cancel=(p,offerId)=>market(p,{action:'cancel',offerId,operationId:randomUUID()});
const list=(p,itemId,quantity)=>market(p,{action:'list',itemId,quantity,price,operationId:randomUUID()});
const warehouse=(p,from,to,itemId)=>async db=>{await new StorageService(db,storageMap).move(p.accountId,p.id,keeperId,{from,to,itemId,cell:null});return 'ok';};
const unlock=p=>async db=>{await new StorageService(db,storageMap).unlock(p.accountId,p.id,keeperId,{price:warehousePrice});return 'ok';};
const capsule=(p,from,to,itemId)=>async db=>{await new CapsuleService(db).move(p.accountId,p.id,null,{from,to,itemId,cell:null});return 'ok';};
const claim=(p,messageId)=>async db=>short(await claimMailAttachment(db,p.accountId,p.id,messageId));
const remove=p=>async db=>{const {rows:[{name}]}=await pool.query('SELECT name FROM characters WHERE id=$1',[p.id]);await new CharacterService(db).remove(p.accountId,p.id,name);return 'ok';};
const inventory=(p,body)=>async db=>{
 const req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body));}};
 const reply=await inventoryHandler({authenticate:async()=>({id:p.accountId})},db)(req,'/api/v1/characters/'+p.id+'/inventory');
 return reply.status===200?'ok':reply.status+' '+reply.body.error;
};

// Nazwa → funkcja budująca świat i zwracająca [opisy operacji, operacje].
const scenarios={
 async 'dwóch kupuje tę samą ofertę'(w){
  const s=await w.player('S'),a=await w.player('A',{gold:price}),b=await w.player('B',{gold:price});
  const offer=await w.offer(s,stack,{quantity:3});
  return [['A kupuje','B kupuje'],[buy(a,offer),buy(b,offer)]];
 },
 async 'kupno i wycofanie tej samej oferty'(w){
  const s=await w.player('S'),a=await w.player('A',{gold:price});
  const offer=await w.offer(s,stack,{quantity:3});
  return [['A kupuje','S wycofuje'],[buy(a,offer),cancel(s,offer)]];
 },
 async 'to samo kupno wysłane dwa razy'(w){
  const s=await w.player('S'),a=await w.player('A',{gold:2*price});
  const offer=await w.offer(s,stack),id=randomUUID();
  return [['A kupuje','A kupuje (ponowienie)'],[buy(a,offer,id),buy(a,offer,id)]];
 },
 async 'złota na jedną z dwóch ofert'(w){
  const s=await w.player('S'),t=await w.player('T'),a=await w.player('A',{gold:price});
  const one=await w.offer(s,stack),two=await w.offer(t,gear);
  return [['A kupuje od S','A kupuje od T'],[buy(a,one),buy(a,two)]];
 },
 async 'sprzedawca wydaje złoto, gdy ktoś u niego kupuje'(w){
  const s=await w.player('S',{gold:warehousePrice}),a=await w.player('A',{gold:price});
  const offer=await w.offer(s,stack);
  return [['A kupuje','S opłaca magazyn'],[buy(a,offer),unlock(s)]];
 },
 async 'dwaj gracze kupują od siebie nawzajem'(w){
  const a=await w.player('A',{gold:price}),b=await w.player('B',{gold:price});
  const fromA=await w.offer(a,stack),fromB=await w.offer(b,gear);
  return [['A kupuje od B','B kupuje od A'],[buy(a,fromB),buy(b,fromA)]];
 },
 async 'ten sam stos wystawiony dwa razy'(w){
  const s=await w.player('S'),item=await w.item(s,stack,{quantity:5});
  return [['S wystawia 5','S wystawia 5 drugi raz'],[list(s,item,5),list(s,item,5)]];
 },
 async 'wystawienie i przeniesienie do magazynu'(w){
  const s=await w.player('S'),item=await w.item(s,stack,{quantity:5});
  await w.storage(s,{warehouse:true});
  return [['S wystawia','S chowa do magazynu'],[list(s,item,5),warehouse(s,'bag','warehouse',item)]];
 },
 async 'wystawienie i założenie tego samego przedmiotu'(w){
  const s=await w.player('S'),item=await w.item(s,gear);
  return [['S wystawia','S zakłada'],[list(s,item,1),inventory(s,{action:'equip',itemId:item,set:'main',slot:gear.data.slot})]];
 },
 async 'wystawienie części stosu i zniszczenie sztuki'(w){
  const s=await w.player('S'),item=await w.item(s,stack,{quantity:5});
  // Zniszczenie celowo ubywa jednej sztuki, więc tu pilnuje tylko porównanie z wykonaniem po kolei.
  return [['S wystawia 5','S niszczy 1'],[list(s,item,5),inventory(s,{action:'destroy',itemId:item})],{destroys:true}];
 },
 async 'kupno i odbiór poczty do tego samego plecaka'(w){
  const s=await w.player('S'),a=await w.player('A',{gold:price});
  const offer=await w.offer(s,gear),message=await w.mail(a,stack,2);
  return [['A kupuje','A odbiera pocztę'],[buy(a,offer),claim(a,message)]];
 },
 async 'ta sama przesyłka odebrana dwa razy'(w){
  const a=await w.player('A'),message=await w.mail(a,stack,2);
  return [['A odbiera','A odbiera drugi raz'],[claim(a,message),claim(a,message)]];
 },
 async 'dwie postacie konta biorą to samo ze wspólnego magazynu'(w){
  const a=await w.player('A'),b=await w.player('B',{accountId:a.accountId,slot:1});
  await w.storage(a,{warehouse:true});await w.storage(b,{warehouse:true});
  const item=await w.stored(a.accountId,'account_id',stack,{quantity:3});
  return [['A wyjmuje','B wyjmuje'],[warehouse(a,'warehouse','bag',item),warehouse(b,'warehouse','bag',item)]];
 },
 async 'wyjęcie z kapsuły dwa razy'(w){
  const a=await w.player('A');await w.storage(a,{capsule:0});
  const item=await w.stored(a.id,'character_id',stack,{quantity:3});
  return [['A wyjmuje','A wyjmuje drugi raz'],[capsule(a,'capsule','bag',item),capsule(a,'capsule','bag',item)]];
 },
 async 'kupno i usunięcie postaci sprzedawcy'(w){
  const s=await w.player('S'),a=await w.player('A',{gold:price});
  const offer=await w.offer(s,stack);
  return [['A kupuje','S usuwa postać'],[buy(a,offer),remove(s)]];
 }
};

// Kontrola samego narzędzia: odczyt i zapis bez blokady musi zostać złapany.
test('narzędzie łapie zgubiony zapis',async()=>{
 await pool.query('CREATE TABLE race_selftest(id serial PRIMARY KEY,n int NOT NULL)');
 const result=await explore(pool,monitor,{async setup(){
  const {rows:[{id}]}=await pool.query('INSERT INTO race_selftest(n) VALUES(0) RETURNING id');
  const add=async db=>{const c=await db.connect();const {rows:[{n}]}=await c.query('SELECT n FROM race_selftest WHERE id=$1',[id]);await c.query('UPDATE race_selftest SET n=$2 WHERE id=$1',[id,n+1]);};
  return {operations:[add,add],state:async()=>(await pool.query('SELECT n FROM race_selftest WHERE id=$1',[id])).rows[0]};
 }},{preemptions});
 assert.ok(result.failure,'the explorer missed a lost update');
});

for(const [name,build] of Object.entries(scenarios))test(name,{skip:only&&!name.includes(only)},async t=>{
 let labels;
 const scenario={async setup(){
  const w=await world(),[names,operations,options={}]=await build(w);
  labels=names;scenario.invariant=options.destroys?undefined:conserved;
  return {operations,state:w.state};
 }};
 const result=await explore(pool,monitor,scenario,{preemptions});
 if(result.failure)assert.fail(describe(labels,result.failure));
 t.diagnostic(`${result.schedules} przeplotów (wywłaszczenia ≤ ${preemptions}), ${result.exhausted?'wszystkie':'UCIĘTE na limicie'}`);
});
