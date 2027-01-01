import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {characterRanking,publicCharacterProfile,rankingHandler} from '../src/character/ranking-http.mjs';
import {setGmStat} from '../src/character/gm-stats.mjs';
test('ranking pages keep numeric places, name order on ties and each member\'s guild logo',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const tag=randomUUID().slice(0,8),auth=new AuthService(pool),chars=new CharacterService(pool);
  // 23 postacie z identycznym poziomem i punktami: o kolejności decyduje nazwa, a miejsc jest dość, by "10" i "2" się rozjechały jako tekst.
  const prefixes=['Żbik','łoś','Ala','ala2','Ęki','zed'];
  const made=[];
  for(let i=0;i<23;i++){
   const account=await auth.register('page_'+i+'_'+tag,'test-password');
   made.push(await chars.create(account.id,{name:prefixes[i%prefixes.length]+String(i).padStart(2,'0')+' '+tag,raceId:'saiyan'}));
  }
  await pool.query('UPDATE characters SET level=900,experience=5 WHERE id=ANY($1)',[made.map(c=>c.id)]);
  const logos=new Map();
  // Dwie gildie z różnym logo, jedna tylko z grafiką (bez logo), reszta postaci bez gildii.
  for(const [n,kind] of [[0,'logo'],[1,'logo'],[2,'art']]){
   const {rows:[guild]}=await pool.query('INSERT INTO guilds(name,tag) VALUES($1,$2) RETURNING id',['Page '+n+' '+tag,n+tag.slice(0,4)]);
   const sha=String(n+1).repeat(64);
   await pool.query("INSERT INTO guild_images(guild_id,kind,sha256,bytes) VALUES($1,$2,$3,'x')",[guild.id,kind,sha]);
   for(const c of made.filter((_,i)=>i%4===n)){
    await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[c.id,guild.id]);
    if(kind==='logo')logos.set(c.id,sha);
   }
  }
  // Baza porządkuje nazwy własnym collation, więc wzorzec kolejności też pochodzi z niej.
  const {rows:byName}=await pool.query('SELECT id FROM characters WHERE id=ANY($1) ORDER BY lower(name),id',[made.map(c=>c.id)]);
  const first=await characterRanking(pool,{query:tag}),second=await characterRanking(pool,{query:tag,page:2});
  const rows=[...first.rows,...second.rows];
  assert.deepEqual([first.rows.length,second.rows.length,first.filtered],[20,3,'23']);
  assert.deepEqual(rows.map(r=>r.id),byName.map(r=>r.id));
  assert.deepEqual(rows.map(r=>r.rank),rows.map((_,i)=>String(Number(rows[0].rank)+i)));
  for(const row of rows){
   assert.deepEqual(Object.keys(row),['id','name','level','race_id','guild_id','guild_name','guild_tag','guild_logo','value','rank']);
   assert.equal(row.guild_logo,logos.get(row.id)??null,row.name);
   assert.equal(row.value,'5');
  }
  // Szukanie jednej postaci pokazuje jej miejsce w całym rankingu.
  const own=await characterRanking(pool,{query:rows[21].name});
  assert.deepEqual(own.rows,[rows[21]]);
 }finally{await pool.end();}
});
test('global rankings preserve numeric ordering, global positions and public profile privacy',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=randomUUID().slice(0,8),auth=new AuthService(pool),chars=new CharacterService(pool);
  const accounts=await Promise.all(['a','b','c'].map(k=>auth.register('rank_'+k+'_'+suffix,'test-password')));
  const [a,b,c]=await Promise.all(accounts.map((account,i)=>chars.create(account.id,{name:'Rank '+suffix+' '+i,raceId:'saiyan'})));
  await pool.query('UPDATE characters SET experience=$2,level=$3 WHERE id=$1',[a.id,'100000000000000000001',3]);
  await pool.query('UPDATE characters SET experience=$2,level=$3 WHERE id=$1',[b.id,'100000000000000000000',5]);
  await pool.query('UPDATE characters SET experience=$2,level=$3 WHERE id=$1',[c.id,'9',3]);
  await pool.query('INSERT INTO character_spirit_progress(character_id,level) VALUES($1,8) ON CONFLICT(character_id) DO UPDATE SET level=8',[b.id]);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  await pool.query("INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result) VALUES($1,$3,'boss','win',1,'{}'),($1,$3,'boss','loss',1,'{}'),($2,$3,'pvp','win',1,'{}')",[a.id,c.id,revision.id]);
  await pool.query("INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'battlePoints',10),($2,'battlePoints',9)",[c.id,a.id]);
  await pool.query("INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'fame',-20),($2,'fame',900)",[a.id,c.id]);
  const fame=await characterRanking(pool,{category:'fame',query:suffix});
  assert.deepEqual(fame.rows.map(x=>x.id),[c.id,b.id,a.id]);
  assert.deepEqual(fame.rows.map(x=>x.value),['900','500','-20']);
  await pool.query("INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'tournaments',2),($2,'tournaments',1)",[a.id,c.id]);
  const tournaments=await characterRanking(pool,{category:'tournaments',query:suffix});
  assert.deepEqual(tournaments.rows.map(x=>x.id),[a.id,c.id,b.id]);
  assert.deepEqual(tournaments.rows.map(x=>x.value),['2','1','0']);
  for(const category of ['dragonBalls','medals','achievements']){
   await pool.query('INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,$3,12),($2,$3,2)',[c.id,a.id,category]);
   const result=await characterRanking(pool,{category,query:suffix});
   assert.deepEqual(result.rows.map(x=>x.id),[c.id,a.id,b.id]);
   assert.deepEqual(result.rows.map(x=>x.value),['12','2','0']);
  }
  const points=await characterRanking(pool,{category:'battlePoints',query:suffix});
  assert.deepEqual(points.rows.map(x=>x.id),[c.id,a.id,b.id]);
  assert.deepEqual(points.rows.map(x=>x.value),['10','9','0']);
  const exp=await characterRanking(pool,{category:'exp',query:suffix});
  // Wyższy poziom wygrywa z większą liczbą punktów; przy równym poziomie decydują punkty.
  assert.deepEqual(exp.rows.map(x=>x.id),[b.id,a.id,c.id]);
  assert.equal(exp.filtered,'3');assert.equal(exp.rows[1].value,'100000000000000000001');
  const filtered=await characterRanking(pool,{category:'exp',query:b.name});
  assert.equal(filtered.rows[0].rank,exp.rows[0].rank);
  assert.equal((await characterRanking(pool,{category:'level',query:suffix})).rows[0].id,b.id);
  assert.equal((await characterRanking(pool,{category:'spirit',query:suffix})).rows[0].id,b.id);
  assert.equal((await characterRanking(pool,{category:'bosses',query:suffix})).rows[0].id,a.id);
  assert.equal((await characterRanking(pool,{category:'pvpWins',query:suffix})).rows[0].id,c.id);
  assert.equal((await characterRanking(pool,{query:suffix,page:2})).rows.length,0);
  await assert.rejects(characterRanking(pool,{category:'constructor'}),/invalid_request/);
  await assert.rejects(characterRanking(pool,{page:0}),/invalid_request/);
  const {profile}=await publicCharacterProfile(pool,a.id);
  assert.equal(profile.boss_wins,'1');assert.equal(profile.spirit_level,1);
  assert.deepEqual(Object.keys(profile).sort(),['id','name','race_id','level','experience','guild_id','guild_name','guild_tag','guild_logo','avatar','race_name','location','techniques','friends','title','titleColor','medals','spirit_level','boss_wins','pvp_wins','attributes','equipment'].sort());
  // Boska KI: przy braku i przy 0 nie ma jej w żadnej odpowiedzi; GM ustawia ją i wtedy widać.
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[accounts[1].id]);
  for(const value of [0,1234,0]){
   await setGmStat(pool,{actorId:accounts[1].id,characterId:a.id,stat:'divineKi',value,operationId:randomUUID()});
   const shown=(await publicCharacterProfile(pool,a.id)).profile.attributes,own=(await chars.get(accounts[0].id,a.id)).stats;
   assert.equal('divineKi' in shown,value>0);assert.equal('divineKi' in own,value>0);
   if(value)assert.equal(shown.divineKi,value);
  }
  await assert.rejects(publicCharacterProfile(pool,randomUUID()),/not_found/);
  const handler=rankingHandler({authenticate:async()=>({id:accounts[1].id})},pool);
  const headers={authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'};
  const path='/api/v1/community/profile/'+a.id;
  assert.equal((await handler({method:'GET',headers:{}},path)).status,401);
  assert.equal((await handler({method:'GET',headers},path)).body.profile.id,a.id);
  const req=Readable.from([Buffer.from(JSON.stringify({category:'exp',query:suffix,page:1}))]);req.method='POST';req.headers=headers;
  assert.equal((await handler(req,'/api/v1/community/ranking')).body.filtered,'3');
 }finally{await pool.end();}
});
