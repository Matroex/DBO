import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

test('[46c] po migracji 223 opublikowane reguły mają tabelę uniku zamiast progu i dzielnika',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[{data}]}=await pool.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='hit'");
  assert.deepEqual([100,200,300,400,500].map(n=>data['speedDodgePct'+n]),[50,75,80,85,90]);
  assert.equal(data.dodgeThreshold??data.speedPerDodgePct,undefined);
 }finally{await pool.end();}
});
