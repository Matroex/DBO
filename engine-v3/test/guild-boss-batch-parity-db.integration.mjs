// Zbiorcze odczyty składu gildii dają to samo, co odczyty i rozliczenia po kolei.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {settleSpiritJob,settleSpiritJobs} from '../src/character/spirit-session.mjs';
import {loadSpiritModifiers,spiritModifiersLoader} from '../src/character/spirit-modifiers.mjs';
import {loadPlayerSnapshot,loadPlayerSnapshots} from '../src/battle/player-snapshot.mjs';

// Powtarzalne „losowanie”, żeby obie ścieżki dostały te same liczby w tej samej kolejności.
const seeded=()=>{let x=7;return ()=>(x=(x*48271)%2147483647)/2147483647;};

test('batched squad reads and spirit settlement match the one-by-one path, with the job rows locked before the bonuses are read',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const q=(text,values)=>pool.query(text,values);
 try{
  const old=(await q("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  // Druga rewizja z włączonymi odrodzeniami: sesje ducha mogą liczyć według różnych rewizji.
  const admin=await pool.connect();let revision;
  try{
   await admin.query('BEGIN');
   ({rows:[{id:revision}]}=await admin.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old]));
   await admin.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[old,revision]);
   await admin.query("UPDATE content_definitions SET data=data||'{\"enabled\":true}'::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='rebirth'",[revision]);
   await admin.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[old]);
   await admin.query("UPDATE content_revisions SET status='published' WHERE id=$1",[revision]);
   await admin.query('COMMIT');
  }finally{admin.release();}

  const guild=(await q('INSERT INTO guilds(name,level,buildings) VALUES($1,40,$2) RETURNING id',['Par'+randomUUID().slice(0,8),JSON.stringify({arena:5,school:4,education:4})])).rows[0].id;
  await q("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'quarters',2)",[guild]);
  const member=async()=>{
   const account=(await q('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['par_'+randomUUID(),'test'])).rows[0].id;
   const id=(await q("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,120) RETURNING id",[account,'Parity '+randomUUID().slice(0,8)])).rows[0].id;
   await q('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild,id]);
   return id;
  };
  const plain=await member(),rich=await member(),older=await member(),resting=await member();
  const sign=(await q("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id='znak-mistrza'",[revision])).rows[0].data;
  for(const id of [rich,older]){
   for(const [stat,value] of [['strength',1000],['endurance',800],['spiritualPointChancePct',7],['spiritualEarnChancePct',9]])
    await q('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[id,stat,value]);
   await q('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,upgrade_level,equipment_slot,attributes) VALUES($1,$2,$3,1,9,$4,$5::jsonb)',[id,'znak-mistrza',sign.qualityIds.at(-1),'main:'+sign.slot,'{}']);
   await q('INSERT INTO character_rebirth(character_id,count,points,bonuses,baselines) VALUES($1,2,0,$2,\'{}\')',[id,JSON.stringify({spirit:12,power:5})]);
  }
  const job=(id,revisionId)=>q("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) VALUES($1,$2,'spirit',now()-interval '90 minutes 30 seconds',now()+interval '29 minutes 30 seconds','active','{\"processed\":0}')",[id,revisionId]);
  await job(plain,revision);await job(rich,revision);await job(older,old);
  const ids=[plain,rich,older,resting].sort();

  const jobs=(await q("SELECT character_id,revision_id FROM training_jobs WHERE character_id=ANY($1::uuid[]) AND status='active' ORDER BY character_id",[ids])).rows;
  // Każde źródło widać w liczbach: edukacja gildii 40, statystyki 7 i 9, znak +1, odrodzenie 12 tylko w rewizji, która je włącza.
  const expected=new Map([
   [plain,{signChancePct:0,earnChancePct:40,extraPointChancePct:0}],
   [rich,{signChancePct:8,earnChancePct:61,extraPointChancePct:8}],
   [older,{signChancePct:8,earnChancePct:49,extraPointChancePct:8}],
  ]);
  const load=await spiritModifiersLoader(pool,ids);
  for(const j of jobs){
   assert.deepStrictEqual(await load(pool,j.character_id,j.revision_id),expected.get(j.character_id));
   assert.deepStrictEqual(await loadSpiritModifiers(pool,j.character_id,j.revision_id),expected.get(j.character_id));
   // Id z adresu może przyjść wielkimi literami (trasa ducha ma /i), a baza oddaje małe.
   assert.deepStrictEqual(await loadSpiritModifiers(pool,j.character_id.toUpperCase(),j.revision_id),expected.get(j.character_id));
  }

  for(const mode of ['pvm','pvp']){
   const options={mode,squad:true,pve:mode==='pvm'},one=[];
   for(const id of ids)one.push(await loadPlayerSnapshot(pool,id,revision,options));
   assert.deepStrictEqual(await loadPlayerSnapshots(pool,ids,revision,options),one);
  }
  await assert.rejects(loadPlayerSnapshots(pool,[rich,randomUUID()],revision),/Character missing/);

  // Oba rozliczenia w cofanej transakcji na tych samych danych.
  const settled=async(run,client)=>{
   await client.query('BEGIN');
   try{
    await run(client);
    const read=async sql=>(await client.query(sql,[ids])).rows;
    return {
     progress:await read('SELECT character_id,level,points,bonuses FROM character_spirit_progress WHERE character_id=ANY($1::uuid[]) ORDER BY character_id'),
     advances:await read('SELECT character_id,level,bonus_id FROM character_spirit_advancements WHERE character_id=ANY($1::uuid[]) ORDER BY character_id,level,bonus_id'),
     jobs:await read('SELECT character_id,status,parameters FROM training_jobs WHERE character_id=ANY($1::uuid[]) ORDER BY character_id'),
     medals:await read('SELECT character_id,metric,value FROM medal_counters WHERE character_id=ANY($1::uuid[]) ORDER BY character_id,metric')
    };
   }finally{await client.query('ROLLBACK');}
  };
  const client=await pool.connect(),other=await pool.connect();
  try{
   const before=await settled(async c=>{const random=seeded();for(const id of ids)await settleSpiritJob(c,id,{random});},client);
   assert.ok(before.advances.length,'the sessions advance, so the compared numbers mean something');
   // Druga sesja próbuje zablokować wiersze sesji w chwili odczytu bonusów (tak robi zmiana ekwipunku).
   let tried=0;
   const spy={query:async(text,values)=>{
    if(!tried&&String(text).includes('FROM characters c WHERE')){
     tried++;
     for(const j of jobs)await assert.rejects(other.query('SELECT 1 FROM training_jobs WHERE character_id=$1 FOR UPDATE NOWAIT',[j.character_id]),{code:'55P03'});
    }
    return client.query(text,values);
   }};
   const after=await settled(()=>settleSpiritJobs(spy,ids,{random:seeded()}),client);
   assert.equal(tried,1);
   assert.deepStrictEqual(after,before);
  }finally{client.release();other.release();}
 }finally{await pool.end();}
});
