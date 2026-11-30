import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {auditPersistedItems,auditPersistedIdentities} from '../src/content/studio-runtime-compatibility.mjs';
test('runtime compatibility SQL recognizes both equipment sets and missing content',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  // Isolate the audit fixtures from unrelated integration-test characters.
  await c.query('CREATE TEMP TABLE inventory_items(definition_id text,quality_id text,quantity bigint,equipment_slot text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE market_offers(definition_id text,quality_id text,quantity bigint,status text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_mail(attachment jsonb,claimed_at timestamptz) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_techniques(technique_id text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE characters(race_id text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_quest_progress(quest_id text) ON COMMIT DROP');
  const revision=randomUUID();
  await c.query("INSERT INTO content_definitions VALUES($1,'item','weapon',$2),($1,'race','saiyan','{}'),($1,'technique','beam','{}'),($1,'quest','journey','{}')",[revision,JSON.stringify({slot:'bron',stackable:false,qualityIds:['common']})]);
  await c.query("INSERT INTO inventory_items VALUES('weapon','common',1,'main:bron'),('weapon','common',1,'pvp:bron')");
  await c.query("INSERT INTO characters VALUES('saiyan')");
  await c.query("INSERT INTO character_techniques VALUES('beam')");
  await c.query("INSERT INTO character_quest_progress VALUES('journey')");
  assert.deepEqual(await auditPersistedItems(c,revision),{ok:true,issues:[]});
  assert.deepEqual(await auditPersistedIdentities(c,revision),{ok:true,issues:[]});
  await c.query("INSERT INTO inventory_items VALUES('weapon','common',1,'pvp:pas')");
  await c.query("INSERT INTO market_offers VALUES('weapon','rare',1,'open'),('missing','common',1,'sold')");
  await c.query("INSERT INTO character_mail VALUES($1,NULL),($2,now())",[JSON.stringify({definitionId:'weapon',qualityId:'common',quantity:0}),JSON.stringify({definitionId:'missing',qualityId:'common',quantity:1})]);
  await c.query("INSERT INTO character_techniques VALUES('missing-beam')");
  const items=await auditPersistedItems(c,revision);
  assert.equal(items.ok,false);
  assert.deepEqual(items.issues.map(i=>i.reason).sort(),['invalid_equipment_slot','invalid_quantity','missing_quality']);
  assert.deepEqual((await auditPersistedIdentities(c,revision)).issues,[{kind:'technique',definition_id:'missing-beam',affected:'1'}]);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
