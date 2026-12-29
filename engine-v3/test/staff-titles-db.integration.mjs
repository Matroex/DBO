import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {setStaffTitle} from '../src/character/staff-titles.mjs';
import {moderate} from '../src/character/moderation.mjs';
import {randomBytes} from 'node:crypto';
import {Readable} from 'node:stream';
import {sessionHash} from '../src/auth/credentials.mjs';
import {setTransformation} from '../src/character/transformation-state.mjs';
import {techniqueHandler} from '../src/character/technique-http.mjs';
import {worldPresenceHandler} from '../src/battle/world-presence.mjs';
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

// [T-003] Sprite GM i Devil form: tylko z tytułem Zeno albo Twórcy (i rolą), widoczne dla innych na mapie, sam wygląd.
test('GM sprite and Devil form follow the Zeno/creator title; a plain player gets neither',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{
   const account=await auth.register(login+suffix,'test-password');
   const hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});
   await pool.query("UPDATE character_world_location SET map_id='devil-test',position_x=10,position_y=10,position_at=now() WHERE character_id=$1",[hero.id]);
   const token=randomBytes(32).toString('base64url');
   await pool.query("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[sessionHash(token),account.id]);
   return {account,hero,token};
  };
  const creator=await make('dv_c'),gm=await make('dv_g'),player=await make('dv_p');
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[creator.account.id]);
  const call=async(handler,user,path,method,body)=>handler(Object.assign(Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]),{method,headers:{authorization:'Bearer '+user.token,'content-type':'application/json'}}),`/api/v1/characters/${user.hero.id}/${path}`);
  const as=user=>({authenticate:async()=>({id:user.account.id})});
  // To samo, co dostaje własny klient.
  const own=async user=>(await call(techniqueHandler(as(user),pool),user,'techniques','GET')).body.devilForm;
  // To samo, co widzą inni na mapie.
  const seen=async user=>(await call(worldPresenceHandler(as(player),pool),player,'world-presence','POST',{})).body.peers.find(p=>p.id===user.hero.id).devilForm;
  const toggle=(user,action)=>call(techniqueHandler(as(user),pool),user,'transformations','POST',{techniqueId:'gm:devil-form',action});
  for(const user of [creator,gm])await call(worldPresenceHandler(as(user),pool),user,'world-presence','POST',{});

  assert.equal(await own(player),null);
  assert.deepEqual(await toggle(player,'activate'),{status:409,body:{error:'technique_locked'}});
  // Sam tytuł z przedmiotu, bez roli, nie wystarcza.
  await pool.query("INSERT INTO character_titles(character_id,title_id) VALUES($1,'title-zeno')",[player.hero.id]);
  assert.equal(await own(player),null);
  await assert.rejects(setTransformation(pool,player.account.id,player.hero.id,{techniqueId:'gm:devil-form',action:'activate'}),/technique_locked/);
  // Rola gm z innym tytułem to nie Zeno ani Twórca.
  const god=await make('dv_b');
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[god.account.id]);
  await pool.query("INSERT INTO character_titles(character_id,title_id) VALUES($1,'title-bog-swiatow')",[god.hero.id]);
  assert.equal(await own(god),null);
  assert.deepEqual(await toggle(god,'activate'),{status:409,body:{error:'technique_locked'}});
  // Baza też nie przyjmie Devil form na innym tytule.
  await assert.rejects(pool.query('UPDATE character_titles SET devil_form=true WHERE character_id=$1',[god.hero.id]),{code:'23514'});
  // Cudzej postaci nie włączy nikt.
  await assert.rejects(setTransformation(pool,player.account.id,creator.hero.id,{techniqueId:'gm:devil-form',action:'activate'}),/not_found/);

  // Twórca ma sprite z automatu, GM po nadaniu Zeno.
  assert.equal(await seen(creator),false);
  assert.equal(await seen(gm),null);
  await setStaffTitle(pool,creator.account.id,{characterId:gm.hero.id,title:'zeno'});
  assert.equal(await seen(gm),false);
  const stats=async()=>(await pool.query('SELECT stat_id,value::text FROM character_stats WHERE character_id=$1 ORDER BY stat_id',[gm.hero.id])).rows;
  const before=await stats();
  await pool.query("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,'kaioken',now()+interval '1 hour')",[gm.hero.id]);
  assert.equal((await toggle(gm,'activate')).status,200);
  assert.deepEqual([await own(gm),await seen(gm)],[true,true]);
  assert.equal((await toggle(gm,'deactivate')).status,200);
  assert.equal(await seen(gm),false);
  await toggle(gm,'activate');
  // Własny klient dowiaduje się o tytule także z odczytu obecności na mapie.
  const mine=async()=>(await call(worldPresenceHandler(as(gm),pool),gm,'world-presence','POST',{})).body.devilForm;
  assert.equal(await mine(),true);
  // Przemiana rasy i statystyki zostają.
  assert.equal((await pool.query('SELECT technique_id FROM character_transformation_state WHERE character_id=$1',[gm.hero.id])).rows[0]?.technique_id,'kaioken');
  assert.deepEqual(await stats(),before);

  // Odebranie tytułu cofa jedno i drugie; ponowne nadanie zaczyna od wyłączonej.
  await setStaffTitle(pool,creator.account.id,{characterId:gm.hero.id,title:null});
  assert.deepEqual([await own(gm),await seen(gm)],[null,null]);
  assert.equal((await toggle(gm,'activate')).status,409);
  assert.equal(await mine(),null);
  await setStaffTitle(pool,creator.account.id,{characterId:gm.hero.id,title:'zeno'});
  assert.equal(await own(gm),false);
 }finally{await pool.end();}
});
