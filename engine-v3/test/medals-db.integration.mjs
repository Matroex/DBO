import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {addMedalProgress,characterMedals,medalBonusTotals,resetMedalCache} from '../src/character/medals.mjs';
import {characterInbox} from '../src/character/mail.mjs';
import {validateMedalRules,defaultMedals} from '../src/character/medal-rules.mjs';
test('default medals validate and bad definitions are rejected',()=>{
 assert.equal(defaultMedals.length,20);validateMedalRules({medals:defaultMedals});
 assert.throws(()=>validateMedalRules({medals:[{...defaultMedals[0],metric:'nope'}]}),/invalid_content_definition/);
 assert.throws(()=>validateMedalRules({medals:[{...defaultMedals[0],tiers:defaultMedals[0].tiers.slice(1)}]}),/invalid_content_definition/);
 assert.throws(()=>validateMedalRules({medals:[defaultMedals[0],defaultMedals[0]]}),/invalid_content_definition/);
 assert.throws(()=>validateMedalRules({medals:[{...defaultMedals[0],tiers:defaultMedals[0].tiers.map(t=>({...t,image:'../x.png'}))}]}),/invalid_content_definition/);
});
test('medal tiers are earned once, reported by mail and give bonuses',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('medal_p_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Medal '+suffix,raceId:'saiyan'});
  const {rows:[def]}=await pool.query("SELECT d.revision_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='medals'");
  assert.ok(def,'migration publishes the medals definition');
  const data=structuredClone(def.data);
  const kills=data.medals.find(m=>m.id==='pogromca-potworow');kills.tiers=kills.tiers.map((t,i)=>({...t,required:[2,3,4,5,6][i],value:[1,2,3,4,5][i]}));
  kills.tiers[0].image='assets/custom/test.png';
  const patient=data.medals.find(m=>m.id==='cierpliwy');patient.tiers=patient.tiers.map((t,i)=>({...t,required:[1,2,3,4,5][i]}));
  const c=await pool.connect();try{await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');await c.query("UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='medals'",[def.revision_id,JSON.stringify(data)]);await c.query('COMMIT');}finally{c.release();}
  resetMedalCache();
  await addMedalProgress(pool,hero.id,'kills');
  assert.deepEqual(await characterMedals(pool,hero.id),[]);
  await addMedalProgress(pool,hero.id,'kills');
  let owned=await characterMedals(pool,hero.id);
  assert.equal(owned.length,1);assert.equal(owned[0].tier,1);assert.equal(owned[0].tierName,'Brąz');assert.match(owned[0].bonus,/\+1% do obrażeń PvM/);
  await addMedalProgress(pool,hero.id,'kills');
  owned=await characterMedals(pool,hero.id);assert.equal(owned[0].tier,2);assert.equal((await medalBonusTotals(pool,hero.id)).pvmAttackPct,2);
  // Godziny treningu: licznik trzyma minuty, wymaganie jest w godzinach.
  await addMedalProgress(pool,hero.id,'train_hours',59);
  assert.equal((await characterMedals(pool,hero.id)).length,1);
  await addMedalProgress(pool,hero.id,'train_hours',1);
  assert.equal((await characterMedals(pool,hero.id)).length,2);
  // Weteran (domyślne progi 100/500/1000): 1000 bossów to od razu stopień 3 i jeden raport.
  await addMedalProgress(pool,hero.id,'bosses',1000);
  const reports=await characterInbox(pool,player.id,hero.id,1,'report');
  assert.equal(reports.total,'4');assert.match(reports.messages.map(m=>m.subject).join('|'),/Zdobyłeś medal: Pogromca Potworów/);
  await assert.rejects(addMedalProgress(pool,hero.id,'nonsense'),/invalid_medal_metric/);
  await addMedalProgress(pool,hero.id,'kills',0);await addMedalProgress(pool,hero.id,'kills',-5);
  assert.equal((await characterMedals(pool,hero.id)).find(m=>m.id==='pogromca-potworow').tier,2);
 }finally{await pool.end();}
});
