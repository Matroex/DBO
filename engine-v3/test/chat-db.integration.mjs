import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';
import {chatRowsTtlMs} from '../src/character/chat.mjs';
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

test('unread counts: only others, capped, own guild only, owner and id checks',async()=>{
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
  const ola=await player('ola'),piotr=await player('piotr'),obcy=await player('obcy'),sam=await player('sam');
  const unread=async(who,query='',hero=who.hero,method='GET')=>{
   const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/characters/'+hero.id+'/chat/unread'+query,{method,headers:{Authorization:'Bearer '+who.token}});
   return {status:r.status,...await r.json()};
  };
  const guild=async(name,...members)=>{
   const {rows:[row]}=await pool.query('INSERT INTO guilds(name) VALUES($1) RETURNING id',[name+' '+suffix]);
   for(const who of members)await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[who.hero.id,row.id]);
   return row.id;
  };
  const ours=await guild('Liczniki',ola,piotr);await guild('Obca',obcy);
  const write=async(who,count,channel='guild')=>(await pool.query("INSERT INTO chat_messages(channel,guild_id,character_id,sender_name,body) SELECT $1,$2,$3,'x','x' FROM generate_series(1,$4) RETURNING id::text",[channel,channel==='guild'?ours:null,who.hero.id,count])).rows.map(r=>r.id);

  // Pusty kanał i pierwsze wejście: licznik 0 oraz punkt startu.
  assert.deepEqual((await unread(ola)).channels.guild,{unread:0,seen:'0'});
  const [start]=await write(piotr,1);
  assert.deepEqual((await unread(ola)).channels.guild,{unread:0,seen:start});

  await write(ola,3);
  assert.equal((await unread(ola,'?guild='+start)).channels.guild.unread,0);
  const others=await write(piotr,80);
  assert.equal((await unread(ola,'?guild='+start)).channels.guild.unread,80);
  await pool.query('DELETE FROM chat_messages WHERE id=$1',[others[0]]);
  assert.equal((await unread(ola,'?guild='+start)).channels.guild.unread,79);
  await write(piotr,50);
  assert.equal((await unread(ola,'?guild='+start)).channels.guild.unread,100);

  // Ogólne kanały dzielą bazę z innymi plikami testów, więc bez dokładnej liczby.
  const general=(await unread(ola)).channels.general.seen;
  await write(piotr,1,'general');
  assert.ok((await unread(ola,'?general='+general)).channels.general.unread>=1);

  // Obca gildia widzi tylko swój (pusty) kanał, gracz bez gildii nie widzi go wcale.
  const foreign=await unread(obcy,'?guild=0');
  assert.equal(foreign.inGuild,true);assert.equal(foreign.channels.guild.unread,0);
  const alone=await unread(sam,'?guild=0');
  assert.equal(alone.inGuild,false);assert.equal(alone.channels.guild,undefined);
  assert.deepEqual(Object.keys(alone.channels),['general','trade','help']);

  // Po wejściu do gildii ze starym ID liczą się tylko wiadomości od dołączenia.
  await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[sam.hero.id,ours]);
  assert.equal((await unread(sam,'?guild='+start)).channels.guild.unread,0);
  await write(piotr,2);
  assert.equal((await unread(sam,'?guild='+start)).channels.guild.unread,2);

  assert.equal((await unread(sam,'',ola.hero)).status,404);
  for(const bad of ['?general=abc','?general=-1','?trade=','?guild=1.5','?help='+'9'.repeat(19)])assert.equal((await unread(ola,bad)).status,400,bad);
  assert.equal((await unread(ola,'',ola.hero,'POST')).status,405);
  assert.equal((await unread({token:'a'.repeat(43)},'',ola.hero)).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});

test('shared channel rows: nothing viewer-specific is shared, sending and moderation show at once',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const server=makeServer({pool}).listen(0,'127.0.0.1');
 // Zatrzymany zegar: pamięć kanału nie wygasa sama, dopóki test go nie przesunie.
 let clock=Date.now();t.mock.method(Date,'now',()=>clock);
 try{
  await once(server,'listening');
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=clock.toString(36);
  const player=async(name,role)=>{
   const account=await auth.register(name+'_'+suffix,'test-password');
   const hero=await chars.create(account.id,{name:name+' '+suffix,raceId:'saiyan'});
   if(role)await pool.query('INSERT INTO account_roles(account_id,role) VALUES($1,$2)',[account.id,role]);
   return {hero,token:await auth.login(account.login,'test-password')};
  };
  const ewa=await player('ewa'),jan=await player('jan'),mod=await player('mod','gm');
  // Baza jest wspólna dla testów tego pliku.
  await pool.query("DELETE FROM chat_messages WHERE channel='trade'");
  const call=async(who,path,body)=>{
   const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+who.token,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
   return {status:r.status,...await r.json()};
  };
  const read=(who,channel='trade')=>call(who,'/characters/'+who.hero.id+'/chat/'+channel);
  const say=(who,text,channel='trade')=>call(who,'/characters/'+who.hero.id+'/chat/'+channel,{body:text});
  const moderate=input=>call(mod,'/gm/moderation',input);
  const mine=async who=>(await read(who)).messages.map(m=>[m.body,m.mine]);
  const direct=body=>pool.query("INSERT INTO chat_messages(channel,character_id,sender_name,body) VALUES('trade',$1,$2,$3)",[jan.hero.id,jan.hero.name,body]);

  // Pusty odczyt trafia do pamięci, a własna wiadomość i tak jest widoczna od razu.
  assert.deepEqual((await read(ewa)).messages,[]);
  assert.equal((await say(ewa,'zażółć gęślą')).status,201);
  assert.deepEqual(await mine(ewa),[['zażółć gęślą',true]]);
  // Ten sam zapamiętany odczyt: inne „mine”, a autora widzi tylko moderator, bez względu na to, kto czytał pierwszy.
  assert.deepEqual(await mine(jan),[['zażółć gęślą',false]]);
  assert.equal((await read(mod)).messages[0].characterId,ewa.hero.id);
  assert.equal('characterId' in (await read(jan)).messages[0],false);
  assert.deepEqual(await mine(ewa),[['zażółć gęślą',true]]);

  // Widzowie dzielą odczyt: zapis z pominięciem serwera widać dopiero po wygaśnięciu pamięci.
  await direct('z boku');
  assert.equal((await read(jan)).messages.length,1);
  clock+=chatRowsTtlMs;
  const fresh=(await read(jan)).messages;
  const {rows}=await pool.query("SELECT id::text,sender_name AS name,body FROM chat_messages WHERE guild_id IS NULL AND channel='trade' ORDER BY chat_messages.id");
  assert.deepEqual(fresh.map(({id,name,body})=>({id,name,body})),rows);

  // Moderacja bez nowego ID: nazwa, skrót gildii i usunięcie od razu.
  const guild=async(name,tag,who)=>{
   const {rows:[row]}=await pool.query('INSERT INTO guilds(name,tag) VALUES($1,$2) RETURNING id',[name+' '+suffix,tag]);
   await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[who.hero.id,row.id]);
   return row.id;
  };
  const ours=await guild('Nasza','NSZ',ewa);await guild('Ich','ICH',jan);
  clock+=chatRowsTtlMs;await read(jan);
  assert.equal((await moderate({action:'rename_character',characterId:ewa.hero.id,name:'Nowa '+suffix})).status,200);
  assert.equal((await read(jan)).messages[0].name,'Nowa '+suffix);
  assert.equal((await moderate({action:'rename_guild',characterId:ewa.hero.id,name:'Przemianowana '+suffix,tag:'PRZ'})).status,200);
  assert.equal((await read(jan)).messages[0].guildTag,'PRZ');
  assert.equal((await moderate({action:'delete_message',messageId:fresh[0].id})).status,200);
  assert.deepEqual(await mine(jan),[['z boku',true]]);

  // Kanał gildii: każda gildia ma swój wpis, a członkostwo sprawdza każde żądanie.
  assert.equal((await say(ewa,'nasze tajne','guild')).status,201);
  assert.deepEqual((await read(ewa,'guild')).messages.map(m=>m.body),['nasze tajne']);
  assert.deepEqual((await read(jan,'guild')).messages,[]);
  await pool.query('DELETE FROM guild_members WHERE character_id=$1',[ewa.hero.id]);
  assert.equal((await read(ewa,'guild')).status,403);
  await pool.query('UPDATE guild_members SET guild_id=$2 WHERE character_id=$1',[jan.hero.id,ours]);
  assert.deepEqual((await read(jan,'guild')).messages.map(m=>[m.body,m.mine]),[['nasze tajne',false]]);
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
