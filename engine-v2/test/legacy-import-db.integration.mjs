import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {importLegacyTestAccount} from '../tools/import-legacy-test-account.mjs';
test('disposable legacy import persists once, preserves exact wallet and rolls back conflicts',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),login='import_'+randomUUID().slice(0,8);
  const account=await auth.register(login,'test-password');
  const legacyId=randomUUID(),character={id:legacyId,name:'Imported',race:'Saiyan',level:15,stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}};
  const save={dboidle_inventory_v1_:JSON.stringify(['dragon-ball-dust','dragon-ball-dust']),dboidle_inventory_positions_v1_:JSON.stringify({items:['dragon-ball-dust','dragon-ball-dust'],positions:[{page:1,cell:3},null]}),dboidle_gold_v1_:'99999999999999999999',dboidle_spiritual_v1_:JSON.stringify({level:2,points:1.5,bonuses:{stats:1},session:null,log:['LV 2: Wszystkie statystyki +1']}),dboidle_smith_exp_v1_:'100',dboidle_skills_v1_:JSON.stringify({medytacja:1,ogluszenie:1,kowalstwo:1}),dboidle_technique_quest_unlock_v1_:JSON.stringify({fala_uderzeniowa:true}),dboidle_techniques_v1_:JSON.stringify({fala_uderzeniowa:2}),dboidle_combat_layout_v1_:JSON.stringify({story:['tech:fala_uderzeniowa','skill:ogluszenie',...Array(19).fill(null)]})};
  const bundle={format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'old',characters:[{character,save}]}]};
  const input={bundle,legacyLogin:'old',accountId:account.id};
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:1,replayed:0});
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:0,replayed:1});
  const {rows:[hero]}=await pool.query('SELECT id FROM characters WHERE account_id=$1',[account.id]);
  const {rows:[wallet]}=await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
  assert.equal(wallet.balance,'99999999999999999999');
  const {rows:items}=await pool.query('SELECT definition_id,quality_id,quantity,bag_slot FROM inventory_items WHERE character_id=$1',[hero.id]);
  assert.deepEqual(items,[{definition_id:'dragon-ball-dust',quality_id:'common',quantity:'2',bag_slot:63}]);
  assert.equal((await pool.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[hero.id])).rows[0].experience,100);
  assert.equal((await pool.query('SELECT * FROM character_skills WHERE character_id=$1',[hero.id])).rowCount,3);
  assert.equal((await pool.query('SELECT level FROM character_techniques WHERE character_id=$1',[hero.id])).rows[0].level,2);
  assert.equal((await pool.query('SELECT moves FROM character_combat_layouts WHERE character_id=$1',[hero.id])).rows[0].moves[0],'tech:fala_uderzeniowa');
  const {rows:[spirit]}=await pool.query('SELECT level,points,bonuses FROM character_spirit_progress WHERE character_id=$1',[hero.id]);
  assert.deepEqual(spirit,{level:2,points:'1.50',bonuses:{stats:1}});
  assert.deepEqual((await pool.query('SELECT entries FROM legacy_test_spirit_history WHERE character_id=$1',[hero.id])).rows[0].entries,['LV 2: Wszystkie statystyki +1']);
  const changed=structuredClone(bundle);changed.accounts[0].characters[0].save.dboidle_gold_v1_='100';
  await assert.rejects(importLegacyTestAccount(pool,{...input,bundle:changed}),/legacy_import_conflict/);
  assert.equal((await pool.query('SELECT id FROM characters WHERE account_id=$1',[account.id])).rowCount,1);
 }finally{await pool.end();}
});
