// Podbój planet, etap 2: atak gildii na planetę, kontrola planet i codzienna wypłata o 20:00 (czasu polskiego) do banku gildyjnego.
// Zasady: bez kontroli broni NPC (statystyki × wartość planety); kontrolowaną planetę broni gildia kontrolująca sumą swoich członków na planecie,
// a jeśli nikogo tam nie ma, planeta jest przejmowana bez walki. Wygrany atak daje kontrolę, remis rozstrzyga procent zadanych obrażeń, a przy równym wyniku wygrywa obrońca.
import {resolveRecordedDuel} from '../battle/duel-service.mjs';
import {squadParticipants,planetWinner} from '../battle/guild-squad.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {deliverMail} from './mail.mjs';
import {recordGuildActivity} from './guild-activity.mjs';
import {battleParticipants,battleAction} from '../battle/battle-report.mjs';
import {conquestPlanets,planetLimit,actor,canTeleportRight,lastPayout,guildHqEffects} from './guild-planets.mjs';
import {planetGuardBase} from './guild-hq-rules.mjs';
export const conquestRules=Object.freeze({attackCooldownSeconds:60});
const bySlug=new Map(conquestPlanets.map(p=>[p.id,p]));
export async function attackPlanet(pool,accountId,id,planetId,random=undefined){
 const planet=typeof planetId==='string'?bySlug.get(planetId):null;
 if(!planet)throw Error('planet_unknown');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  // Ataki na tę samą planetę idą po kolei, więc druga gildia zawsze walczy z aktualnym kontrolerem.
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['planet:'+planet.id]);
  const me=await actor(c,accountId,id,true);
  if(!me.guild_id||!canTeleportRight(me))throw Error('guild_forbidden');
  const {rows:[last]}=await c.query('SELECT extract(epoch FROM clock_timestamp()-created_at)::float AS age FROM planet_battles WHERE attacker_guild=$1 ORDER BY created_at DESC LIMIT 1',[me.guild_id]);
  if(last&&last.age<conquestRules.attackCooldownSeconds){const error=Error('attack_cooldown');error.retryAfter=Math.ceil(conquestRules.attackCooldownSeconds-last.age);throw error;}
  const {rows:[mine]}=await c.query('SELECT leader_id,tag FROM guilds WHERE id=$1',[me.guild_id]);
  const {rows:[control=null]}=await c.query('SELECT pc.guild_id,g.tag,g.leader_id FROM planet_control pc JOIN guilds g ON g.id=pc.guild_id WHERE pc.planet_id=$1 FOR UPDATE OF pc',[planet.id]);
  if(control?.guild_id===me.guild_id)throw Error('planet_owned');
  const own=await guildHqEffects(c,me.guild_id);
  if(!own.voyages)throw Error('hq_voyages');
  const {rows:attackers}=await c.query('SELECT p.character_id FROM planet_presence p JOIN characters ch ON ch.id=p.character_id WHERE p.planet_id=$1 AND p.guild_id=$2 AND ch.deleted_at IS NULL ORDER BY p.character_id',[planet.id,me.guild_id]);
  if(!attackers.length)throw Error('no_warriors');
  if((await c.query('SELECT count(*)::int AS n FROM planet_control WHERE guild_id=$1',[me.guild_id])).rows[0].n>=planetLimit+own.extraPlanets)throw Error('planet_limit');
  const defenders=control?(await c.query('SELECT p.character_id FROM planet_presence p JOIN characters ch ON ch.id=p.character_id WHERE p.planet_id=$1 AND p.guild_id=$2 AND ch.deleted_at IS NULL ORDER BY p.character_id',[planet.id,control.guild_id])).rows:[];
  let result,battleId=null,squads=null,detail={attackers:attackers.length,defenders:defenders.length};
  // Obrońca z kwatery broni planety, na której kontrolująca gildia nikogo nie ma.
  const guard=control&&!defenders.length?(await guildHqEffects(c,control.guild_id)).defenderLevel:0;
  if(control&&!defenders.length&&!guard){
   // Gildia kontrolująca nie ma na planecie nikogo (obrońca gildyjny pojawi się później), więc planeta przechodzi bez walki.
   result='takeover';
  }else{
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!revision)throw Error('missing_content');
   const attackerIds=attackers.map(r=>r.character_id),defenderIds=defenders.map(r=>r.character_id);
   for(const characterId of [...attackerIds,...defenderIds])await settleSpiritJob(c,characterId);
   squads=await squadParticipants(c,{attackerIds,defenderIds:control&&!guard?defenderIds:null,npcValue:guard?5*guard:control?null:planet.value,...(guard?{npcBase:planetGuardBase}:{}),revisionId:revision.id});
   const battle=await resolveRecordedDuel(c,{characterId:me.id,revisionId:revision.id,mode:'pvp',presetParticipants:{player:squads.player,enemy:squads.enemy},skipReport:true},random);
   battleId=battle.battleId;
   result=planetWinner(battle,{attackerHp:squads.attackerHp,defenderHp:squads.defenderHp})==='attacker'?'win':'loss';
   detail={attackers:squads.attackerSize,defenders:squads.defenderSize,outcome:battle.outcome,rounds:battle.rounds};
  }
  await c.query('INSERT INTO planet_battles(planet_id,attacker_guild,defender_guild,attacker_character,battle_id,result) VALUES($1,$2,$3,$4,$5,$6)',[planet.id,me.guild_id,control?.guild_id??null,me.id,battleId,result]);
  // Dziennik aktywności gildii atakującej: wynik ataku na planetę.
  await recordGuildActivity(c,me.guild_id,mine.leader_id??me.id,'planet_attack',{planet:planet.name,success:result!=='loss'});
  // Raport z walki dla tego, kto kliknął atak (także po wygranej): klik odtwarza przebieg. Przeciwnik to obrońca NPC albo gildia kontrolująca.
  if(battleId){
   const enemyName=control?'Obrońcy planety ['+control.tag+']':'Obrońca planety '+planet.name;
   const participants=await battleParticipants(c,{characterId:me.id,enemyName});
   const words={win:'wygrana',loss:'porażka'}[result];
   await deliverMail(c,{recipientId:me.id,senderLabel:'Raport',kind:'report',subject:('Atak na planetę '+planet.name+': '+words).slice(0,200),body:'Kliknij raport, aby zobaczyć przebieg walki.',action:battleAction(battleId,participants,{role:'attack',result:result==='win'?'win':'loss'})});
  }
  if(result!=='loss'){
   await c.query('INSERT INTO planet_control(planet_id,guild_id,taken_at) VALUES($1,$2,now()) ON CONFLICT(planet_id) DO UPDATE SET guild_id=EXCLUDED.guild_id,taken_at=now()',[planet.id,me.guild_id]);
   // Dotychczasowy kontroler dowiaduje się o utracie planety z dziennika aktywności swojej gildii.
   if(control?.leader_id)await recordGuildActivity(c,control.guild_id,control.leader_id,'planet_lost',{planet:planet.name,by:mine.tag??null});
  }
  await c.query('COMMIT');
  return {ok:true,result,planetId:planet.id,planetName:planet.name,battleId,defender:control?{tag:control.tag}:null,...detail,cooldownSeconds:conquestRules.attackCooldownSeconds};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
// Wypłata: raz na dobę o 20:00 czasu polskiego każda gildia dostaje do banku sumę wartości planet, które kontroluje w tym momencie.
// Pierwsze uruchomienie tylko zapamiętuje ostatni 20:00, więc nic nie jest wypłacane wstecz; po przerwie serwera wypłacana jest jedna doba.
export async function settlePlanetPayout(pool,now=Date.now()){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const due=new Date(lastPayout(now));
  await c.query('INSERT INTO planet_payout_state(singleton,last_paid_at) VALUES(true,$1) ON CONFLICT DO NOTHING',[due]);
  const {rows:[state]}=await c.query('SELECT last_paid_at FROM planet_payout_state WHERE singleton FOR UPDATE');
  if(state.last_paid_at>=due){await c.query('COMMIT');return 0;}
  const {rows}=await c.query('SELECT guild_id,array_agg(planet_id) AS planets FROM planet_control GROUP BY guild_id');
  let paid=0;
  for(const row of rows){
   const bonus=(await guildHqEffects(c,row.guild_id)).voyages;
   const value=slug=>bySlug.has(slug)?bySlug.get(slug).value+bonus:0;
   const amount=row.planets.reduce((sum,slug)=>sum+value(slug),0);
   if(amount<=0)continue;
   await c.query('UPDATE guilds SET zeni_balance=zeni_balance+$2 WHERE id=$1',[row.guild_id,amount]);
   await c.query('INSERT INTO planet_payouts(guild_id,amount,planets,paid_at) VALUES($1,$2,$3,$4)',[row.guild_id,amount,row.planets,due]);
   // „Gratulacje! Twoja planeta … zarobiła dzisiaj … zeni!” osobno dla każdej planety, w dzienniku aktywności gildii.
   const {rows:[leader]}=await c.query('SELECT leader_id FROM guilds WHERE id=$1',[row.guild_id]);
   if(leader?.leader_id)for(const slug of row.planets)if(bySlug.has(slug))await recordGuildActivity(c,row.guild_id,leader.leader_id,'planet_payout',{planet:bySlug.get(slug).name,amount:value(slug)});
   paid++;
  }
  await c.query('UPDATE planet_payout_state SET last_paid_at=$1 WHERE singleton',[due]);
  await c.query('COMMIT');return paid;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
