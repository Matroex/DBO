import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {grantExperience} from '../src/character/progression.mjs';
import {RebirthService} from '../src/character/rebirth.mjs';
import {loadPlayerState} from '../src/battle/player-snapshot.mjs';
import {publicCharacterProfile} from '../src/character/ranking-http.mjs';

test('[T-008] odrodzenie: wyłączone nic nie zmienia, włączone działa raz',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 t.after(()=>pool.end());
 const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool),service=new RebirthService(pool);
 const player=await auth.register('rb_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Rb '+suffix,raceId:'saiyan'});
 let {rows:[{id:revision}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
 const one=async(sql,args)=>(await pool.query(sql,args)).rows[0];
 const stat=async key=>Number((await one('SELECT value FROM character_stats WHERE character_id=$1 AND stat_id=$2',[hero.id,key])).value);
 const grant=async amount=>{
  const c=await pool.connect();
  try{await c.query('BEGIN');const out=await grantExperience(c,hero.id,revision,BigInt(amount),()=>0.999999);await c.query('COMMIT');return out;}finally{c.release();}
 };
 const level=()=>one('SELECT level,experience::text AS experience FROM characters WHERE id=$1',[hero.id]);
 await pool.query("UPDATE character_stats SET value=1000010 WHERE character_id=$1 AND stat_id='strength'",[hero.id]);
 await pool.query('UPDATE characters SET level=200,experience=0 WHERE id=$1',[hero.id]);

 // Wyłączone (stan po migracji): brak strony, brak kary EXP i presji.
 assert.deepEqual(await service.read(player.id,hero.id),{enabled:false});
 await assert.rejects(service.rebirth(player.id,hero.id,0),/rebirth_disabled/);
 await grant(1000);
 assert.deepEqual(await level(),{level:200,experience:'1000'});
 await pool.query('UPDATE characters SET level=230 WHERE id=$1',[hero.id]);
 const {snapshot:off}=await loadPlayerState(pool,hero.id,revision,{mode:'pvm',pve:true});
 assert.equal(off.pressurePct,undefined);assert.equal(off.rebirth,undefined);
 assert.equal((await publicCharacterProfile(pool,hero.id)).profile.rebirths,undefined);

 // Włączenie jak w grze: nowa opublikowana rewizja (odczyty są zapamiętane pod id rewizji).
 const admin=await pool.connect();
 try{
  await admin.query('BEGIN');
  const {rows:[{id}]}=await admin.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[revision]);
  await admin.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[revision,id]);
  await admin.query("UPDATE content_definitions SET data=data||'{\"enabled\":true}'::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='rebirth'",[id]);
  await admin.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[revision]);
  await admin.query("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);
  await admin.query('COMMIT');revision=id;
 }finally{admin.release();}

 // Ściana: na 230 (30 ponad) zostaje 0,8% EXP; presja 20% tylko przy walce z mobami.
 await pool.query('UPDATE characters SET experience=0 WHERE id=$1',[hero.id]);
 await grant(100000);
 assert.equal((await level()).experience,'800');
 const {snapshot:on}=await loadPlayerState(pool,hero.id,revision,{mode:'pvm',pve:true}),{snapshot:pvp}=await loadPlayerState(pool,hero.id,revision,{mode:'pvp'});
 assert.equal(on.pressurePct,20);assert.equal(pvp.pressurePct,undefined);
 assert.ok(on.attributes.strength<pvp.attributes.strength);

 // Liczniki z wyzwalaczy.
 await pool.query('INSERT INTO character_power_tower(character_id) VALUES($1)',[hero.id]);
 for(const floor of [7,0,5])await pool.query('UPDATE character_power_tower SET floor=$2 WHERE character_id=$1',[hero.id,floor]);
 const item=randomUUID();
 await pool.query("INSERT INTO inventory_items(id,character_id,definition_id,quantity,upgrade_level,quality_id) VALUES($1,$2,'kij',1,8,'common')",[item,hero.id]);
 for(const to of [9,8,9])await pool.query('UPDATE inventory_items SET upgrade_level=$2 WHERE id=$1',[item,to]);

 const before=await service.read(player.id,hero.id),value=id=>before.categories.find(c=>c.id===id).value;
 assert.equal(value('towerFloors'),12);assert.equal(value('plus9'),1);assert.equal(value('overLevel'),30);
 assert.equal(before.canRebirth,true);

 // Dwa kliknięcia naraz: oba czekają na blokadę postaci, przechodzi jedno.
 const holder=await pool.connect();
 let results;
 try{
  await holder.query('BEGIN');await holder.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[hero.id]);
  const both=Promise.allSettled([service.rebirth(player.id,hero.id,0),service.rebirth(player.id,hero.id,0)]);
  await new Promise(done=>setTimeout(done,300));
  await holder.query('COMMIT');results=await both;
 }finally{holder.release();}
 assert.deepEqual(results.map(r=>r.status).sort(),['fulfilled','rejected']);
 assert.equal(results.find(r=>r.status==='rejected').reason.message,'rebirth_conflict');
 assert.deepEqual(await level(),{level:1,experience:'0'});
 assert.equal(await stat('strength'),before.stats.after.strength);
 assert.ok(before.stats.after.strength<1000010*0.26);
 assert.equal((await one('SELECT count(*)::int AS n FROM character_rebirths WHERE character_id=$1',[hero.id])).n,1);

 const after=await service.read(player.id,hero.id);
 assert.equal(after.count,1);assert.equal(after.wall,400);assert.ok(after.points>0);assert.equal(after.canRebirth,false);
 // Liczniki liczą od poprzedniego odrodzenia.
 assert.equal(after.categories.find(c=>c.id==='towerFloors').value,0);
 await assert.rejects(service.rebirth(player.id,hero.id,1),/rebirth_locked/);
 assert.equal((await publicCharacterProfile(pool,hero.id)).profile.rebirths,1);
 // +50% EXP (i ułamek z bonusu „Poziom ponad ścianę”).
 await grant(100);
 assert.ok(['150','155'].includes((await level()).experience));
});
