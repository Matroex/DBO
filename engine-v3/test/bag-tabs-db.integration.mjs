import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {grantItem,moveBagItem,restackBag,listInventory,defaultBagCapacity} from '../src/inventory/repository.mjs';
import {grantOrMail,claimMailAttachment,deleteMail,characterInbox} from '../src/character/mail.mjs';
import {grantReward} from '../src/content/quest-service.mjs';
import {isMaterialItem} from '../src/client/inventory-view.mjs';
import {moveStored} from '../src/character/storage.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';
import {boxItemId} from '../src/character/character-box-id.mjs';
import {auditPersistedItems} from '../src/content/studio-runtime-compatibility.mjs';

const migration=await readFile(new URL('../migrations/240_material_bag_tabs.sql',import.meta.url),'utf8');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
test.after(()=>pool.end());
const tx=async fn=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
const revision=async()=>(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
const definitions=async()=>new Map((await pool.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item'",[await revision()])).rows.map(r=>[r.definition_id,r.data]));
async function hero(){
 const account=await new AuthService(pool).register('tabs_'+randomUUID().slice(0,8),'test-password');
 const {id}=await new CharacterService(pool).create(account.id,{name:'Tabs '+randomUUID().slice(0,8),raceId:'saiyan'});
 await pool.query('DELETE FROM inventory_items WHERE character_id=$1',[id]);
 return {account:account.id,id};
}
const put=(characterId,definitionId,slot,{quantity=1,level=0,quality='common',attributes={}}={})=>pool.query(
 'INSERT INTO inventory_items(character_id,definition_id,quality_id,upgrade_level,quantity,bag_slot,attributes) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb) RETURNING id',
 [characterId,definitionId,quality,level,quantity,slot,JSON.stringify(attributes)]).then(r=>r.rows[0].id);
const bag=async id=>(await pool.query('SELECT id,definition_id,quality_id,upgrade_level,quantity,attributes,bag_slot FROM inventory_items WHERE character_id=$1 ORDER BY id',[id])).rows;
const mails=async id=>(await pool.query("SELECT id,attachment,claimed_at,expires_at::text AS expires FROM character_mail WHERE recipient_id=$1 AND sender_label='System' AND attachment IS NOT NULL ORDER BY id",[id])).rows;
// Wszystko, co gracz posiada: plecak i nieodebrane przesyłki, po wierszach.
async function owned(id){
 const line=(r,x)=>[r.id,x.definitionId,x.qualityId,x.upgradeLevel,String(r.quantity),JSON.stringify(x.attributes)].join('|');
 return [...(await bag(id)).map(r=>line(r,{definitionId:r.definition_id,qualityId:r.quality_id,upgradeLevel:r.upgrade_level,attributes:r.attributes})),
  ...(await mails(id)).filter(m=>!m.claimed_at).flatMap(m=>m.attachment.rows.map(r=>line(r,m.attachment)))].sort();
}
async function assertSplit(id,defs){
 for(const r of await bag(id))if(r.bag_slot!==null){
  const material=isMaterialItem(r.definition_id,defs.get(r.definition_id));
  assert.ok(material?r.bag_slot>=180&&r.bag_slot<360:r.bag_slot>=0&&r.bag_slot<180,r.definition_id+' w polu '+r.bag_slot);
 }
}
const pick=(defs,test)=>[...defs].find(([id,d])=>test(d,id))?.[0];

test('migracja: pełny plecak, rzeczy poza 360 i powtórne uruchomienie nic nie gubią',async()=>{
 const defs=await definitions(),{id,account}=await hero();
 const ore=pick(defs,(d,x)=>isMaterialItem(x,d)&&d.stackable);
 const belt=pick(defs,d=>d.slot==='pas'&&!d.stackable);
 // Plan i czip to „Użytkowe”, choć definicja mówi „materiał”.
 assert.ok(ore&&belt&&defs.has('reinforcement-plans'));
 // 360 zajętych pól: w I–III pięć materiałów, w IV–VI pięć pasów na miejscu materiałów, reszta na swoim.
 for(let slot=0;slot<360;slot++){
  const swapped=slot<5||slot>=180&&slot<185,material=(slot<180)===swapped;
  await put(id,material?ore:belt,slot,{quantity:material?slot+1:1,attributes:{n:slot}});
 }
 const worn={plans:{p:1},reinforced:true,dragonBound:true,marks:[{type:'x',level:1}]};
 const beltBeyond=await put(id,belt,400,{level:7,quality:'rare',attributes:worn});
 await put(id,ore,5999,{quantity:123456789,attributes:{dragonBound:true}});
 await put(id,'reinforcement-plans',500,{quantity:9});
 const before=await owned(id);
 await pool.query(migration);
 assert.deepEqual(await owned(id),before,'żaden wiersz nie zginął ani się nie zmienił');
 await assertSplit(id,defs);
 const moved=await bag(id);
 assert.equal(moved.filter(r=>r.bag_slot!==null).length,360);
 const sent=await mails(id);
 assert.deepEqual(sent.map(m=>m.attachment.definitionId).sort(),[belt,ore,'reinforcement-plans'].sort());
 assert.ok(sent.every(m=>m.expires==='infinity'),'przesyłki nie wygasają');
 const shown=(await characterInbox(pool,account,id,1,'system')).messages.map(m=>m.attachment.name);
 assert.deepEqual(shown.sort(),[belt,ore,'reinforcement-plans'].map(x=>defs.get(x).name).sort(),'załączniki mają nazwy przedmiotów, nie identyfikatory');
 await pool.query(migration);
 assert.deepEqual(await bag(id),moved,'drugie uruchomienie niczego nie rusza');
 assert.equal((await mails(id)).length,3);

 const mail=sent.find(m=>m.attachment.definitionId===belt);
 await assert.rejects(claimMailAttachment(pool,account,id,mail.id),/Inventory full/);
 assert.equal((await deleteMail(pool,account,id,[mail.id])).deleted,0,'nieodebranej przesyłki bez terminu nie da się skasować');
 await pool.query('DELETE FROM inventory_items WHERE character_id=$1 AND bag_slot=10',[id]);
 await claimMailAttachment(pool,account,id,mail.id);
 const {rows:[back]}=await pool.query('SELECT bag_slot,upgrade_level,quality_id,attributes FROM inventory_items WHERE id=$1',[beltBeyond]);
 assert.deepEqual(back,{bag_slot:10,upgrade_level:7,quality_id:'rare',attributes:worn});
 assert.equal((await deleteMail(pool,account,id,[mail.id])).deleted,1);
});

test('migracja: stosy, wolne miejsce, wysokie przedmioty i wędka z trwającego łowienia',async()=>{
 const defs=await definitions(),{id}=await hero();
 const ore=pick(defs,(d,x)=>isMaterialItem(x,d)&&d.stackable),belt=pick(defs,d=>d.slot==='pas'&&!d.stackable),sword=pick(defs,d=>d.slot==='bron');
 await put(id,ore,0,{quantity:10});await put(id,ore,200,{quantity:2});
 // Dwa identyczne pasy na jednym polu w IV–VI wracają razem na jedno pole.
 await put(id,belt,300);await put(id,belt,300);
 await put(id,sword,230);
 const rod=await put(id,'wedka',5000);
 for(let slot=0;slot<180;slot++)if(![0,100,106,112,50,56].includes(slot))await put(id,belt,slot,{attributes:{n:slot}});
 await pool.query("INSERT INTO fishing_sessions(character_id,rod_id,starts_at,ends_at,setup,state) VALUES($1,$2,now(),now()+interval '1 hour','{}','{}')",[id,rod]);
 const before=await owned(id);
 await pool.query(migration);
 assert.deepEqual(await owned(id),before);
 await assertSplit(id,defs);
 const rows=await bag(id),slots=definitionId=>rows.filter(r=>r.definition_id===definitionId).map(r=>r.bag_slot);
 assert.deepEqual(slots(ore),[200,200],'materiał dołącza do identycznego stosu');
 assert.deepEqual(slots('wedka'),[100],'wędka w użyciu dostaje trzy wolne kratki w pionie');
 assert.deepEqual(rows.filter(r=>r.definition_id===belt&&r.attributes.n===undefined).map(r=>r.bag_slot),[0,0]);
 assert.deepEqual(slots(sword),[50]);
 assert.equal((await mails(id)).length,0);
});

test('po zmianie każda droga pilnuje zakładek i braku miejsca',async()=>{
 const defs=await definitions(),{id,account}=await hero(),revisionId=await revision();
 const ore=pick(defs,(d,x)=>isMaterialItem(x,d)&&d.stackable),belt=pick(defs,d=>d.slot==='pas'&&!d.stackable);
 const grant=(definitionId,quantity=1,extra={})=>tx(c=>grantItem(c,{characterId:id,revisionId,definitionId,qualityId:defs.get(definitionId).qualityIds[0],quantity,capacity:defaultBagCapacity,...extra}));
 const [material]=await grant(ore,5),[piece]=await grant(belt);
 assert.deepEqual([material.bag_slot,piece.bag_slot],[180,0]);
 const move=(itemId,destination)=>tx(c=>moveBagItem(c,{characterId:id,itemId,destination,capacity:defaultBagCapacity,revisionId}));
 await assert.rejects(move(material.id,1),/wrong_bag_section/);
 await assert.rejects(move(piece.id,181),/wrong_bag_section/);
 await move(material.id,359);await move(piece.id,179);
 // Pełne I–III: sprzęt odpada, materiał nadal wchodzi do swojej części i żadnej dodatkowej zakładki nie ma.
 for(let slot=0;slot<179;slot++)await put(id,belt,slot,{attributes:{n:slot}});
 await assert.rejects(grant(belt),/Inventory full/);
 assert.equal((await grant(ore,1,{bound:true}))[0].bag_slot,180);
 // Pełne IV–VI: identyczny stos przyjmuje dalej, inny materiał nie.
 for(let slot=181;slot<359;slot++)await put(id,ore,slot,{attributes:{n:slot}});
 await grant(ore,3);
 assert.equal((await bag(id)).find(r=>r.id===material.id).quantity,'8');
 await assert.rejects(grant(pick(defs,(d,x)=>x!==ore&&isMaterialItem(x,d)&&d.stackable)),/Inventory full/);
 // Porządkowanie nie pada i nie wypycha rzeczy poza jej część.
 await tx(c=>restackBag(c,id,revisionId));
 await assertSplit(id,defs);
 assert.ok((await listInventory(pool,id)).every(r=>r.bag_slot<360));

 // Nagroda bez okna przychodzi pocztą bez terminu, z powiązaniem.
 await tx(c=>grantOrMail(c,{characterId:id,revisionId,definitionId:belt,qualityId:defs.get(belt).qualityIds[0],quantity:2,bound:true,senderLabel:'System'}));
 const waiting=await mails(id);
 assert.equal(waiting.length,2);assert.ok(waiting.every(m=>m.expires==='infinity'&&m.attachment.bound));
 // Akceptacja zadania (nagroda z kliknięcia) odpada w całości.
 await assert.rejects(tx(c=>grantReward(c,{character_id:id,revision_id:revisionId},{type:'item',item:belt,amount:1})),/Inventory full/);
 await pool.query('DELETE FROM inventory_items WHERE character_id=$1 AND bag_slot=3',[id]);
 await claimMailAttachment(pool,account,id,waiting[0].id);
 const got=(await bag(id)).find(r=>r.bag_slot===3);
 assert.equal(got.definition_id,belt);assert.equal(got.attributes.dragonBound,true);
});

test('skrzynia z postacią wysłana na pocztę dalej blokuje usunięcie postaci',async()=>{
 const defs=await definitions(),{id,account}=await hero(),belt=pick(defs,d=>d.slot==='pas'&&!d.stackable);
 for(let slot=0;slot<180;slot++)await put(id,belt,slot,{attributes:{n:slot}});
 await put(id,boxItemId,200,{quality:defs.get(boxItemId).qualityIds[0],attributes:{characterBox:randomUUID()}});
 const {rows:[{name}]}=await pool.query('SELECT name FROM characters WHERE id=$1',[id]);
 await pool.query(migration);
 assert.equal((await mails(id))[0].attachment.definitionId,boxItemId);
 await assert.rejects(new CharacterService(pool).remove(account,id,name),/holds_character_box/);
});

test('z magazynu i z targu materiał trafia tylko do swojej części',async()=>{
 const defs=await definitions(),{id,account}=await hero(),seller=await hero();
 const [ore]=[...defs].find(([x,d])=>isMaterialItem(x,d)&&d.stackable),quality=defs.get(ore).qualityIds[0];
 const stored=randomUUID();
 await pool.query("INSERT INTO stored_items(account_id,cell,id,definition_id,quality_id,upgrade_level,quantity,attributes) VALUES($1,0,$2,$3,$4,0,5,'{}'::jsonb)",[account,stored,ore,quality]);
 const take=cell=>tx(c=>moveStored(c,{characterId:id,box:'warehouse',owner:account,capacity:240,from:'warehouse',to:'bag',itemId:stored,cell}));
 await assert.rejects(take(5),/wrong_bag_section/);
 for(let slot=180;slot<360;slot++)await put(id,ore,slot,{quality,attributes:{n:slot}});
 await assert.rejects(take(null),/Inventory full/);
 await pool.query('DELETE FROM inventory_items WHERE character_id=$1 AND bag_slot=300',[id]);
 await take(null);
 assert.equal((await bag(id)).find(r=>r.id===stored).bag_slot,300);
 // Zakup identycznego stosu przy pełnej części dokłada się do niego.
 await tx(c=>changeWallet(c,{characterId:id,currencyId:'gold',delta:10n,operationId:randomUUID(),reason:'world_loot_sale'}));
 const {rows:[offer]}=await pool.query("INSERT INTO market_offers(seller_id,definition_id,quality_id,upgrade_level,quantity,attributes,price,commission_bps) VALUES($1,$2,$3,0,7,'{}'::jsonb,1,0) RETURNING id",[seller.id,ore,quality]);
 await changeMarket(pool,account,id,{action:'buy',offerId:offer.id,operationId:randomUUID()});
 assert.equal((await bag(id)).filter(r=>r.bag_slot===300).reduce((sum,r)=>sum+Number(r.quantity),0),12);
});

test('publikacja: duży stos z przeniesienia nie blokuje, zwykła przesyłka ponad 4000 dalej tak',async()=>{
 const defs=await definitions(),{id}=await hero(),revisionId=await revision();
 const [ore]=[...defs].find(([x,d])=>isMaterialItem(x,d)&&d.stackable),quality=defs.get(ore).qualityIds[0];
 const tooMany=async()=>(await auditPersistedItems(pool,revisionId)).issues.filter(i=>i.reason==='invalid_quantity').reduce((sum,i)=>sum+Number(i.affected),0);
 await pool.query('UPDATE character_mail SET claimed_at=now() WHERE claimed_at IS NULL');
 await put(id,ore,5999,{quantity:9000,quality});
 for(let slot=180;slot<360;slot++)await put(id,ore,slot,{quality,attributes:{n:slot}});
 await pool.query(migration);
 assert.equal((await mails(id))[0].attachment.quantity,9000);
 assert.equal(await tooMany(),0);
 await pool.query("INSERT INTO character_mail(recipient_id,sender_label,subject,body,attachment,kind) VALUES($1,'GM','x','x',$2::jsonb,'system')",[id,JSON.stringify({definitionId:ore,qualityId:quality,quantity:4001})]);
 assert.equal(await tooMany(),1);
});
