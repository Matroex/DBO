// [L40] Serwer podaje, jak długo podgląd nagrody jest ważny: do pierwszej zmiany, która przyjdzie bez żądania gracza.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
test('the preview stays valid only until the next effect, guild premium, transformation, meditation minute or Polish midnight',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const account=await auth.register('pv_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:'Pv '+suffix,raceId:'saiyan'});
  const service=new TrainingService(pool,{loadModifiers:async()=>({})});
  const validFor=async()=>(await service.preview(account.id,hero.id,'ki',1)).validForMs;
  const near=(ms,seconds)=>assert.ok(ms>(seconds-5)*1000&&ms<=seconds*1000,ms+' ms, oczekiwane ok. '+seconds+' s');
  const {rows:[{s:midnight}]}=await pool.query("SELECT EXTRACT(EPOCH FROM (date_trunc('day',now() AT TIME ZONE 'Europe/Warsaw')+interval '1 day') AT TIME ZONE 'Europe/Warsaw'-now())::float8 AS s");
  assert.ok(await validFor()<=midnight*1000);

  // Każdy kolejny przypadek wygasa wcześniej od poprzedniego.
  await pool.query("INSERT INTO character_shop_effects(character_id,item_id,starts_at,ends_at) VALUES($1,'kadzidlo',now()-interval '1 minute',now()+interval '50 seconds')",[hero.id]);
  near(await validFor(),Math.min(50,midnight));
  await pool.query("INSERT INTO character_shop_effects(character_id,item_id,starts_at,ends_at) VALUES($1,'kadzidlo',now()+interval '40 seconds',now()+interval '1 hour')",[hero.id]);
  near(await validFor(),Math.min(40,midnight));
  const {rows:[guild]}=await pool.query("INSERT INTO guilds(name,tag,leader_id,premium_from,premium_until) VALUES($1,$2,$3,now()-interval '1 minute',now()+interval '30 seconds') RETURNING id",['Pv '+suffix,suffix.slice(-4).toUpperCase(),hero.id]);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild.id,hero.id]);
  near(await validFor(),Math.min(30,midnight));
  await pool.query("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,'kaioken',now()+interval '20 seconds')",[hero.id]);
  near(await validFor(),Math.min(20,midnight));
  // Medytacja 55,5 s po starcie: za ok. 4,5 s minie pierwsza minuta i duch może dać bonus.
  await pool.query("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) SELECT $1,id,'spirit',now()-interval '55 seconds',now()+interval '245 seconds','active','{\"processed\":0}' FROM content_revisions WHERE status='published'",[hero.id]);
  assert.ok(await validFor()<=5000);
 }finally{await pool.end();}
});
