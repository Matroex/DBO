import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {setStaffTitle} from '../src/character/staff-titles.mjs';
import {moderate} from '../src/character/moderation.mjs';
test('only the creator grants staff titles; Zeno is gm, the gods are chat moderators and nothing more',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async(login)=>{const account=await auth.register(login+suffix,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'})};};
  const creator=await make('st_c'),other=await make('st_o'),player=await make('st_p');
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[creator.account.id]);
  const roles=async account=>(await pool.query("SELECT role FROM account_roles WHERE account_id=$1 AND role<>'player' ORDER BY role",[account.id])).rows.map(r=>r.role);
  const titles=async hero=>(await pool.query("SELECT title_id,active FROM character_titles WHERE character_id=$1 AND title_id LIKE 'title-%' AND title_id<>'title-tworca' ORDER BY title_id",[hero.id])).rows;
  // Tylko Twórca nadaje; nie da się nadać Twórcy, błędnych danych ani nieistniejącej postaci.
  await assert.rejects(setStaffTitle(pool,other.account.id,{characterId:player.hero.id,title:'zeno'}),/forbidden/);
  await assert.rejects(setStaffTitle(pool,creator.account.id,{characterId:creator.hero.id,title:'zeno'}),/forbidden/);
  await assert.rejects(setStaffTitle(pool,creator.account.id,{characterId:player.hero.id,title:'admin'}),/invalid_request/);
  await assert.rejects(setStaffTitle(pool,creator.account.id,{characterId:'00000000-0000-4000-8000-000000000000',title:'zeno'}),/not_found/);
  // Zeno = rola gm.
  await setStaffTitle(pool,creator.account.id,{characterId:other.hero.id,title:'zeno'});
  assert.deepEqual(await roles(other.account),['gm']);
  assert.deepEqual(await titles(other.hero),[{title_id:'title-zeno',active:true}]);
  // Bóg Światów zastępuje Zeno i daje tylko rolę moderatora.
  await setStaffTitle(pool,creator.account.id,{characterId:other.hero.id,title:'bog-swiatow'});
  assert.deepEqual(await roles(other.account),['moderator']);
  assert.deepEqual(await titles(other.hero),[{title_id:'title-bog-swiatow',active:true}]);
  // Moderator czatu wycisza gracza, ale nie banuje, nie zmienia nazw i nie rusza administracji.
  const mute=await moderate(pool,other.account.id,{action:'mute',characterId:player.hero.id,minutes:10});
  assert.ok(mute.mutedUntil);
  for(const input of [{action:'ban',characterId:player.hero.id,reason:'x'},{action:'rename_character',characterId:player.hero.id,name:'Nowa nazwa'},{action:'remove_avatar',characterId:player.hero.id},{action:'unban',characterId:player.hero.id}])
   await assert.rejects(moderate(pool,other.account.id,input),/forbidden/,input.action);
  await assert.rejects(moderate(pool,other.account.id,{action:'mute',characterId:creator.hero.id,minutes:10}),/forbidden/);
  await assert.rejects(moderate(pool,player.account.id,{action:'mute',characterId:other.hero.id,minutes:10}),/forbidden/);
  // Zdjęcie tytułu zabiera też rolę.
  await setStaffTitle(pool,creator.account.id,{characterId:other.hero.id,title:null});
  assert.deepEqual(await roles(other.account),[]);
  assert.deepEqual(await titles(other.hero),[]);
  await assert.rejects(moderate(pool,other.account.id,{action:'mute',characterId:player.hero.id,minutes:10}),/forbidden/);
 }finally{await pool.end();}
});
