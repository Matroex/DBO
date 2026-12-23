// Postać z przedmiotami wszystkich rodzajów i wywołania ośmiu miejsc, które czytają katalog przedmiotów ([H4]).
// Stałe identyfikatory, żeby odpowiedzi dwóch przebiegów dało się porównać.
import {Readable} from 'node:stream';
import {publishRevision} from './publish-revision.mjs';
import {inventoryHandler} from '../../src/inventory/inventory-http.mjs';
import {listBagUpgrades} from '../../src/inventory/upgrade.mjs';
import {ShopService} from '../../src/character/shop.mjs';
import {StorageService,CapsuleService} from '../../src/character/storage.mjs';
import {HunterService} from '../../src/character/hunter.mjs';
import {marketView} from '../../src/character/market-http.mjs';
import {changeMarket} from '../../src/character/market.mjs';
import {publicCharacterProfile} from '../../src/character/ranking-http.mjs';
import {emptyShopRules} from '../../src/content/shop-rules.mjs';
import {emptyStorageRules} from '../../src/content/storage-rules.mjs';
import {emptyHunterRules} from '../../src/content/hunter-rules.mjs';

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
export const account=id(1),hero=id(2),seller=id(3),sellerAccount=id(4),packed=id(5),boxToken=id(6);
export const items={set:'pvp-myth-goku-zbroja',set2:'pvp-myth-goku-pas',reforged:'sayan-250-buty',plain:'starter-blue-kimono',weapon:'starter-red-staff',smith:'sayan-50-miecz',sign:'znak-sily'};

// Szkic będący kopią opublikowanej rewizji z podmienionymi definicjami [kind,id,data]. Publikuje go publishRevision.
export async function draftCopy(pool,changes){
 const {rows:[draft]}=await pool.query("INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE status='published' RETURNING id,parent_revision_id AS parent");
 await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2',[draft.id,draft.parent]);
 for(const [kind,definitionId,data] of changes)
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(revision_id,kind,definition_id) DO UPDATE SET data=excluded.data',[draft.id,kind,definitionId,JSON.stringify(data)]);
 return draft;
}

export async function seedWorld(pool){
 const hunterRules=emptyHunterRules();
 hunterRules.hunters=[{id:'cache-hunter',name:'Łowca testowy',greeting:''}];
 hunterRules.quests.find(q=>q.type==='deliver').rewards=[{type:'item',item:items.plain,amount:1}];
 const rev=await draftCopy(pool,[
  ['combat_rules','shops',{...emptyShopRules(),traders:[{id:'cache-shop',name:'Sklep testowy',greeting:'',stock:[items.plain,items.weapon,items.set,items.sign,'senzu-bean-bag'].map(itemId=>({itemId,price:100}))}]}],
  ['combat_rules','keepers',{...emptyStorageRules(),keepers:[{id:'cache-keeper',name:'Bulma testowa',greeting:''}]}],
  ['combat_rules','headhunters',hunterRules],
  ['combat_rules','item_sets',{[items.set]:{key:'maxHpPct',value:5,where:'all'},[items.set2]:{key:'critChance',value:3,where:'pvp'}}]
 ]);
 await publishRevision(pool,rev.parent,rev.id);
 for(const [accountId,login] of [[account,'cache_one'],[sellerAccount,'cache_two']])
  await pool.query("INSERT INTO accounts(id,login,password_hash) VALUES($1,$2,'test')",[accountId,login]);
 for(const [characterId,accountId,name,slot] of [[hero,account,'CacheHero',0],[seller,sellerAccount,'CacheSeller',0],[packed,account,'CachePacked',1]]){
  await pool.query("INSERT INTO characters(id,account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,$3,'saiyan',$4,50,0,$5)",[characterId,accountId,name,slot,rev.id]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',1000000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=excluded.balance",[characterId]);
  await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'cache-map',0,0,now())",[characterId]);
 }
 await pool.query('UPDATE characters SET packed_box=$2,deleted_at=now(),account_id=NULL WHERE id=$1',[packed,boxToken]);
 await pool.query("INSERT INTO character_visited_maps(character_id,map_id) VALUES($1,'cache-map') ON CONFLICT DO NOTHING",[hero]);
 let n=100;
 const put=(owner,definitionId,{quality='common',level=0,quantity=1,bag=null,slot=null,attributes={}}={})=>pool.query(
  'INSERT INTO inventory_items(id,character_id,definition_id,quality_id,upgrade_level,quantity,bag_slot,equipment_slot,attributes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)',
  [id(n++),owner,definitionId,quality,level,quantity,bag,slot,JSON.stringify(attributes)]);
 const lineage={lineage:[{id:'starter-black-boots',q:0},{id:'sayan-50-buty',q:0}]};
 await put(hero,items.set,{quality:'legendary',level:3,slot:'pvp:zbroja',attributes:{plans:[['critChance',2,0]]}});
 await put(hero,items.set2,{quality:'legendary',slot:'pvp:pas'});
 await put(hero,items.reforged,{level:2,slot:'main:buty',attributes:lineage});
 await put(hero,items.plain,{slot:'main:zbroja',attributes:{plans:[['hp',100,0]],lost:[['averageDamagePct',15,0]],reinforced:true}});
 await put(hero,items.weapon,{bag:0,attributes:{marks:[{type:'zolw',level:5},{broken:true}]}});
 await put(hero,items.smith,{bag:6,level:2,attributes:{plans:[['critChance',3,0]]}});
 await put(hero,'dragon-ball-dust',{bag:1,quantity:500});
 await put(hero,'senzu-bean-bag',{bag:2,quantity:2});
 await put(hero,items.reforged,{bag:3,level:9,attributes:lineage});
 await put(hero,'skrzynia-postaci',{bag:4,attributes:{characterBox:boxToken}});
 await put(hero,items.sign,{bag:5,level:2});
 await put(packed,items.weapon,{slot:'main:bron'});
 await put(seller,items.plain,{bag:0,level:4,attributes:{plans:[['critChance',5,0]]}});
 const {rows:[offer]}=await pool.query('SELECT id FROM inventory_items WHERE character_id=$1',[seller]);
 await changeMarket(pool,sellerAccount,seller,{action:'list',operationId:id(900),itemId:offer.id,quantity:1,price:500,expectedCommissionBps:1000});
 await pool.query('INSERT INTO character_storage(character_id,warehouse,capsule_level) VALUES($1,true,0)',[hero]);
 await pool.query("INSERT INTO stored_items(id,account_id,cell,definition_id,quality_id,upgrade_level,quantity,attributes) VALUES($1,$2,0,$3,'common',2,1,'{}')",[id(800),account,items.plain]);
 await pool.query("INSERT INTO stored_items(id,character_id,cell,definition_id,quality_id,upgrade_level,quantity,attributes) VALUES($1,$2,0,$3,'common',1,1,'{}')",[id(801),hero,items.weapon]);
}

export function places(pool){
 const loadMap=async()=>({id:'cache-map',name:'Mapa testowa',mobs:{},boss:{},npc:[{traderId:'cache-shop',x:0,y:0},{keeperId:'cache-keeper',x:0,y:0},{hunterId:'cache-hunter',x:0,y:0}]});
 const inventory=inventoryHandler({authenticate:async()=>({id:account})},pool);
 const shop=new ShopService(pool,{loadMap}),storage=new StorageService(pool,{loadMap}),capsule=new CapsuleService(pool);
 const hunter=new HunterService(pool,{loadMap,random:()=>0});
 return {
  inventory:async()=>{
   const req=Object.assign(Readable.from([]),{method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}});
   const reply=await inventory(req,'/api/v1/characters/'+hero+'/inventory');
   if(reply.status!==200)throw Error(JSON.stringify(reply.body));
   return reply.body;
  },
  shop:()=>shop.read(account,hero,'cache-shop'),
  storage:()=>storage.read(account,hero,'cache-keeper'),
  capsule:()=>capsule.read(account,hero),
  market:()=>marketView(pool,account,hero),
  profile:()=>publicCharacterProfile(pool,hero),
  smith:()=>listBagUpgrades(pool,{accountId:account,characterId:hero}),
  quality:()=>listBagUpgrades(pool,{accountId:account,characterId:hero,kind:'quality'}),
  hunter:()=>hunter.read(account,hero,'cache-hunter')
 };
}

// Liczy zapytania; „content” to odczyty treści gry, „catalog” to te, które zwróciły dużą część katalogu
// (łowca czyta osobno wszystkich wrogów, co nie jest katalogiem przedmiotów).
export function countingPool(pool,log){
 const wrap=query=>async(sql,values)=>{const result=await query(sql,values);log.push({sql:String(sql),values,rows:result.rows?.length??0});return result;};
 return {query:wrap(pool.query.bind(pool)),connect:async()=>{const c=await pool.connect();return {query:wrap(c.query.bind(c)),release:()=>c.release()};}};
}
export const contentQueries=log=>log.filter(q=>/content_definitions|content_revisions/.test(q.sql));
export const catalogReads=log=>contentQueries(log).filter(q=>q.rows>50&&!q.values?.includes('enemy'));
