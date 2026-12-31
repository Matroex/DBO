import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {Readable} from 'node:stream';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {guildHandler} from '../src/character/guild-http.mjs';
import {changeGuildInvite,guildInvites} from '../src/character/guild-invites.mjs';
import {updateGuildText} from '../src/character/guild-notes.mjs';
import {publicGuild} from '../src/character/ranking-http.mjs';

test('guild profile shows only public data; description and join requests respect rights, capacity and repeats',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'})};};
  const leader=await make('gp_l'),plain=await make('gp_p'),a=await make('gp_a'),b=await make('gp_b');
  const guild=async(tag,owner,level)=>(await pool.query("INSERT INTO guilds(name,tag,leader_id,guild_level,notes,message) VALUES($1,$2,$3,$4,'sekret','sekret') RETURNING id",['Profil '+tag+suffix,tag+suffix.slice(-3).toUpperCase(),owner,level])).rows[0].id;
  const mine=await guild('A',leader.hero.id,900),other=await guild('B',b.hero.id,900),below=await guild('C',b.hero.id,899);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2),($1,$3)',[mine,leader.hero.id,plain.hero.id]);
  const act=(who,action,targetId)=>changeGuildInvite(pool,who.account.id,who.hero.id,{action,targetId});
  const describe=(who,text)=>updateGuildText(pool,who.account.id,who.hero.id,{field:'description',text});

  // Opis: tylko przywódca albo uprawnienie do notatek, najwyżej 1000 znaków.
  await assert.rejects(describe(plain,'obcy'),/guild_forbidden/);
  await assert.rejects(describe(a,'obcy'),/guild_forbidden/);
  await assert.rejects(describe(leader,'x'.repeat(1001)),/invalid_request/);
  await describe(leader,'Dołącz do nas');
  await pool.query("UPDATE guild_members SET permissions='{notes}' WHERE character_id=$1",[plain.hero.id]);
  await describe(plain,'Zapraszamy');

  // Publiczna odpowiedź: dokładna lista pól, bez notatek, ogłoszenia, wpłat i surowych danych.
  await pool.query("UPDATE guilds SET buildings='{\"hq\":3,\"wars\":99}' WHERE id=$1",[mine]);
  await pool.query("INSERT INTO guild_wars(guild_a,guild_b,ends_at,status,winner,finished_at,reward_exp) VALUES($1,$2,now(),'finished',$1,now(),5000),($1,$2,now(),'finished',NULL,now(),0)",[mine,other]);
  const {guild:shown}=await publicGuild(pool,mine);
  assert.deepEqual(Object.keys(shown).sort(),['art','buildings','description','guild_level','id','leader_id','logo','members','name','planet_level','rank','tag','wars_draws','wars_lost','wars_won']);
  assert.deepEqual(Object.keys(shown.members[0]).sort(),['avatar','id','level','name']);
  assert.ok(!JSON.stringify(shown).includes('sekret'));
  assert.deepEqual([shown.description,shown.wars_won,shown.wars_lost,shown.wars_draws,shown.buildings.hq,shown.buildings.wars,shown.buildings.arena],['Zapraszamy',1,0,1,3,5,0]);
  // Ranking: przy równym poziomie więcej EXP z wojen daje wyższe miejsce, niższy poziom jest dalej.
  const rank=async id=>(await publicGuild(pool,id)).guild.rank;
  assert.ok(await rank(mine)<await rank(other));assert.ok(await rank(other)<await rank(below));

  // Prośby: członek nie prosi, powtórka odrzucona, rozpatruje tylko przywódca albo rekrutujący.
  await assert.rejects(act(plain,'request',other),/already_member/);
  await act(a,'request',mine);
  await assert.rejects(act(a,'request',mine),/request_exists/);
  await act(a,'request',other);
  assert.deepEqual((await guildInvites(pool,plain.account.id,plain.hero.id)).requests,[]);
  assert.equal((await guildInvites(pool,leader.account.id,leader.hero.id)).requests[0].character_id,a.hero.id);
  await assert.rejects(act(plain,'approve',a.hero.id),/guild_forbidden/);
  await assert.rejects(act(b,'approve',a.hero.id),/guild_forbidden/);

  // Pełna gildia (50 miejsc bez rozbudowy): przyjęcie odmawia, prośba czeka.
  const filler=[];
  for(let i=0;i<48;i++)filler.push((await make('gp_f'+i+'_')).hero.id);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) SELECT $1,unnest($2::uuid[])',[mine,filler]);
  await pool.query("UPDATE guilds SET buildings='{}' WHERE id=$1",[mine]);
  await assert.rejects(act(leader,'approve',a.hero.id),/guild_full/);
  assert.equal((await guildInvites(pool,leader.account.id,leader.hero.id)).requests.length,1);
  await pool.query('DELETE FROM guild_members WHERE character_id=$1',[filler[0]]);

  // Podwójne przyjęcie naraz: jedno wchodzi, drugie nie znajduje prośby. Pozostałe prośby znikają.
  const both=await Promise.allSettled([act(leader,'approve',a.hero.id),act(leader,'approve',a.hero.id)]);
  assert.deepEqual(both.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.match(both.find(r=>r.status==='rejected').reason.message,/request_missing/);
  assert.equal((await pool.query('SELECT 1 FROM guild_members WHERE character_id=$1',[a.hero.id])).rowCount,1);
  assert.equal((await pool.query('SELECT 1 FROM guild_join_requests WHERE character_id=$1',[a.hero.id])).rowCount,0);

  // Odrzucenie usuwa prośbę, a odczyt notatek oddaje publiczny opis do edycji i nietknięte ogłoszenie.
  await act(b,'request',mine);await act(leader,'reject',b.hero.id);
  await assert.rejects(act(leader,'approve',b.hero.id),/request_missing/);
  const notes=await guildHandler({authenticate:async()=>leader.account},pool)(Object.assign(Readable.from([]),{method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}}),'/api/v1/characters/'+leader.hero.id+'/guild/notes');
  assert.deepEqual([notes.body.description,notes.body.message],['Zapraszamy','sekret']);

  // Wyścigi. Blokada zapisu do guild_members zatrzymuje oba przyjęcia tuż przed wstawieniem członka, już po
  // sprawdzeniu miejsc i członkostwa, więc bez blokad w guild-invites.mjs oba przechodzą za każdym razem.
  const race=async(...actions)=>{
   const blocker=await pool.connect();
   try{
    await blocker.query('BEGIN');await blocker.query('LOCK TABLE guild_members IN SHARE MODE');
    const done=Promise.allSettled(actions.map(f=>f()));
    for(let tries=0;(await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rowCount<actions.length;tries++){
     assert.ok(tries<500,'przyjęcia nie doszły do blokady');await new Promise(resolve=>setTimeout(resolve,10));
    }
    await blocker.query('COMMIT');
    return (await done).map(r=>r.status==='fulfilled'?'ok':r.reason.message).sort();
   }finally{await blocker.query('ROLLBACK');blocker.release();}
  };
  const memberships=async who=>(await pool.query('SELECT 1 FROM guild_members WHERE character_id=$1',[who.hero.id])).rowCount;
  const removeFiller=i=>pool.query('DELETE FROM guild_members WHERE character_id=$1',[filler[i]]);
  const c=await make('gp_c'),d=await make('gp_d'),e=await make('gp_e'),f=await make('gp_g');
  await pool.query("UPDATE guild_members SET permissions='{recruit}' WHERE character_id=$1",[plain.hero.id]);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[other,b.hero.id]);

  // Dwóch rekrutujących i jedno wolne miejsce: wchodzi jedna osoba.
  await removeFiller(1);
  await act(c,'request',mine);await act(d,'request',mine);
  assert.deepEqual(await race(()=>act(leader,'approve',c.hero.id),()=>act(plain,'approve',d.hero.id)),['guild_full','ok']);
  assert.equal((await pool.query('SELECT 1 FROM guild_members WHERE guild_id=$1',[mine])).rowCount,50);

  // Dwie gildie przyjmują tę samą prośbę naraz, potem prośba równolegle z przyjęciem zaproszenia.
  await removeFiller(2);await removeFiller(3);
  await act(e,'request',mine);await act(e,'request',other);
  assert.deepEqual(await race(()=>act(leader,'approve',e.hero.id),()=>act(b,'approve',e.hero.id)),['ok','request_missing']);
  assert.equal(await memberships(e),1);
  await act(f,'request',mine);await act(b,'invite',f.hero.name);
  const mixed=await race(()=>act(leader,'approve',f.hero.id),()=>act(f,'accept',other));
  assert.equal(mixed.filter(result=>result==='ok').length,1);
  assert.ok(mixed.some(result=>/^(request|invite)_missing$/.test(result)),String(mixed));
  assert.equal(await memberships(f),1);
 }finally{await pool.end();}
});
