import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {createHash} from 'node:crypto';
import {databaseReady} from '../src/readiness.mjs';
import {onlineWorldReady} from '../src/online-runtime.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';

test('a real pg_dump and pg_restore preserve online player state, roles, world and uploaded assets',{timeout:60000},async()=>{
 assert.ok(process.env.DATABASE_URL&&process.env.RESTORED_DATABASE_URL,'Both isolated CI URLs are required');
 const source=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const restored=new pg.Pool({connectionString:process.env.RESTORED_DATABASE_URL});
 try{
  const name=async p=>(await p.query('SELECT current_database() AS name')).rows[0].name;
  assert.equal(await name(source),'dboidle_online_lab');
  assert.equal(await name(restored),'dboidle_restore_lab');
  assert.equal(await databaseReady(restored),true);
  assert.equal(await onlineWorldReady(restored),true);
  // Compare full rows in the small disposable fixture, including hashes and binary assets,
  // but emit only digests/counts, never credentials, session hashes or other row contents.
  const tables=['schema_migrations','accounts','account_roles','sessions','characters','character_stats','wallets','inventory_items','character_world_location','character_quest_progress','content_revisions','world_editor_revisions','world_editor_head','world_editor_publications','world_editor_publication_head','world_geometry_approvals','custom_game_assets','character_avatars','admin_audit'];
  async function digest(pool,table){
   const {rows:[r]}=await pool.query(`SELECT count(*)::int AS count,md5(COALESCE(string_agg(to_jsonb(t)::text,chr(10) ORDER BY to_jsonb(t)::text COLLATE "C"),'')) AS digest FROM ${table} t`);
   return r;
  }
  for(const table of tables)assert.deepEqual(await digest(restored,table),await digest(source,table),table);
  const {rows:[asset]}=await restored.query("SELECT sha256,bytes FROM custom_game_assets WHERE name='Recovery fixture'");
  assert.ok(asset);assert.equal(createHash('sha256').update(asset.bytes).digest('hex'),asset.sha256);
  // Only after equality checks: prove the restored account and player data can be used.
  const auth=new AuthService(restored),characters=new CharacterService(restored);
  const token=await auth.login('online_admin','private-test-only');assert.ok(token);
  const admin=await auth.authenticate(token);assert.ok(admin.roles.includes('admin'));
  const tokens=await Promise.all(['online_player_1','online_player_2'].map(login=>auth.login(login,'private-test-only')));
  assert.ok(tokens.every(Boolean));
  const [a,b]=await Promise.all(tokens.map(t=>auth.authenticate(t)));
  const [own,other]=await Promise.all([characters.list(a.id),characters.list(b.id)]);
  assert.equal(own.length,1);assert.equal(other.length,1);
  assert.ok(await characters.get(a.id,own[0].id));
  assert.equal(await characters.get(a.id,other[0].id),null);
 }finally{await Promise.all([source.end(),restored.end()]);}
});
