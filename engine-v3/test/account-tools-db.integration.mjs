import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
const run=(tool,args,input='')=>spawnSync(process.execPath,[fileURLToPath(new URL('../tools/'+tool,import.meta.url)),...args],{input,encoding:'utf8',timeout:60000});
test('operator tools: gm role and account deletion',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const player=async name=>{
   const account=await auth.register(name+'_'+suffix,'test-password',{terms:'test'});
   const hero=await chars.create(account.id,{name:name+' '+suffix,raceId:'saiyan'});
   return {...account,hero};
  };
  const leaver=await player('leaver'),friend=await player('friend');
  const rows=async(sql,values)=>(await pool.query(sql,values)).rows;
  const roles=async id=>(await rows('SELECT role FROM account_roles WHERE account_id=$1 ORDER BY role',[id])).map(r=>r.role);

  assert.equal(run('grant-gm.mjs',[leaver.login]).status,0);
  assert.deepEqual(await roles(leaver.id),['gm','player']);
  // Konta z uprawnieniami nie da się usunąć.
  assert.notEqual(run('delete-account.mjs',[leaver.login],leaver.login+'\n').status,0);
  assert.equal(run('grant-gm.mjs',[leaver.login,'--off']).status,0);
  assert.deepEqual(await roles(leaver.id),['player']);

  const [guild]=await rows('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['G '+suffix,suffix.slice(-5),leaver.hero.id]);
  for(const hero of [leaver.hero,friend.hero])await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[hero.id,guild.id]);
  await pool.query("INSERT INTO chat_messages(channel,character_id,sender_name,body) VALUES('general',$1,$2,'cześć')",[leaver.hero.id,leaver.hero.name]);
  await pool.query("INSERT INTO character_mail(recipient_id,sender_id,sender_label,subject,body) VALUES($1,$2,$3,'t','b')",[friend.hero.id,leaver.hero.id,leaver.hero.name]);
  await pool.query('UPDATE accounts SET email=$2 WHERE id=$1',[leaver.id,leaver.login+'@example.test']);
  const token=await auth.login(leaver.login,'test-password');

  // Zła odpowiedź na potwierdzenie niczego nie zmienia.
  assert.notEqual(run('delete-account.mjs',[leaver.login],'nie\n').status,0);
  assert.ok(await auth.authenticate(token));

  const done=run('delete-account.mjs',[leaver.login],leaver.login+'\n');
  assert.equal(done.status,0,done.stderr);
  assert.equal(await auth.authenticate(token),null);
  assert.equal(await auth.login(leaver.login,'test-password'),null);
  const [account]=await rows('SELECT login,email,password_hash,terms_version FROM accounts WHERE id=$1',[leaver.id]);
  assert.match(account.login,/^usuniete-[0-9a-f]{20}$/);
  assert.deepEqual([account.email,account.password_hash,account.terms_version],[null,'deleted',null]);
  const [hero]=await rows('SELECT name,account_id,deleted_account_id FROM characters WHERE id=$1',[leaver.hero.id]);
  assert.deepEqual(hero,{name:'Usunięta postać',account_id:null,deleted_account_id:leaver.id});
  assert.equal((await rows('SELECT 1 FROM chat_messages WHERE character_id=$1',[leaver.hero.id])).length,0);
  assert.deepEqual(await rows('SELECT sender_label FROM character_mail WHERE recipient_id=$1',[friend.hero.id]),[{sender_label:'Usunięta postać'}]);
  assert.deepEqual(await rows('SELECT leader_id FROM guilds WHERE id=$1',[guild.id]),[{leader_id:friend.hero.id}]);
  // Cudze konto zostaje nietknięte, a zwolniony login można zarejestrować od nowa.
  assert.ok(await auth.login(friend.login,'test-password'));
  assert.ok(await auth.register(leaver.login,'test-password'));
 }finally{await pool.end();}
});
