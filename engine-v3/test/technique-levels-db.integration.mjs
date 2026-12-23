import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {loadOwnedTechniques,unlockQuestTechnique,validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
import {toForm,toData} from '../src/client/technique-form.mjs';
import {legacyTechniqueUpgrades} from '../src/character/technique-upgrade-rules.mjs';
import {publicCharacterProfile} from '../src/character/ranking-http.mjs';
import {techniqueUpgradeService} from '../src/character/technique-upgrade.mjs';
import {setTransformation} from '../src/character/transformation-state.mjs';
import {loadWorldSettings,saveWorldSettings} from '../src/battle/world-settings.mjs';
import {refreshWorldPlayer} from '../src/battle/world-player.mjs';
import {loadCombatLayoutMoves,saveCombatLayout} from '../src/battle/combat-layout.mjs';
const races=['saiyan','ziemianin','demon-mrozu','nameczanin','majin'];

test('[40a] poziomy z migracji, rasy techniki dla 5 ras i koszt w % maks. KI',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),added=['namek-test','majin-form-test'];
 const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
 // Treść tylko na czas testu, w opublikowanej rewizji jednorazowej bazy.
 const content=async sql=>{const c=await pool.connect();try{await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');await sql(c);await c.query('COMMIT');}finally{c.release();}};
 try{
  const data=async id=>(await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=$2",[rev.id,id])).rows[0].data;
  const fala=await data('fala_uderzeniowa'),cannon=await data('dzialo_ki');
  assert.equal(fala.levels.length,5);
  for(const l of fala.levels)assert.deepEqual([l.costKi,l.baseDamage,l.cooldownMs,l.cooldownRounds,l.shots],[100,500,20000,undefined,undefined]);
  assert.deepEqual(cannon.levels.map(l=>[l.costKi,l.baseDamage,l.shots,l.cooldownMs,l.cooldownRounds]),[[100,100,1,15000,15],[300,200,2,15000,15],[500,500,3,15000,15],[1000,1000,4,15000,15],[5000,1500,7,15000,15]]);
  assert.deepEqual([cannon.races,cannon.singleTarget,cannon.kiAttackFactor],[['demon-mrozu'],true,0.5]);
  // Otwarcie w kreatorze i zapis bez zmian nie rusza wartości; po zapisie formularz wygląda tak samo.
  for(const before of [fala,cannon,await data('kaioken')]){
   const form=toForm(before,legacyTechniqueUpgrades),after=validateTechniqueDefinition(toData(form),before.id);
   assert.deepEqual(toForm(after,legacyTechniqueUpgrades),form,before.id);
   for(const key of ['levels','races','cost','baseDamage','singleTarget','kiAttackFactor','formId','kind'])assert.deepEqual(after[key],before[key],before.id+' '+key);
  }

  const namek={id:'namek-test',name:'Namek',cost:0,baseDamage:10,races:['nameczanin'],levels:Array.from({length:5},()=>({costKiPct:50,baseDamage:10,cooldownMs:1000,durationRounds:1})),
   upgrades:[{to:2,gold:0,kiStat:0,level:'G5'}]};
  const form={id:'majin-form-test',name:'Majin',cost:0,baseDamage:0,races:['majin'],kind:'transformation',formId:'mystic',levels:Array.from({length:5},()=>({costKi:1,costHpPct:1,statMultiplier:2,damagePct:1,durationMinutes:60,durationRounds:1,cooldownRounds:0,backlashMultiplier:1}))};
  await content(async c=>{for(const d of [namek,form])await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'technique',$2,$3::jsonb)",[rev.id,d.id,JSON.stringify(d)]);});

  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['lv_'+randomUUID()]);
  for(const [slot,raceId] of races.entries()){
   const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,$3,$4,10,0,$5) RETURNING id",[account.id,'Lv '+randomUUID().slice(0,8),raceId,slot,rev.id]);
   const unlock=id=>unlockQuestTechnique(pool,{characterId:hero.id,revisionId:rev.id,techniqueId:id,amount:1});
   assert.equal((await unlock('fala_uderzeniowa')).unlocked,true,raceId);
   assert.equal((await unlock('namek-test')).unlocked,raceId==='nameczanin',raceId);
   assert.equal((await unlock('dzialo_ki')).unlocked,raceId==='demon-mrozu',raceId);
   assert.equal((await unlock('majin-form-test')).unlocked,raceId==='majin',raceId);
   // Cudzej rasy nie da się użyć, nawet gdy wiersz już jest w bazie.
   await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) SELECT $1,x,1 FROM unnest($2::text[]) x ON CONFLICT DO NOTHING",[hero.id,added]);
   const owned=(await loadOwnedTechniques(pool,hero.id,rev.id,{all:true})).map(t=>t.id);
   assert.equal(owned.includes('namek-test'),raceId==='nameczanin',raceId);
   assert.equal(owned.includes('majin-form-test'),raceId==='majin',raceId);
   const activate=()=>setTransformation(pool,account.id,hero.id,{techniqueId:'majin-form-test',action:'activate'});
   if(raceId==='majin')assert.equal((await activate()).activeId,'mystic');else await assert.rejects(activate(),/technique_locked/);
   const settings={...await loadWorldSettings(pool,hero.id),waveEnabled:true,techniqueId:'namek-test'};
   const state={hero:{hp:1,ki:0,techniqueId:'namek-test'}};
   await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:rev.id});
   if(raceId==='nameczanin'){
    await saveWorldSettings(pool,hero.id,settings);
    assert.equal(state.hero.waveDefinition.cost,Math.round(state.hero.maxKi*0.5));
    const view=await techniqueUpgradeService(pool,account.id,hero.id);
    assert.equal(view.techniques.find(t=>t.id==='namek-test').upgrade.reason,'rebirth_required');
   }else{
    await assert.rejects(saveWorldSettings(pool,hero.id,settings),/technique_locked/);
    assert.equal(state.hero.waveDefinition,null);
   }
   if(raceId==='majin'){
    // GM odbiera rasie technikę, która już leży w układzie: walka i zapis działają dalej, tylko nowej nie wstawisz.
    const limit=list=>content(c=>c.query("UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='technique' AND definition_id='namek-test'",[rev.id,JSON.stringify({...namek,races:list})]));
    const layout=(...slots)=>Array.from({length:21},(_,i)=>slots.includes(i)?'tech:namek-test':null);
    const save=moves=>saveCombatLayout(pool,hero.id,rev.id,'pvp',moves);
    await limit(['majin']);
    await save(layout(0,20));
    await limit(namek.races);
    assert.deepEqual((await loadCombatLayoutMoves(pool,hero.id,rev.id,'pvp')).filter(m=>m.kind!=='normal'),[]);
    await save(layout(0,20));
    await save(layout(20));
    await assert.rejects(save(layout(0,20)),/technique_locked/);
    // Profil: tylko techniki swojej rasy, a przemiana z formId, żeby miała grafikę wyglądu.
    const {profile}=await publicCharacterProfile(pool,hero.id);
    assert.equal(profile.techniques.find(t=>t.id==='majin-form-test').formId,'mystic');
    assert.equal(profile.techniques.some(t=>t.id==='namek-test'),false);
   }
  }
 }finally{
  await content(c=>c.query("DELETE FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=ANY($2::text[])",[rev.id,added]));
  await pool.end();
 }
});
