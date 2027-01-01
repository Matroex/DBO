// GET gildii: bilans wojen idzie indeksami guild_a/guild_b, a notatki, planeta i członkowie w ogóle nie czytają guild_wars.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {guildHandler} from '../src/character/guild-http.mjs';

// Węzły planu, które czytają guild_wars (tabelę albo jej indeks).
const warScans=node=>[...(node['Relation Name']==='guild_wars'||node['Index Name']?.startsWith('guild_wars')?[node]:[]),...(node.Plans??[]).flatMap(warScans)];

test('GET guild counts its wars through the guild indexes and only for the main response',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const q=(text,values)=>pool.query(text,values);
  const account=await new AuthService(pool).register('gw_'+randomUUID().slice(0,8),'test-password');
  const {id}=await new CharacterService(pool).create(account.id,{name:'Gw '+randomUUID().slice(0,8),raceId:'saiyan'});
  const newGuild=async tag=>(await q('INSERT INTO guilds(name,tag) VALUES($1,$2) RETURNING id',['W'+tag+randomUUID().slice(0,8),tag])).rows[0].id;
  const mine=await newGuild('AA'),rival=await newGuild('BB');
  await q('UPDATE guilds SET leader_id=$2 WHERE id=$1',[mine,id]);
  await q('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[mine,id]);
  const others=[];for(let i=0;i<40;i++)others.push(await newGuild('O'+i));
  // Historia obcych gildii: to ją czytało stare zapytanie przy każdym wejściu.
  await q("INSERT INTO guild_wars(guild_a,guild_b,ends_at,status,winner) SELECT ($1::uuid[])[1+n%40],($1::uuid[])[1+(n+1+n%39)%40],now(),'finished',CASE WHEN n%3=0 THEN NULL ELSE ($1::uuid[])[1+n%40] END FROM generate_series(1,$2::int) n",[others,Number(process.env.GUILD_WARS??20000)]);
  // Wygrane po obu stronach, porażki po obu stronach, remis i wojna w toku.
  const war=(a,b,status,winner)=>q('INSERT INTO guild_wars(guild_a,guild_b,ends_at,status,winner) VALUES($1,$2,now(),$3,$4)',[a,b,status,winner]);
  for(let i=0;i<3;i++)await war(mine,rival,'finished',mine);
  for(let i=0;i<2;i++)await war(rival,mine,'finished',mine);
  await war(mine,rival,'finished',rival);await war(rival,mine,'finished',rival);
  await war(mine,rival,'finished',null);await war(rival,mine,'active',null);
  await q('ANALYZE guild_wars');

  let statements=[];
  const handle=guildHandler({authenticate:async()=>account},{query:(text,values)=>{statements.push({text,values});return pool.query(text,values);},connect:()=>pool.connect()});
  const get=async resource=>{
   statements=[];
   const response=await handle({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+id+'/guild'+(resource?'/'+resource:''));
   assert.equal(response.status,200);
   const plans=[];
   for(const {text,values} of statements){
    const {rows}=await pool.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+text,values);
    plans.push(rows[0]['QUERY PLAN'][0]);
   }
   return {body:response.body,plans,scans:plans.flatMap(p=>warScans(p.Plan))};
  };

  const main=await get();
  assert.deepEqual([main.body.guild.stats.warsWon,main.body.guild.stats.warsLost],[5,2]);
  if(process.env.GUILD_MEASURE){
   const times=[];
   for(let i=0;i<31;i++){const start=performance.now();await handle({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+id+'/guild');times.push(performance.now()-start);}
   console.log('MEASURE body='+JSON.stringify(main.body.guild.stats)+' medianMs='+times.sort((a,b)=>a-b)[15].toFixed(2)+' bufferHits='+main.plans.reduce((n,p)=>n+p.Plan['Shared Hit Blocks'],0)+' scans='+JSON.stringify(main.scans.map(s=>[s['Node Type'],s['Index Name'],s['Actual Rows'],s['Rows Removed by Filter']])));
  }
  assert.ok(main.scans.length>0);
  assert.deepEqual(main.scans.filter(s=>s['Node Type']==='Seq Scan'),[],'no full read of the war history');

  for(const resource of ['notes','planet','members']){
   const other=await get(resource);
   assert.deepEqual(other.scans,[],resource+' does not read guild_wars');
   if(process.env.GUILD_MEASURE)console.log('MEASURE '+resource+' warScans='+other.scans.length+' bufferHits='+other.plans.reduce((n,p)=>n+p.Plan['Shared Hit Blocks'],0));
  }
 }finally{await pool.end();}
});
