import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {Readable} from 'node:stream';
import {PNG} from 'pngjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {guildArtHandler,guildArtSpecs,readGuildImage} from '../src/character/guild-art.mjs';
import {guildHandler} from '../src/character/guild-http.mjs';
import {publicGuild} from '../src/character/ranking-http.mjs';
const png=(width,height)=>{const image=new PNG({width,height});for(let i=0;i<image.data.length;i+=4){image.data[i]=200;image.data[i+1]=(i>>4)&255;image.data[i+2]=40;image.data[i+3]=255;}return PNG.sync.write(image).toString('base64');};
test('guild graphics need the exact size, belong to the leader or a manager and show up with the guild stats',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'})};};
  const leader=await make('ga_l'),member=await make('ga_m'),manager=await make('ga_g');
  const {rows:[guild]}=await pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id",['Gildia '+suffix,'G'+suffix.slice(-3).toUpperCase(),leader.hero.id]);
  for(const h of [leader,member])await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[guild.id,h.hero.id]);
  await pool.query("INSERT INTO guild_members(guild_id,character_id,permissions) VALUES($1,$2,'{manage}')",[guild.id,manager.hero.id]);
  const call=async(who,kind,method,body)=>{
   const handler=guildArtHandler({authenticate:async()=>who.account},pool);
   const req=Object.assign(Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]),{method,headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'}});
   return handler(req,'/api/v1/characters/'+who.hero.id+'/guild/art/'+kind);
  };
  const spec=guildArtSpecs.logo;
  // Zły rozmiar, nie-PNG i brak uprawnień.
  assert.equal((await call(leader,'logo','PUT',{base64:png(spec.width-1,spec.height)})).body.error,'guild_art_size');
  assert.equal((await call(leader,'logo','PUT',{base64:Buffer.from('to nie png').toString('base64')})).body.error,'invalid_guild_art');
  assert.equal((await call(member,'logo','PUT',{base64:png(spec.width,spec.height)})).status,403);
  // Przywódca i członek z prawem Zarządzanie wgrywają wszystkie trzy rodzaje w wymaganych rozmiarach.
  const logo=await call(leader,'logo','PUT',{base64:png(spec.width,spec.height)});
  assert.equal(logo.status,200);
  for(const kind of ['background','art'])assert.equal((await call(manager,kind,'PUT',{base64:png(guildArtSpecs[kind].width,guildArtSpecs[kind].height)})).status,200);
  assert.ok(await readGuildImage(pool,logo.body.sha256));
  // Widoczne w odpowiedzi gildii razem ze statystykami: wygrane i przegrane wojny, poziom gildii, poziom planety, suma ulepszeń.
  const {rows:[other]}=await pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id",['Rywal '+suffix,'R'+suffix.slice(-3).toUpperCase(),manager.hero.id]);
  await pool.query("INSERT INTO guild_wars(guild_a,guild_b,ends_at,status,winner,finished_at,score_a,score_b) VALUES($1,$2,now(),'finished',$1,now(),2,1),($2,$1,now(),'finished',$1,now(),0,3),($1,$2,now(),'finished',$2,now(),0,1)",[guild.id,other.id]);
  await pool.query("UPDATE guilds SET buildings='{\"training\":5,\"wars\":2,\"hq\":3}' WHERE id=$1",[guild.id]);
  const root=await guildHandler({authenticate:async()=>leader.account},pool)(Object.assign(Readable.from([]),{method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}}),'/api/v1/characters/'+leader.hero.id+'/guild');
  const info=root.body.guild;
  assert.equal(info.images.logo,logo.body.sha256);assert.ok(info.images.background&&info.images.art);
  assert.deepEqual(info.stats,{guildLevel:1,guildExp:'0',planetLevel:1,warsWon:2,warsLost:1,upgradeLevels:10});
  assert.equal((await publicGuild(pool,guild.id)).guild.logo,logo.body.sha256);
  // Członkowie: kolejność po poziomie (najwyższy na górze) i dzienne fragi (wygrane pojedynki PvP z mapy z dzisiaj, także obrona).
  await pool.query('UPDATE characters SET level=CASE id WHEN $1 THEN 50 WHEN $2 THEN 30 ELSE 10 END WHERE id=ANY($3)',[member.hero.id,manager.hero.id,[leader.hero.id,member.hero.id,manager.hero.id]]);
  const fight=(attacker,defender,outcome,ago='0 minutes')=>pool.query("INSERT INTO pvp_map_fights(operation_id,battle_id,attacker_id,defender_id,outcome,created_at) VALUES(gen_random_uuid(),gen_random_uuid(),$1,$2,$3,now()-$4::interval)",[attacker.hero.id,defender.hero.id,outcome,ago]);
  await fight(member,leader,'win');await fight(member,leader,'win');await fight(member,leader,'win','2 days');await fight(leader,manager,'win');await fight(member,manager,'loss');
  const membersBody=(await guildHandler({authenticate:async()=>leader.account},pool)(Object.assign(Readable.from([]),{method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}}),'/api/v1/characters/'+leader.hero.id+'/guild/members')).body.members;
  assert.deepEqual(membersBody.map(m=>m.id),[member.hero.id,manager.hero.id,leader.hero.id]);
  // member: 2 dzisiejsze wygrane (trzecia sprzed dwóch dni nie liczy się); manager: 1 (przegrał jako broniący? nie: atakował member i przegrał, więc wygrał obrońca manager); leader: 1 wygrany atak.
  assert.deepEqual(Object.fromEntries(membersBody.map(m=>[m.id,m.frags_today])),{[member.hero.id]:2,[manager.hero.id]:1,[leader.hero.id]:1});
  // Usunięcie grafiki.
  assert.equal((await call(manager,'logo','DELETE')).status,200);
  assert.equal(await readGuildImage(pool,logo.body.sha256),null);
 }finally{await pool.end();}
});
