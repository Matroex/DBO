import {tournamentCategories} from '../src/battle/tournament-rules.mjs';
import {usableReferenceIssues,validateUsableRules} from '../src/content/usable-rules.mjs';
import {defaultItemQuality} from '../src/content/item-definition.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {isDeferredQuestItem} from '../src/content/deferred-quest-items.mjs';

test('published loot and quest reward catalogs reference existing items',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows}=await pool.query("SELECT d.kind,d.definition_id AS id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published'");
  const items=new Map(rows.filter(d=>d.kind==='item').map(d=>[d.id,d.data]));
  const missing=[];
  // Wpisy „particle:<id>” w łupach to cząsteczki (liczniki), a nie przedmioty.
  const particles=new Set((rows.find(d=>d.kind==='combat_rules'&&d.id==='particles')?.data.particles??[]).map(p=>'particle:'+p.id));
  const check=(owner,id)=>{if(typeof id!=='string'||!(items.has(id)||particles.has(id)))missing.push(owner+' -> '+String(id));};
  for(const d of rows){
   if(d.kind==='combat_rules'&&d.id==='usable_items')for(const issue of usableReferenceIssues(validateUsableRules(d.data),items))missing.push(d.id+' -> '+issue.target+' ('+issue.code+')');
   if(d.kind==='loot_table')for(const drop of d.data.rows??d.data.entries??[])check(d.id,drop.itemId);
   if(d.kind==='enemy')for(const drop of d.data.drops??[])check(d.id,drop.itemId);
   if(d.kind==='pickup')check(d.id,d.data.itemId);
   if(d.kind==='quest')for(const [i,s] of (d.data.steps??[]).entries()){
    // The final fisherman step intentionally references unreleased content.
    const deferredHeirloom=isDeferredQuestItem(d.id,i,s.target);
    if(['item','white-belt'].includes(s.requirement)&&!deferredHeirloom)check(d.id+':'+i,s.target);
    for(const r of s.additionalItems??[])check(d.id+':'+i,r.itemId);
    for(const r of s.rewards??[{type:s.rewardType,item:s.rewardItem}])if(r.type==='item')check(d.id+':'+i,r.item);
   }
   if(d.kind==='recipe'&&d.id==='smith-crafting')for(const [id,r] of Object.entries(d.data)){
    for(const m of r.materials??[])check(id,m.id);
    for(const output of r.outputs??[])check(id,output);
   }
   if(d.kind==='recipe'&&d.id==='equipment-upgrades')for(const kind of ['upgradeRecipes','evolutions'])for(const [key,r] of Object.entries(d.data[kind]??{})){
    check(key,key.split(':')[1]);if(r.target)check(key,r.target);
    for(const m of r.materials??[])check(key,m.id);
   }
   if(d.kind==='quality_rules')for(const r of d.data.recipes??[])for(const m of r.materials??[])check(d.id,m.id);
  }
  assert.deepEqual([...new Set(missing)].sort(),[],'Missing catalog item references');
 }finally{await pool.end();}
});

test('published tournament prizes are valid catalog items for all categories',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  for(const {chest} of Object.values(tournamentCategories)){
   const {rows:[row]}=await pool.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=$1",[chest]);
   assert.ok(row,chest);assert.equal(defaultItemQuality(row.data),'common');assert.equal(row.data.stackable,true);
  }
 }finally{await pool.end();}
});
