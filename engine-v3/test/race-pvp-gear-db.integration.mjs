import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {equipItem} from '../src/inventory/equipment.mjs';
import {validateItemDefinition} from '../src/content/item-definition.mjs';
import {validateChestRules} from '../src/content/chest-rules.mjs';
import {validateShopRules} from '../src/content/shop-rules.mjs';

const races=['nameczanin','majin','demon-mrozu'],levels=[1,100,200,300,400,500],slots=['zbroja','rekawice','pas','opaska'];
const migration=await readFile(new URL('../migrations/227_race_pvp_gear.sql',import.meta.url),'utf8');

test('racial PvP gear: copies of the Saiyan pieces, own race only, next to Saiyan in chests and shops',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const published=async()=>{
   const {rows:[r]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
   const {rows}=await pool.query("SELECT kind,definition_id,data FROM content_definitions WHERE revision_id=$1 AND (kind='item' OR definition_id IN('chest_rules','shops'))",[r.id]);
   return {revisionId:r.id,get:(kind,id)=>rows.find(x=>x.kind===kind&&x.definition_id===id)?.data};
  };
  // Szkic właściciela ze strojem Saiyan w sklepie: migracja dopisuje rasy także w nim.
  const {rows:[draft]}=await pool.query("INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE status='published' RETURNING id");
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,d.kind,d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published'",[draft.id]);
  await pool.query(`UPDATE content_definitions SET data=jsonb_set(data,'{traders}',(data->'traders')||'[{"id":"stroje","name":"Stroje","greeting":"","stock":[{"itemId":"pvp-saiyan-1-pas","price":777}]}]')
   WHERE revision_id=$1 AND definition_id='shops'`,[draft.id]);
  await pool.query(migration);
  const content=await published();

  for(const race of races)for(const level of levels)for(const slot of slots){
   const id=`pvp-${race}-${level}-${slot}`,item=content.get('item',id),saiyan=content.get('item',`pvp-saiyan-${level}-${slot}`);
   validateItemDefinition(item);
   assert.deepEqual(item,{...saiyan,name:item.name,requiredRace:race,image:`assets/items/${id}.png`});
   assert.notEqual(item.name,saiyan.name);
   const png=await readFile(new URL('../../assets/items/'+id+'.png',import.meta.url));
   assert.equal(png[25],6,id+' has no alpha channel');
  }

  const chests=content.get('combat_rules','chest_rules');validateChestRules(chests);
  let seen=0;
  for(const {pool:rows} of [...chests.chests,...chests.bossChests??[]])for(const row of rows.filter(r=>r.itemId.startsWith('pvp-saiyan-'))){
   for(const race of races)assert.deepEqual(rows.filter(r=>r.itemId===row.itemId.replace('saiyan',race)),[{...row,itemId:row.itemId.replace('saiyan',race)}]);
   seen++;
  }
  assert.ok(seen>=4);
  const {rows:[{data:shops}]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND definition_id='shops'",[draft.id]);
  validateShopRules(shops);
  assert.deepEqual(shops.traders.at(-1).stock,['saiyan',...[...races].sort()].map(race=>({itemId:`pvp-${race}-1-pas`,price:777})));

  for(const [n,race] of races.entries()){
   const account=(await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['strj_'+randomUUID()])).rows[0].id;
   const character=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,$3,0,500) RETURNING id",[account,'Str'+randomUUID().slice(0,8),race])).rows[0].id;
   const equip=async(definitionId,bag,slot)=>{
    const itemId=(await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'common',1,$3) RETURNING id",[character,definitionId,bag])).rows[0].id;
    const c=await pool.connect();
    try{await c.query('BEGIN');await equipItem(c,{characterId:character,itemId,revisionId:content.revisionId,set:'pvp',slot});await c.query('COMMIT');}
    catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
   };
   for(const [i,slot] of slots.entries())await equip(`pvp-${race}-500-${slot}`,i,slot);
   for(const other of ['saiyan',...races.filter((_,i)=>i!==n)])await assert.rejects(equip(`pvp-${other}-1-zbroja`,10+other.length,'zbroja'),/Required race/);
  }
 }finally{await pool.end();}
});
