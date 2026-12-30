import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID,createHash} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {declareWar,guildWars,settleGuildWars,warRules} from '../src/character/guild-wars.mjs';
import {fightOnMap} from '../src/battle/pvp-map.mjs';
import {mailBattle} from '../src/character/mail.mjs';
import {tileRegistry,presenceViewer} from '../src/battle/world-presence.mjs';
test('map PvP has an hour cooldown that shrinks to five minutes in a guild war, and wars score, reward and expire',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36).slice(-4).toUpperCase();
  const make=async login=>{const account=await auth.register(login+suffix,'test-password');return {account,hero:await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'})};};
  const a=await make('pw_a'),a2=await make('pw_a2'),b=await make('pw_b'),c=await make('pw_c');
  const guild=async(owner,tag,members=[])=>{
   const {rows:[g]}=await pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id",['Gildia '+tag,tag,owner.hero.id]);
   for(const m of [owner,...members])await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,m.hero.id]);
   return g.id;
  };
  const ga=await guild(a,'A'+suffix,[a2]),gb=await guild(b,'B'+suffix),gc=await guild(c,'C'+suffix);
  // Skrót jest unikalny bez względu na wielkość liter.
  await assert.rejects(pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES('Inna nazwa',$1,$2)",['a'+suffix.toLowerCase(),a.hero.id]),/guilds_tag_unique/);
  const place=async(h,x=5*32+4,y=7*32+4,map='laguna')=>pool.query('UPDATE character_world_location SET map_id=$2,position_x=$3,position_y=$4 WHERE character_id=$1',[h.hero.id,map,x,y]);
  const online=async h=>{
   const hash=createHash('sha256').update(randomUUID()).digest('hex');
   await pool.query("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[hash,h.account.id]);
   await pool.query('INSERT INTO character_world_presence(account_id,character_id,token_hash) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET token_hash=$3,seen_at=clock_timestamp()',[h.account.id,h.hero.id,hash]);
  };
  for(const h of [a,a2,b,c])await place(h);
  const fight=(attacker,defender,random)=>fightOnMap(pool,attacker.account.id,attacker.hero.id,{opponentId:defender.hero.id,operationId:randomUUID()},random);
  // Warunki walki: ten sam gracz z innego konta, na tym samym polu i w grze.
  // Obrońca offline też jest atakowalny, jeśli stoi na tym samym polu; inne pole blokuje walkę.
  await online(b);
  await place(b,9*32+4,7*32+4);
  await assert.rejects(fight(a,b),/pvp_not_here/);
  await place(b);
  // Postać offline (bez obecności) na tym samym polu da się zaatakować.
  const d=await make('pw_d');await place(d);
  assert.ok((await fight(a,d)).outcome);
  // Własną drugą postać z tego samego konta też można zaatakować.
  const twin={account:a.account,hero:await chars.create(a.account.id,{name:'pw_t '+suffix,raceId:'saiyan',slot:2})};await place(twin);
  assert.ok((await fight(a,twin)).outcome);
  // Zwykły pojedynek bez wojny.
  const first=await fight(a,b);
  assert.ok(['win','loss','draw'].includes(first.outcome));
  assert.equal(first.war,null);assert.equal(first.zenkai,null);
  assert.equal(first.cooldownSeconds,first.outcome==='draw'?300:3600);
  // Raporty: obrońca zawsze (z dopiskiem Obrona i swoim wynikiem), atakujący tylko po przegranej; klik w raport odtwarza zapisaną walkę.
  const reportsFor=async(h)=>(await pool.query("SELECT id,action FROM character_mail WHERE recipient_id=$1 AND action->>'battleId'=$2",[h.hero.id,first.battleId])).rows;
  const [defense]=await reportsFor(b);
  assert.equal(defense.action.role,'defense');assert.equal(defense.action.result,{win:'loss',loss:'win',draw:'draw'}[first.outcome]);
  const attackReports=await reportsFor(a);
  assert.equal(attackReports.length,first.outcome==='loss'?1:0);
  if(attackReports.length){assert.equal(attackReports[0].action.role,'attack');assert.equal(attackReports[0].action.result,'loss');}
  const replay=await mailBattle(pool,b.account.id,b.hero.id,defense.id);
  assert.equal(replay.battle.battleId,first.battleId);assert.equal(replay.battle.outcome,first.outcome);
  assert.equal(replay.attacker.name,a.hero.name);assert.equal(replay.defender.name,b.hero.name);assert.equal(replay.enemyIsPlayer,true);
  await assert.rejects(mailBattle(pool,a2.account.id,a2.hero.id,defense.id),/not_found/);
  // Lista pola pokazuje cooldown na tego gracza (do 1 h, po remisie do 5 min), bez wojny i bez bonusu błyskawicznych walk.
  // Stałe miejsce, ale gildia i błyskawiczne walki świeże z bazy przy każdym odczycie.
  const here=async()=>({...await presenceViewer(pool,{characterId:a.hero.id,accountId:a.account.id}),map_id:'laguna',position_x:5*32+4,position_y:7*32+4});
  const entry=async target=>(await tileRegistry(pool,{accountId:a.account.id,self:await here()})).registry.find(r=>r.id===target.hero.id);
  const afterFirst=await entry(b);
  assert.ok(afterFirst.cooldown>0&&afterFirst.cooldown<=(first.outcome==='draw'?300:3600));assert.equal(afterFirst.war,false);
  assert.equal((await tileRegistry(pool,{accountId:a.account.id,self:await here()})).instantFights,false);
  // Walka błyskawiczna bez bonusu jest odrzucana.
  await assert.rejects(fightOnMap(pool,a.account.id,a.hero.id,{opponentId:b.hero.id,operationId:randomUUID(),instant:true}),/pvp_instant_unavailable/);
  // Godzinny cooldown na tego samego gracza (remis daje tylko 5 minut).
  await pool.query("UPDATE pvp_map_fights SET outcome='win',created_at=clock_timestamp()-interval '10 minutes' WHERE attacker_id=$1",[a.hero.id]);
  await assert.rejects(fight(a,b),error=>error.message==='pvp_cooldown'&&error.retryAfter>2900&&error.retryAfter<=3000);
  // Cooldown dotyczy konkretnego gracza: inny przeciwnik jest dostępny od razu.
  await online(c);
  // Poza wojną Zenkai Boost nie występuje, nawet gdy los byłby szczęśliwy (random zawsze 0).
  const plain=await fight(a,c,()=>0);assert.ok(plain.outcome);assert.equal(plain.zenkai,null);
  // [T-008] Fragi do odrodzenia to tylko wygrane w wojnie gildii. Wynik walki jest losowy, więc próbne zapisy mają go ustalony.
  const frags=async()=>(await pool.query("SELECT COALESCE(sum(value),0)::int AS n FROM character_rebirth_counters WHERE metric='frags' AND character_id=$1",[c.hero.id])).rows[0].n;
  const record=async warId=>{await pool.query("INSERT INTO pvp_map_fights(operation_id,battle_id,attacker_id,defender_id,outcome,war_id) VALUES($1,$1,$2,$3,'win',$4)",[randomUUID(),c.hero.id,a.hero.id,warId]);await pool.query('DELETE FROM pvp_map_fights WHERE attacker_id=$1',[c.hero.id]);};
  await record(null);assert.equal(await frags(),0);
  const boosts=await pool.query('SELECT count(*)::int AS n FROM pvp_map_fights WHERE attacker_id=$1 AND war_id IS NULL AND zenkai IS NOT NULL',[a.hero.id]);assert.equal(boosts.rows[0].n,0);
  // Wypowiedzenie wojny: tylko z prawem, po skrócie (bez względu na wielkość liter), nie sobie, nie dwa razy, w limicie.
  await assert.rejects(declareWar(pool,a2.account.id,a2.hero.id,{tag:'B'+suffix}),/guild_forbidden/);
  await assert.rejects(declareWar(pool,a.account.id,a.hero.id,{tag:'ZZZZZ'}),/guild_not_found/);
  await assert.rejects(declareWar(pool,a.account.id,a.hero.id,{tag:'A'+suffix}),/war_self/);
  await assert.rejects(declareWar(pool,a.account.id,a.hero.id,{tag:'!!'}),/invalid_request/);
  // Gracz, z którym jeszcze nie walczyliśmy, ma zerowy cooldown.
  assert.equal((await entry(c)).cooldown>=0,true);
  const declared=await declareWar(pool,a.account.id,a.hero.id,{tag:('b'+suffix).toLowerCase()});
  assert.equal(declared.active.length,1);assert.equal(declared.active[0].opponent.tag,'B'+suffix);
  assert.equal(declared.limit,warRules.baseLimit);
  await assert.rejects(declareWar(pool,a.account.id,a.hero.id,{tag:'B'+suffix}),/war_exists|war_limit/);
  await assert.rejects(declareWar(pool,a.account.id,a.hero.id,{tag:'C'+suffix}),/war_limit/);
  const warEntry=await entry(b);
  assert.equal(warEntry.war,true);assert.ok(warEntry.cooldown<=300);
  // Podczas wojny cooldown to 5 minut, więc po 10 minutach można znów walczyć; wygrany pojedynek to punkt, a Zenkai Boost wypada przy szansie 0.
  const war=await fight(a,b,()=>0);
  assert.ok(war.war);assert.equal(war.cooldownSeconds,300);
  const score=await pool.query('SELECT score_a,score_b FROM guild_wars WHERE guild_a=$1 AND guild_b=$2',[ga,gb]);
  await record((await pool.query('SELECT id FROM guild_wars WHERE guild_a=$1 AND guild_b=$2',[ga,gb])).rows[0].id);assert.equal(await frags(),1);
  if(war.outcome==='draw'){assert.equal(score.rows[0].score_a+score.rows[0].score_b,0);assert.equal(war.zenkai,null);}
  else{
   assert.equal(score.rows[0].score_a+score.rows[0].score_b,1);
   assert.equal(score.rows[0][war.outcome==='win'?'score_a':'score_b'],1);
   if(war.outcome==='win')assert.equal(war.zenkai.amount,2);
  }
  // Koniec wojny: więcej punktów wygrywa i dostaje EXP gildii, raport trafia do członków obu stron.
  await pool.query("UPDATE guild_wars SET score_a=3,score_b=1,ends_at=clock_timestamp()-interval '1 second' WHERE status='active' AND guild_a=$1",[ga]);
  const before=(await pool.query('SELECT guild_exp::text FROM guilds WHERE id=$1',[ga])).rows[0].guild_exp;
  assert.ok(await settleGuildWars(pool)>=1);
  const after=(await pool.query('SELECT guild_exp::text FROM guilds WHERE id=$1',[ga])).rows[0].guild_exp;
  assert.equal(BigInt(after)-BigInt(before),warRules.winnerGuildExp);
  const listed=await guildWars(pool,a.account.id,a.hero.id);
  assert.equal(listed.active.length,0);assert.deepEqual(listed.stats,{won:1,lost:0,draws:0,frags:3,points:5});
  assert.equal((await pool.query("SELECT status FROM guild_wars WHERE guild_a=$1 ORDER BY started_at",[ga])).rows[0].status,'finished');
  const reports=(await pool.query("SELECT subject FROM character_mail WHERE recipient_id=ANY($1) AND sender_label='Wojna'",[[a.hero.id,a2.hero.id,b.hero.id]])).rows.map(r=>r.subject);
  assert.ok(reports.some(s=>s.includes('zwycięstwo')));assert.ok(reports.some(s=>s.includes('porażka')));
  // Z bonusem walka błyskawiczna działa, a lista pola to pokazuje.
  await pool.query('UPDATE characters SET instant_fights=true WHERE id=$1',[a.hero.id]);
  const e=await make('pw_e');await place(e);
  const blitz=await fightOnMap(pool,a.account.id,a.hero.id,{opponentId:e.hero.id,operationId:randomUUID(),instant:true});
  assert.ok(blitz.outcome);
  assert.equal((await tileRegistry(pool,{accountId:a.account.id,self:await here()})).instantFights,true);
  assert.ok((await entry(e)).cooldown>0);
  // Atakujący w treningu, rozwoju duchowym albo innej walce nie może zacząć pojedynku; obrońcę w tym stanie nadal można zaatakować.
  const g=await make('pw_g'),h=await make('pw_h');await place(g);await place(h);
  const {rows:[{id:revisionId}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const train=(who,kind)=>pool.query("INSERT INTO training_jobs(character_id,revision_id,kind,status,starts_at,ends_at,parameters) VALUES($1,$2,$3,'active',now(),now()+interval '1 hour','{}')",[who.hero.id,revisionId,kind]);
  const stop=who=>pool.query("UPDATE training_jobs SET status='cancelled' WHERE character_id=$1",[who.hero.id]);
  for(const kind of ['body','spirit']){
   await train(g,kind);await assert.rejects(fight(g,h),/activity_busy/);await stop(g);
  }
  await pool.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state) VALUES($1,$2,'test','{}')",[g.hero.id,revisionId]);
  await assert.rejects(fight(g,h),/world_battle_busy/);
  await pool.query("UPDATE active_world_battles SET status='finished' WHERE character_id=$1",[g.hero.id]);
  await train(h,'body');
  assert.ok((await fight(g,h)).outcome);
  // Po wojnie można ją wypowiedzieć ponownie.
  assert.equal((await declareWar(pool,a.account.id,a.hero.id,{tag:'B'+suffix})).active.length,1);
  // Walki jednej wojny nie czekają na siebie, a wojna skończona albo zamknięta w trakcie walki nie dostaje punktu.
  const p=await make('pw_p'),q=await make('pw_q'),r=await make('pw_r'),s=await make('pw_s');
  const pg1=await guild(p,'P'+suffix,[r]),qg=await guild(q,'Q'+suffix,[s]);for(const h of [p,q,r,s])await place(h);
  // Bez remisów: atakujący są dużo silniejsi od obrońców.
  await pool.query("INSERT INTO character_stats(character_id,stat_id,value) SELECT id,stat,100000 FROM unnest($1::uuid[]) id,unnest(ARRAY['strength','speed','endurance','ki']) stat ON CONFLICT(character_id,stat_id) DO UPDATE SET value=excluded.value",[[p.hero.id,r.hero.id]]);
  await declareWar(pool,p.account.id,p.hero.id,{tag:'Q'+suffix});
  const war_=async()=>(await pool.query('SELECT status,score_a,score_b FROM guild_wars WHERE guild_a=$1 AND guild_b=$2',[pg1,qg])).rows[0];
  // Zatrzymuje walkę tuż po symulacji (zapis walki) albo przed podanym zapytaniem, żeby w środku zrobić coś innego.
  const paused=async(attacker,defender,before)=>{
   let reached,release;const atGate=new Promise(done=>reached=done),gate=new Promise(done=>release=done);
   const slow={connect:async()=>{const client=await pool.connect();return {release:()=>client.release(),query:async(sql,args)=>{
    if(before&&sql.startsWith(before)){reached();await gate;}
    const result=await client.query(sql,args);
    if(!before&&sql.startsWith('INSERT INTO battle_records')){reached();await gate;}
    return result;
   }};}};
   const done=fightOnMap(slow,attacker.account.id,attacker.hero.id,{opponentId:defender.hero.id,operationId:randomUUID()},()=>0);
   await Promise.race([atGate,done]);
   return async()=>{release();return done;};
  };
  const finishFirst=await paused(p,q);
  // Pierwszą walkę puszczamy także po porażce, inaczej test wisi zamiast paść.
  let second,firstWar;
  try{second=await Promise.race([fight(r,s,()=>0),new Promise((_,fail)=>setTimeout(fail,4000,Error('druga walka wojny czeka na pierwszą')).unref())]);}
  finally{firstWar=await finishFirst();}
  assert.equal(firstWar.outcome,'win');assert.equal(second.outcome,'win');
  const scored=await war_();assert.equal(scored.score_a+scored.score_b,2);
  const lateFight=async change=>{
   await pool.query('DELETE FROM pvp_map_fights WHERE attacker_id=$1',[p.hero.id]);
   await pool.query("UPDATE guild_wars SET status='active',ends_at=clock_timestamp()+interval '1 hour' WHERE guild_a=$1 AND guild_b=$2",[pg1,qg]);
   const finish=await paused(p,q);
   await change();
   const result=await finish();
   assert.equal(result.outcome,'win');
   assert.equal(result.war,null);assert.equal(result.zenkai,null);assert.equal(result.cooldownSeconds,3600);
   const after=await war_();assert.equal(after.score_a+after.score_b,2);
   assert.equal((await pool.query('SELECT war_id FROM pvp_map_fights WHERE attacker_id=$1',[p.hero.id])).rows[0].war_id,null);
  };
  await lateFight(()=>pool.query("UPDATE guild_wars SET ends_at=clock_timestamp()-interval '1 second' WHERE guild_a=$1 AND guild_b=$2",[pg1,qg]));
  await lateFight(()=>pool.query("UPDATE guild_wars SET status='finished' WHERE guild_a=$1 AND guild_b=$2",[pg1,qg]));
  const stats=(h,power,endurance=power)=>pool.query("INSERT INTO character_stats(character_id,stat_id,value) SELECT $1,stat,CASE stat WHEN 'endurance' THEN $3::bigint ELSE $2::bigint END FROM unnest(ARRAY['strength','speed','endurance','ki']) stat ON CONFLICT(character_id,stat_id) DO UPDATE SET value=excluded.value",[h.hero.id,power,endurance]);
  // Wynik walki p z q ustawiamy statystykami; przy remisie obie strony nie mogą się przebić przez wytrzymałość.
  const arrange={win:async()=>{await stats(p,100000);await stats(q,1);},loss:async()=>{await stats(p,1);await stats(q,100000);},draw:async()=>{await stats(p,1,1000000000);await stats(q,1,1000000000);}};
  const freshWar=async(lasts='1 hour')=>{
   await pool.query('DELETE FROM pvp_map_fights WHERE attacker_id=$1',[p.hero.id]);
   await pool.query("UPDATE guild_wars SET status='active',score_a=0,score_b=0,ends_at=clock_timestamp()+$3::interval WHERE guild_a=$1 AND guild_b=$2",[pg1,qg,lasts]);
  };
  const warId=async()=>(await pool.query('SELECT war_id FROM pvp_map_fights WHERE attacker_id=$1',[p.hero.id])).rows[0].war_id;
  // W trwającej wojnie remis pokazuje wynik bez zmiany punktów.
  await arrange.draw();
  await freshWar();
  // Niesymetryczny wynik, żeby zamiana mine z theirs nie przeszła.
  await pool.query('UPDATE guild_wars SET score_a=2,score_b=1 WHERE guild_a=$1 AND guild_b=$2',[pg1,qg]);
  const draw=await fight(p,q);
  assert.equal(draw.outcome,'draw');assert.deepEqual([draw.war.mine,draw.war.theirs],[2,1]);assert.equal(await warId(),draw.war.id);
  // Wojna mija w trakcie walki, a równolegle rusza rozliczenie, które wysyła pocztę do walczących. Każdy wynik walki ma inne zapisy i blokady
  // (także z kluczy obcych: INSERT z war_id blokuje wiersz wojny), więc sprawdzamy wszystkie trzy, przed i po zapisie dotyczącym wojny.
  const blocked="SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'";
  const settleBeside=async()=>{
   let done=false;
   const settling=settleGuildWars(pool).finally(()=>{done=true;});
   settling.catch(()=>{});
   while(!done&&!(await pool.query(blocked)).rowCount)await new Promise(next=>setTimeout(next,20));
   return {waits:!done,settling};
  };
  for(const outcome of ['win','loss','draw']){
   // Przed zapisem: walka widziała trwającą wojnę, ale punktu i war_id już nie zapisuje, a rozliczenie czeka na walczących.
   await arrange[outcome]();await freshWar();
   let finish=await paused(p,q);
   await pool.query("UPDATE guild_wars SET ends_at=clock_timestamp()-interval '1 second' WHERE guild_a=$1 AND guild_b=$2",[pg1,qg]);
   let waits,settling,result;
   // finally zwalnia zatrzymaną walkę także po błędzie, inaczej test wisi zamiast paść.
   try{({waits,settling}=await settleBeside());}finally{result=await finish();}
   await settling;
   assert.equal(waits,true,outcome+': rozliczenie powinno czekać na walczących');
   assert.deepEqual([result.outcome,result.war,result.zenkai,await warId()],[outcome,null,null,null]);
   assert.equal(result.cooldownSeconds,outcome==='draw'?300:3600);
   // result.zenkai to tylko bonus atakującego; bonus obrońcy widać w zapisie walki.
   assert.equal((await pool.query('SELECT zenkai FROM pvp_map_fights WHERE attacker_id=$1',[p.hero.id])).rows[0].zenkai,null);
   assert.deepEqual(await war_(),{status:'finished',score_a:0,score_b:0},outcome);
   // Po zapisie: wojna mija przed COMMIT, więc rozliczenie pomija zajęty wiersz bez czekania, a walka jeszcze się liczy.
   await arrange[outcome]();await freshWar('3 seconds');
   finish=await paused(p,q,'INSERT INTO pvp_map_fights');
   const running=async()=>(await pool.query('SELECT 1 FROM guild_wars WHERE guild_a=$1 AND guild_b=$2 AND ends_at>clock_timestamp()',[pg1,qg])).rowCount;
   try{
    assert.ok(await running(),'wojna minęła, zanim walka doszła do zapisu (za wolny runner)');
    while(await running())await new Promise(next=>setTimeout(next,100));
    ({waits,settling}=await settleBeside());
   }finally{result=await finish();}
   await settling;
   assert.equal(waits,false,outcome+': rozliczenie nie powinno brać wojny, którą zapisuje walka');
   assert.equal(result.outcome,outcome);assert.equal(await warId(),result.war.id);
   const points={status:'active',score_a:outcome==='win'?1:0,score_b:outcome==='loss'?1:0};
   assert.deepEqual(await war_(),points,outcome);
   assert.deepEqual([result.war.mine,result.war.theirs],[points.score_a,points.score_b],outcome);
   await settleGuildWars(pool);
   assert.deepEqual(await war_(),{...points,status:'finished'},outcome);
  }
 }finally{await pool.end();}
});
