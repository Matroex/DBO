import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {grantItem,listInventory,restackBag} from '../src/inventory/repository.mjs';
import {equipItem} from '../src/inventory/equipment.mjs';
import {kiInsert,kiRemove,kiMerge,kiImprove,kiBurn,tickKiEnergy,kiStoreSize} from '../src/inventory/ki-energy.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {ShopService} from '../src/character/shop.mjs';
import {emptyShopRules} from '../src/content/shop-rules.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {sessionHash} from '../src/auth/credentials.mjs';

const no=()=>99,yes=()=>0;

test('Energie KI: poza plecakiem, koło, łączenie, ulepszanie, przepalanie, czas i targ',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const auth=new AuthService(pool),login='ki_'+randomUUID().slice(0,8);
 const account=await auth.register(login,'test-password');
 const revisionId=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
 const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Ki '+randomUUID().slice(0,8),revisionId])).rows[0].id;
 for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=100',[id,stat]);
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 const items=()=>listInventory(pool,id);
 const grant=(definitionId,qualityId,quantity=1)=>tx(c=>grantItem(c,{characterId:id,revisionId,definitionId,qualityId,quantity,capacity:6000}));
 const store=async(definitionId,qualityId)=>(await items()).filter(i=>i.definition_id===definitionId&&i.quality_id===qualityId&&i.bag_slot===null&&i.equipment_slot===null);

 // Energie nie zajmują plecaka i dostają bonusy przy powstaniu; stare wiersze z plecaka przenosi restack.
 const [a,b]=await grant('energia-ki-ataku','mythic',2);
 assert.equal(a.bag_slot,null);
 assert.equal((await store('energia-ki-ataku','mythic'))[0].attributes.bonuses.length,6);
 await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'energia-ki-mocy','dormant',1,40)",[id]);
 await tx(c=>restackBag(c,id));
 assert.deepEqual((await store('energia-ki-mocy','dormant')).map(i=>i.attributes.bonuses),[['techniqueValuePct']]);

 // Wkładanie i bonusy w PvM i PvP.
 const [orb]=await grant('energia-ki-czerwona','common');
 await tx(c=>equipItem(c,{characterId:id,itemId:orb.id,revisionId,set:'main',slot:'energia'}));
 const before=await loadPlayerSnapshot(pool,id,revisionId);
 await pool.query("UPDATE inventory_items SET attributes=jsonb_set(attributes,'{bonuses}','[\"attack\"]') WHERE id=$1",[a.id]);
 await tx(c=>kiInsert(c,{characterId:id,itemId:a.id,orbId:orb.id}));
 await assert.rejects(tx(c=>kiInsert(c,{characterId:id,itemId:b.id,orbId:orb.id})),/ki_socket_taken/);
 assert.equal((await loadPlayerSnapshot(pool,id,revisionId)).attack.min,before.attack.min+3000);
 assert.ok((await loadPlayerSnapshot(pool,id,revisionId,{mode:'pvp'})).competitiveAttack>=3000);

 // Czas: tylko właściciel sesji, najwyżej minuta na sygnał.
 const wheel=async()=>(await items()).find(i=>i.id===orb.id).attributes.wheel;
 const token=await auth.login(login,'test-password'),start=(await wheel()).ataku.timeMs;
 await pool.query("UPDATE inventory_items SET attributes=jsonb_set(attributes,'{wheelAt}','1000') WHERE id=$1",[orb.id]);
 await tickKiEnergy(pool,id,sessionHash('x'.repeat(43)),31000);
 assert.equal((await wheel()).ataku.timeMs,start);
 await tickKiEnergy(pool,id,sessionHash(token),31000);
 assert.equal((await wheel()).ataku.timeMs,start-30000);
 await tickKiEnergy(pool,id,sessionHash(token),86400000);
 assert.equal((await wheel()).ataku.timeMs,start-90000);

 // Ulepszanie zużywa cząstkę, porażka cofa o 1; nasycenie dodaje 24 h.
 await assert.rejects(tx(c=>kiImprove(c,{characterId:id,orbId:orb.id,kind:'ataku',material:'ki-pure-fragment'})),/ki_material_missing/);
 await grant('ki-pure-fragment','common',2);await grant('ki-saturation','common',1);
 await tx(c=>kiImprove(c,{characterId:id,orbId:orb.id,kind:'ataku',material:'ki-pure-fragment'},yes));
 assert.equal((await wheel()).ataku.level,1);
 await tx(c=>kiImprove(c,{characterId:id,orbId:orb.id,kind:'ataku',material:'ki-pure-fragment'},no));
 assert.equal((await wheel()).ataku.level,0);
 await tx(c=>kiImprove(c,{characterId:id,orbId:orb.id,kind:'ataku',material:'ki-saturation'}));
 assert.equal((await wheel()).ataku.timeMs,start-90000+86400000);

 // Wyjmowanie: udane oddaje energię, nieudane ją niszczy.
 assert.equal((await tx(c=>kiRemove(c,{characterId:id,orbId:orb.id,kind:'ataku',siphon:false},yes))).success,true);
 const [back]=(await store('energia-ki-ataku','mythic')).filter(i=>i.attributes.bonuses.length===1);
 await tx(c=>kiInsert(c,{characterId:id,itemId:back.id,orbId:orb.id}));
 assert.equal((await tx(c=>kiRemove(c,{characterId:id,orbId:orb.id,kind:'ataku',siphon:false},no))).success,false);
 assert.equal((await store('energia-ki-ataku','mythic')).length,1);

 // Łączenie: sukces daje wyższą jakość, porażka jedną tej samej, mitycznych nie da się łączyć.
 const [c1,c2,c3,c4]=await grant('energia-ki-boga','rare',4);
 await tx(c=>kiMerge(c,{characterId:id,itemId:c1.id,otherId:c2.id},yes));
 await tx(c=>kiMerge(c,{characterId:id,itemId:c3.id,otherId:c4.id},no));
 assert.deepEqual([(await store('energia-ki-boga','epic')).length,(await store('energia-ki-boga','rare')).length],[1,1]);
 const [m1,m2]=await grant('energia-ki-boga','mythic',2);
 await assert.rejects(tx(c=>kiMerge(c,{characterId:id,itemId:m1.id,otherId:m2.id})),/ki_merge_pair/);

 // Przepalanie i limit 60 na kartę.
 await tx(c=>kiBurn(c,{characterId:id,itemId:m1.id},(db,characterId,quantity)=>grantItem(db,{characterId,revisionId,definitionId:'ki-remnants',qualityId:'common',quantity,capacity:6000})));
 assert.equal((await items()).find(i=>i.definition_id==='ki-remnants').quantity,'64');
 await grant('energia-ki-ducha','dormant',kiStoreSize);
 await assert.rejects(grant('energia-ki-ducha','dormant'),/ki_store_full/);

 // Targ: od epickiej, wycofana energia wraca do ekwipunku energii; niższej wystawić nie można.
 const [rare]=await store('energia-ki-boga','rare'),[epic]=await store('energia-ki-boga','epic');
 await assert.rejects(changeMarket(pool,account.id,id,{action:'list',operationId:randomUUID(),itemId:rare.id,quantity:1,price:5}),/market_invalid_item/);
 const listed=await changeMarket(pool,account.id,id,{action:'list',operationId:randomUUID(),itemId:epic.id,quantity:1,price:5});
 const returned=await changeMarket(pool,account.id,id,{action:'cancel',operationId:randomUUID(),offerId:listed.offerId});
 const again=(await items()).find(i=>i.id===returned.itemId);
 assert.equal(again.bag_slot,null);assert.deepEqual(again.attributes,epic.attributes);
 // Handlarz: 100 złota za energię od epickiej, niższej nie kupi.
 await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'test',0,0,now()) ON CONFLICT(character_id) DO UPDATE SET map_id='test',position_x=0,position_y=0,position_at=now()",[id]);
 const shop=new ShopService(pool,{});
 shop.npc=async()=>({rules:emptyShopRules(),trader:{id:'t',name:'Test',greeting:'',stock:[]}});
 shop.loadMap=async()=>({npc:[{[shop.npcField]:'t',x:0,y:0}]});
 const sell=(itemId,total)=>shop.sell(account.id,id,'t',{itemIds:[itemId],total,operationId:randomUUID()});
 await assert.rejects(sell(rare.id,'100'),/item_not_sellable/);
 assert.equal((await sell(returned.itemId,'100')).gold,'100');
 await pool.end();
});
