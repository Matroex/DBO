import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {Readable} from 'node:stream';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {guildHandler,fragsTodaySql} from '../src/character/guild-http.mjs';
import {tileRegistry} from '../src/battle/world-presence.mjs';
// Warunek sprzed [H7] jako wzorzec: nowe liczenie ma dawać te same liczby.
const oldSql="SELECT count(*)::int AS n FROM pvp_map_fights f WHERE ((f.attacker_id=$1 AND f.outcome='win') OR (f.defender_id=$1 AND f.outcome='loss')) AND (f.created_at AT TIME ZONE 'Europe/Warsaw')::date=($2::timestamptz AT TIME ZONE 'Europe/Warsaw')::date";
const newSql='SELECT '+fragsTodaySql('$1::uuid','$2::timestamptz')+' AS n';
test('guild frags count like before around Warsaw midnight and DST, and both PvP reads use the new indexes',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),ids=[];
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password');const hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});ids.push(hero.id);return {account,hero};};
  const a=await make('gf_a'),b=await make('gf_b');
  const fight=(attacker,defender,outcome,at)=>pool.query('INSERT INTO pvp_map_fights(operation_id,battle_id,attacker_id,defender_id,outcome,created_at) VALUES(gen_random_uuid(),gen_random_uuid(),$1,$2,$3,$4)',[attacker.hero.id,defender.hero.id,outcome,at]);
  const clear=()=>pool.query('DELETE FROM pvp_map_fights WHERE attacker_id=ANY($1)',[ids]);
  const count=async(sql,who,now)=>(await pool.query(sql,[who.hero.id,now])).rows[0].n;
  // Północ w Warszawie, także w dni zmiany czasu (29.03 doba ma 23 h, 25.10 ma 25 h) i dzień po nich.
  for(const day of ['2026-01-15','2026-03-29','2026-03-30','2026-07-01','2026-10-25','2026-10-26']){
   const {rows:[{at:midnight}]}=await pool.query("SELECT $1::date::timestamp AT TIME ZONE 'Europe/Warsaw' AS at",[day]);
   for(const hours of [0,0.5,2.5,3.5,12,22.5,23.5]){
    const now=new Date(midnight.getTime()+hours*3600_000);
    await clear();
    // Tylko walki, które w chwili „teraz” mogły już się odbyć.
    for(const offset of [-25*3600_000,-3600_000,-1000,-1,0,1,1000,3600_000,2*3600_000,3*3600_000,11*3600_000,22*3600_000,23*3600_000]){
     const at=new Date(midnight.getTime()+offset);if(at>now)continue;
     await fight(a,b,'win',at);await fight(a,b,'loss',at);await fight(a,b,'draw',at);
    }
    for(const who of [a,b]){
     const expected=await count(oldSql,who,now);
     assert.ok(expected>0,day+' +'+hours+'h');
     assert.equal(await count(newSql,who,now),expected,day+' +'+hours+'h');
    }
   }
  }
  // Prawdziwa lista członków: atak, obrona, remis, walka tuż przed i równo o dzisiejszej północy.
  await clear();
  const {rows:[guild]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Fragi '+suffix,'F'+suffix.slice(-3).toUpperCase(),a.hero.id]);
  for(const who of [a,b])await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild.id,who.hero.id]);
  const {rows:[{at:today}]}=await pool.query("SELECT date_trunc('day',now() AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw' AS at");
  const before=new Date(today.getTime()-1000);
  await fight(a,b,'win',today);await fight(a,b,'win',today);await fight(a,b,'loss',today);await fight(a,b,'draw',today);await fight(b,a,'loss',today);await fight(a,b,'win',before);await fight(a,b,'loss',before);
  // Stara historia, żeby planista miał z czego wybierać.
  await pool.query("INSERT INTO pvp_map_fights(operation_id,battle_id,attacker_id,defender_id,outcome,created_at) SELECT gen_random_uuid(),gen_random_uuid(),CASE WHEN n%2=0 THEN $1::uuid ELSE $2::uuid END,CASE WHEN n%2=0 THEN $2::uuid ELSE $1::uuid END,'win',now()-interval '10 days'-n*interval '1 minute' FROM generate_series(1,20000) n",[a.hero.id,b.hero.id]);
  await pool.query('ANALYZE pvp_map_fights');
  const seen=[];
  const spy={query:(sql,params)=>{if(sql.includes('pvp_map_fights'))seen.push([sql,params]);return pool.query(sql,params);}};
  const response=await guildHandler({authenticate:async()=>a.account},spy)(Object.assign(Readable.from([]),{method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}}),'/api/v1/characters/'+a.hero.id+'/guild/members');
  assert.deepEqual(Object.fromEntries(response.body.members.map(m=>[m.id,m.frags_today])),{[a.hero.id]:3,[b.hero.id]:1});
  await tileRegistry(spy,{accountId:a.account.id,self:{id:a.hero.id,map_id:'gf-nowhere',position_x:0,position_y:0}});
  assert.equal(seen.length,2);
  const plans=[];
  for(const [sql,params] of seen)plans.push(JSON.stringify((await pool.query('EXPLAIN (FORMAT JSON) '+sql,params)).rows[0]['QUERY PLAN']));
  assert.match(plans[0],/pvp_map_fights_attacker_time/);
  assert.match(plans[0],/pvp_map_fights_defender_time/);
  assert.doesNotMatch(plans[0],/"Node Type":"Seq Scan"[^}]*"Relation Name":"pvp_map_fights"/);
  assert.match(plans[1],/pvp_map_fights_attacker_time/);
  assert.match(plans[1],/"Index Cond":"[^"]*created_at >/);
 }finally{
  if(ids.length)await pool.query('DELETE FROM pvp_map_fights WHERE attacker_id=ANY($1)',[ids]);
  await pool.end();
 }
});
