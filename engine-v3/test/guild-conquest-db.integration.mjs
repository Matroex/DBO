import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {guildTeleportView,lastPayout,planetMapId} from '../src/character/guild-planets.mjs';
import {attackPlanet,settlePlanetPayout} from '../src/character/guild-conquest.mjs';
import {planetWinner,npcSnapshot,loadSquad} from '../src/battle/guild-squad.mjs';
test('a drawn planet fight goes to whoever dealt more percentage damage, and to the defender when equal',()=>{
 const draw=(player,enemy)=>({outcome:'draw',log:[{side:'player',events:[{kind:'hit',damage:player}]},{side:'enemy',events:[{kind:'hit',damage:enemy}]}]});
 const hp={attackerHp:1000,defenderHp:1000};
 assert.equal(planetWinner(draw(50,40),hp),'attacker');
 assert.equal(planetWinner(draw(40,50),hp),'defender');
 assert.equal(planetWinner(draw(1,1),hp),'defender');
 // Procenty, nie liczby: mniejszy atakujący zadaje mniej, ale względem HP obrońcy więcej.
 assert.equal(planetWinner(draw(10,10),{attackerHp:1000,defenderHp:100}),'attacker');
 assert.equal(planetWinner({outcome:'win',log:[]},hp),'attacker');
 assert.equal(planetWinner({outcome:'loss',log:[]},hp),'defender');
 // Obrońca NPC: statystyki bazowe razy wartość planety.
 const npc=npcSnapshot(3);
 assert.equal(npc.maxHp,600000);assert.equal(npc.maxKi,300000);assert.equal(npc.armor,150000);assert.equal(npc.attributes.strength,30000);
});
test('guilds attack planets: NPC defender, control, defenders by guild, takeover without a fight, planet limit, cooldown and the 20:00 payout',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async(login,power)=>{
   const account=await auth.register(login+suffix,'test-password'),hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});
   for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=$3',[hero.id,stat,power]);
   return {account,hero};
  };
  const strongA=await make('cq_a1',100000000),strongA2=await make('cq_a2',100000000),weakB=await make('cq_b1',1),weakB2=await make('cq_b2',1),weakC=await make('cq_c1',1);
  const guild=async(leader,name,tag)=>{const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',[name+' '+suffix,tag,leader.hero.id]);await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,leader.hero.id]);return g.id;};
  const ga=await guild(strongA,'Silni','S'+suffix.slice(-3).toUpperCase()),gb=await guild(weakB,'Slabi','W'+suffix.slice(-3).toUpperCase()),gc=await guild(weakC,'Trzeci','T'+suffix.slice(-3).toUpperCase());
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[ga,strongA2.hero.id]);
  // Atakowanie planet wymaga ulepszenia „Podróże planetarne” z kwatery.
  for(const guildId of [ga,gb,gc])await pool.query("INSERT INTO guild_hq_upgrades(guild_id,key,level) VALUES($1,'voyages',1)",[guildId]);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[gb,weakB2.hero.id]);
  // [T-014] Oddział to nie „sam na sam”: rozmiar trafia do walki, która wtedy wyłącza Pojedynek Umysłów.
  const {rows:[published]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  assert.equal((await loadSquad(pool,[strongA.hero.id,strongA2.hero.id],published.id)).snapshot.squadSize,2);
  const present=async(who,guildId,planet)=>{
   await pool.query("UPDATE character_world_location SET map_id=$2,position_x=128,position_y=128 WHERE character_id=$1",[who.hero.id,planetMapId(planet)]);
   await pool.query("INSERT INTO planet_presence(character_id,planet_id,guild_id,origin_map_id,origin_x,origin_y) VALUES($1,$2,$3,'laguna',100,120) ON CONFLICT(character_id) DO UPDATE SET planet_id=$2,guild_id=$3",[who.hero.id,planet,guildId]);
  };
  const attack=(who,planet)=>attackPlanet(pool,who.account.id,who.hero.id,planet);
  const resetCooldown=()=>pool.query("UPDATE planet_battles SET created_at=created_at-interval '10 minutes'");
  const view=who=>guildTeleportView(pool,who.account.id,who.hero.id);
  // Brak wojowników na planecie albo brak prawa: atak niemożliwy.
  await assert.rejects(attack(strongA,'ziemia'),/no_warriors/);
  await present(strongA,ga,'ziemia');await present(strongA2,ga,'ziemia');
  await assert.rejects(attack(strongA2,'ziemia'),/guild_forbidden/);
  await assert.rejects(attack(strongA,'nibiru'),/planet_unknown/);
  // Słabi nie pokonają obrońcy NPC planety (Ziemia ma wartość 1, ale to dziesiątki tysięcy statystyk).
  await present(weakB,gb,'ziemia');
  const lost=await attack(weakB,'ziemia');
  assert.equal(lost.result,'loss');
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM planet_control")).rows[0].n,0);
  // Silni (suma dwóch postaci) wygrywają i przejmują kontrolę; stan widać w panelu.
  const won=await attack(strongA,'ziemia');
  assert.equal(won.result,'win');assert.equal(won.attackers,2);
  // Atakujący dostaje raport z walki (także po wygranej) i wpis w dzienniku; klik raportu odtwarza zapis walki.
  const report=(await pool.query("SELECT action FROM character_mail WHERE recipient_id=$1 AND action->>'type'='battle'",[strongA.hero.id])).rows;
  assert.equal(report.length,1);assert.equal(report[0].action.result,'win');assert.equal(report[0].action.role,'attack');assert.equal(report[0].action.battleId,won.battleId);assert.equal(report[0].action.enemyIsPlayer,false);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM guild_activity WHERE guild_id=$1 AND action='planet_attack' AND details->>'success'='true'",[ga])).rows[0].n,1);
  let v=await view(strongA);
  assert.equal(v.planets.find(p=>p.id==='ziemia').controller.tag,(await pool.query('SELECT tag FROM guilds WHERE id=$1',[ga])).rows[0].tag);
  assert.equal(v.planetsOwned,1);assert.equal(v.planets.find(p=>p.id==='ziemia').attackable,false);
  // Minutowy odstęp między atakami tej samej gildii.
  await present(strongA,ga,'sadala');
  await assert.rejects(attack(strongA,'sadala'),e=>e.message==='attack_cooldown'&&e.retryAfter>0&&e.retryAfter<=60);
  await resetCooldown();
  // Limit planet: gildia z jedną planetą nie przejmie drugiej.
  await assert.rejects(attack(strongA,'sadala'),/planet_limit/);
  await assert.rejects(attack(strongA,'ziemia'),/planet_owned/);
  // Gildia kontrolująca ma na planecie ludzi: słabi walczą z nimi i przegrywają.
  const defended=await attack(weakB,'ziemia');
  assert.equal(defended.result,'loss');
  await resetCooldown();
  // Gildia kontrolująca nie ma tam nikogo: przejęcie bez walki, poprzedni kontroler dostaje wiadomość.
  await pool.query('DELETE FROM planet_presence WHERE character_id=ANY($1::uuid[])',[[strongA.hero.id,strongA2.hero.id]]);
  const takeover=await attack(weakB,'ziemia');
  assert.equal(takeover.result,'takeover');assert.equal(takeover.battleId,null);
  assert.equal((await pool.query('SELECT guild_id FROM planet_control WHERE planet_id=$1',['ziemia'])).rows[0].guild_id,gb);
  // Gildia, która straciła planetę, widzi to w swoim dzienniku aktywności (a nie w poczcie).
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM guild_activity WHERE guild_id=$1 AND action='planet_lost' AND details->>'planet'='Ziemia'",[ga])).rows[0].n,1);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM character_mail WHERE recipient_id=$1 AND subject LIKE 'Utracono%'",[strongA.hero.id])).rows[0].n,0);
  // Wypłata o 20:00: pierwsze uruchomienie niczego nie wypłaca wstecz, kolejna doba wypłaca wartość planet, a powtórka nic.
  const t0=Date.now();
  assert.equal(await settlePlanetPayout(pool,t0),0);
  await pool.query("UPDATE planet_payout_state SET last_paid_at=last_paid_at-interval '2 days'");
  const before=BigInt((await pool.query('SELECT zeni_balance FROM guilds WHERE id=$1',[gb])).rows[0].zeni_balance);
  assert.equal(await settlePlanetPayout(pool,t0),1);
  assert.equal(BigInt((await pool.query('SELECT zeni_balance FROM guilds WHERE id=$1',[gb])).rows[0].zeni_balance),before+2n); // Ziemia 1 Zeni + 1 z „Podróży planetarnych”
  assert.equal(await settlePlanetPayout(pool,t0),0);
  assert.equal((await pool.query('SELECT amount,planets FROM planet_payouts WHERE guild_id=$1',[gb])).rows[0].planets[0],'ziemia');
  // Wpis „Gratulacje! Twoja planeta … zarobiła dzisiaj … zeni!” w dzienniku aktywności.
  const paid=(await pool.query("SELECT details FROM guild_activity WHERE guild_id=$1 AND action='planet_payout'",[gb])).rows;
  assert.equal(paid.length,1);assert.deepEqual(paid[0].details,{planet:'Ziemia',amount:2});
  assert.ok(lastPayout(t0)<=t0&&t0-lastPayout(t0)<=25*3600*1000);
  void gc;
 }finally{await pool.end();}
});
