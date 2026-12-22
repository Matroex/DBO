import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeGuildInvite,guildInvites} from '../src/character/guild-invites.mjs';
test('a guild invite sends a report with a link, can be cancelled by the guild and disappears when declined or accepted',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'})};};
  const leader=await make('gi_l'),plain=await make('gi_p'),a=await make('gi_a'),b=await make('gi_b');
  const {rows:[guild]}=await pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id",['Zaproszenia '+suffix,'I'+suffix.slice(-3).toUpperCase(),leader.hero.id]);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2),($1,$3)',[guild.id,leader.hero.id,plain.hero.id]);
  const invite=(who,target)=>changeGuildInvite(pool,who.account.id,who.hero.id,{action:'invite',targetId:target.hero.id});
  const reports=async who=>(await pool.query("SELECT subject,kind,action FROM character_mail WHERE recipient_id=$1 AND action->>'type'='guild_invite'",[who.hero.id])).rows;
  // Zaproszenie: raport z odnośnikiem do gildii u zaproszonego, nick w wysłanych przywódcy.
  await invite(leader,a);await invite(leader,b);
  const [report]=await reports(a);
  assert.equal(report.kind,'report');assert.equal(report.action.guildId,guild.id);assert.match(report.subject,/Zaproszenie do gildii/);
  assert.deepEqual((await guildInvites(pool,leader.account.id,leader.hero.id)).outgoing.map(o=>o.character_id).sort(),[a.hero.id,b.hero.id].sort());
  // Anulowanie: tylko przywódca albo członek z prawem rekrutacji; zaproszony znika z listy, a jego raport też.
  await assert.rejects(changeGuildInvite(pool,plain.account.id,plain.hero.id,{action:'cancel',targetId:a.hero.id}),/guild_forbidden/);
  await changeGuildInvite(pool,leader.account.id,leader.hero.id,{action:'cancel',targetId:a.hero.id});
  assert.deepEqual((await guildInvites(pool,a.account.id,a.hero.id)).invites,[]);
  assert.equal((await reports(a)).length,0);
  await assert.rejects(changeGuildInvite(pool,leader.account.id,leader.hero.id,{action:'cancel',targetId:a.hero.id}),/invite_missing/);
  // Odrzucenie: znika z listy zaproszonych w gildii i z poczty odrzucającego.
  await changeGuildInvite(pool,b.account.id,b.hero.id,{action:'decline',targetId:guild.id});
  assert.deepEqual((await guildInvites(pool,leader.account.id,leader.hero.id)).outgoing,[]);
  assert.equal((await reports(b)).length,0);
  // Przyjęcie: dołącza, jego raport znika.
  await invite(leader,a);assert.equal((await reports(a)).length,1);
  await changeGuildInvite(pool,a.account.id,a.hero.id,{action:'accept',targetId:guild.id});
  assert.equal((await reports(a)).length,0);
  assert.equal((await pool.query('SELECT 1 FROM guild_members WHERE character_id=$1',[a.hero.id])).rowCount,1);
 }finally{await pool.end();}
});
