import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import pg from 'pg';

const sql=await readFile(new URL('../migrations/220_revert_speed_dodge.sql',import.meta.url),'utf8');

// Cała próba w jednej wycofywanej transakcji, więc wspólna baza CI zostaje bez zmian.
test('220: unik wraca z wartościami właściciela sprzed 213, reszta reguł zostaje',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 const published=async()=>(await c.query("SELECT d.revision_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='hit'")).rows[0];
 // Nowa opublikowana rewizja z podanymi regułami trafienia, tak jak publikuje je kreator.
 const publish=async hit=>{
  const {revision_id:old}=await published();
  const {rows:[{id}]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old]);
  await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2',[id,old]);
  await c.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='hit'",[id,hit]);
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[old]);
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);
 };
 try{
  await c.query('BEGIN');
  const base={normalCritPct:125,techniqueCritPct:200,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
  await publish({...base,dodgeThreshold:555,speedPerDodgePct:7});
  await publish({...base,speedDodgePct100:50,speedDodgePct200:75,speedDodgePct300:80,speedDodgePct400:85,speedDodgePct500:90,reductionCurveK:100});
  await c.query(sql);
  assert.deepEqual((await published()).data,{...base,dodgeThreshold:555,speedPerDodgePct:7});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
