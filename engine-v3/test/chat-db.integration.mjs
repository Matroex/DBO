import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
test('chat channels: ownership, guild privacy, order and send limit',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const server=makeServer({pool}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const player=async name=>{
   const account=await auth.register(name+'_'+suffix,'test-password');
   const hero=await chars.create(account.id,{name:name+' '+suffix,raceId:'saiyan'});
   return {hero,token:await auth.login(account.login,'test-password')};
  };
  const anna=await player('anna'),bob=await player('bob');
  const call=async(who,channel,body,hero=who.hero)=>{
   const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/characters/'+hero.id+'/chat/'+channel,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+who.token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify({body})});
   return {status:r.status,...await r.json()};
  };
  // Cudzą postacią nie da się ani czytać, ani pisać.
  assert.equal((await call(bob,'general',undefined,anna.hero)).status,404);
  assert.equal((await call(bob,'general','podszywam się',anna.hero)).status,404);
  assert.equal((await call(anna,'general','pierwsza '+suffix)).status,201);
  assert.equal((await call(anna,'general','druga '+suffix)).status,201);
  assert.equal((await call(anna,'trade','sprzedam '+suffix)).status,201);
  const general=await call(bob,'general');
  assert.deepEqual(general.messages.slice(-2).map(m=>[m.name,m.body,m.mine]),[[anna.hero.name,'pierwsza '+suffix,false],[anna.hero.name,'druga '+suffix,false]]);
  // Wiadomość niesie dane do podpisu: poziom autora, avatar, skrót gildii i znacznik administracji.
  const detail=general.messages.at(-1);
  assert.equal(detail.level,1);assert.equal(detail.avatar,null);assert.equal(detail.guildTag,null);assert.equal(detail.gm,false);
  assert.equal(general.inGuild,false);
  assert.ok(!general.messages.some(m=>m.body==='sprzedam '+suffix));
  assert.equal((await call(anna,'guild')).error,'chat_no_guild');
  const {rows:[guild]}=await pool.query('INSERT INTO guilds(name) VALUES($1) RETURNING id',['Chat '+suffix]);
  await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[anna.hero.id,guild.id]);
  assert.equal((await call(anna,'guild','tajne '+suffix)).status,201);
  assert.deepEqual((await call(anna,'guild')).messages.map(m=>m.body),['tajne '+suffix]);
  assert.equal((await call(bob,'guild')).status,403);
  assert.equal((await call(anna,'general','x'.repeat(201))).status,400);
  // Za nami cztery wysłane wiadomości: piąta przechodzi, szósta już nie.
  assert.equal((await call(anna,'help','piąta')).status,201);
  assert.equal((await call(anna,'help','szósta')).status,429);

  // Moderacja: gracz nie ma dostępu, GM wycisza, usuwa, zmienia nazwy i blokuje.
  const mod=async(who,input)=>{
   const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/gm/moderation',{method:'POST',headers:{Authorization:'Bearer '+who.token,'Content-Type':'application/json'},body:JSON.stringify(input)});
   return {status:r.status,...await r.json()};
  };
  const gm=await player('gm'),boss=await player('boss'),target={characterId:anna.hero.id};
  const accountOf=async who=>(await pool.query('SELECT account_id FROM characters WHERE id=$1',[who.hero.id])).rows[0].account_id;
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm'),($2,'admin')",[await accountOf(gm),await accountOf(boss)]);
  assert.equal((await mod(bob,{action:'ban',...target,reason:'x'})).status,403);
  assert.equal((await mod(gm,{action:'ban',characterId:boss.hero.id,reason:'x'})).status,403);
  assert.equal((await mod(gm,{action:'ban',characterId:gm.hero.id,reason:'x'})).status,403);
  assert.equal((await call(bob,'general')).messages.at(-1).characterId,undefined);
  const seen=(await call(gm,'general')).messages.at(-1);
  assert.equal(seen.characterId,anna.hero.id);
  assert.equal((await mod(gm,{action:'delete_message',messageId:seen.id})).status,200);
  assert.ok(!(await call(bob,'general')).messages.some(m=>m.id===seen.id));
  assert.ok((await mod(gm,{action:'mute',...target,minutes:10})).mutedUntil);
  assert.equal((await call(anna,'trade','po wyciszeniu')).error,'chat_muted');
  assert.equal((await mod(gm,{action:'mute',...target,minutes:0})).mutedUntil,null);
  assert.equal((await mod(gm,{action:'rename_character',...target,name:'Zmieniona '+suffix})).name,'Zmieniona '+suffix);
  assert.equal((await call(bob,'general')).messages.at(-1).name,'Zmieniona '+suffix);
  assert.equal((await mod(gm,{action:'rename_guild',...target,name:'Nowa '+suffix,tag:suffix.slice(-5)})).guild.name,'Nowa '+suffix);
  assert.equal((await mod(gm,{action:'ban',...target,reason:'obraza'})).banReason,'obraza');
  assert.equal((await call(anna,'general')).status,401);
  const accountLogin=(await pool.query('SELECT login FROM accounts WHERE id=$1',[await accountOf(anna)])).rows[0].login;
  await assert.rejects(auth.login(accountLogin,'test-password'),/account_banned/);
  assert.equal(await auth.login(accountLogin,'wrong-password'),null);
  await mod(gm,{action:'unban',...target});
  assert.ok(await auth.login(accountLogin,'test-password'));
  const {rows}=await pool.query("SELECT action FROM admin_audit WHERE target_id=$1 AND action LIKE 'moderation_%'",[anna.hero.id]);
  assert.equal(rows.length,7);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
