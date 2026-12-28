import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeGuildHq} from '../src/character/guild-hq.mjs';
import {squadParticipants} from '../src/battle/guild-squad.mjs';
import {guildBossBase} from '../src/character/guild-hq-rules.mjs';

// Jeden atak bossa i jedna wyprawa dziennie na całą gildię, także gdy dwie osoby z prawami klikną jednocześnie.
test('guild boss and dungeon: one try per day for the whole guild, race-safe; boss uses PvM stats of all members',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async login=>{const account=await auth.register(login+suffix,'test-password'),hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});return {account:account.id,id:hero.id};};
  const a=await make('lim_a'),b=await make('lim_b'),c=await make('lim_c');
  const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['L'+suffix,'L'+suffix.slice(-3).toUpperCase(),a.id]);
  for(const who of [a,b,c])await pool.query('INSERT INTO guild_members(guild_id,character_id,permissions) VALUES($1,$2,$3)',[g.id,who.id,who===a?[]:['boss']]);
  for(const key of ['challenge','dungeon'])await pool.query('INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,$2,1)',[g.id,key]);
  const act=(who,action,random)=>changeGuildHq(pool,who.account,who.id,{action},random);
  const settle=(...p)=>Promise.allSettled(p);
  const uses=async()=>(await pool.query('SELECT kind FROM guild_daily_uses WHERE guild_id=$1 ORDER BY kind',[g.id])).rows.map(r=>r.kind);

  // Dwie osoby naraz: dokładnie jedna próba przechodzi.
  const dungeon=await settle(act(b,'dungeon',()=>1),act(c,'dungeon',()=>1));
  assert.deepEqual(dungeon.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.match(String(dungeon.find(r=>r.status==='rejected').reason.message),/hq_used_today/);
  const boss=await settle(act(b,'boss'),act(c,'boss'));
  assert.deepEqual(boss.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.match(String(boss.find(r=>r.status==='rejected').reason.message),/hq_used_today/);
  assert.deepEqual(await uses(),['boss','dungeon']);
  // Kolejna osoba z prawami też już nie może.
  await assert.rejects(act(c,'boss'),/hq_used_today/);
  await assert.rejects(act(b,'dungeon',()=>1),/hq_used_today/);
  // Lider też jest objęty tym samym limitem gildii.
  await assert.rejects(act(a,'boss'),/hq_used_today/);

  // Boss kwatery liczy statystyki PvM wszystkich członków gildii: atak PvM zawiera premię, której PvP nie ma.
  await pool.query("INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,'attackMin',777),($1,'attackMax',777) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=777",[b.id]);
  const client=await pool.connect();
  try{
   const {rows:[revision]}=await client.query("SELECT id FROM content_revisions WHERE status='published'");
   const ids=[a.id,b.id,c.id];
   const pvm=await squadParticipants(client,{attackerIds:ids,npcValue:3,npcBase:guildBossBase,revisionId:revision.id,mode:'pvm'});
   const pvp=await squadParticipants(client,{attackerIds:ids,npcValue:3,npcBase:guildBossBase,revisionId:revision.id});
   assert.equal(pvm.attackerSize,3);
   assert.ok(pvm.player.fighter.attack>=pvp.player.fighter.attack+777,'PvM attack includes the PvM-only bonus of the member');

   // [46b] Obrońca NPC to nie PvP: przebicie z dwóch przedmiotów atakującego sumuje się, nie mnoży (19%).
   for(const who of ids)for(const [slot,item] of [['kolczyki','pvp-99-kolczyki'],['rekawice','pvp-saiyan-1-rekawice']])
    await client.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot,attributes) VALUES($1,$2,'common',1,$3,$4::jsonb)",[who,item,'pvp:'+slot,JSON.stringify({plans:[['armorPenetration',10,0]]})]);
   const geared=await squadParticipants(client,{attackerIds:ids,npcValue:3,npcBase:guildBossBase,revisionId:revision.id});
   assert.equal(geared.player.fighter.normal.penetrationPct,20);
  }finally{client.release();}
 }finally{await pool.end();}
});
