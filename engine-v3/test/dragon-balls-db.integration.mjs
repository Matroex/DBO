import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {planetMapId} from '../src/character/guild-planets.mjs';
import {DragonBallService,miniItemId,reachableTiles} from '../src/character/dragon-balls.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {changeGuildEconomy,guildEconomy} from '../src/character/guild-economy.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {loadTrainingModifiers} from '../src/character/training-service.mjs';
import {claimWorldLoot} from '../src/battle/world-loot-claim.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';
import {once} from 'node:events';
import {makeServer} from '../src/server.mjs';

// Mapa 320×320 ze ścianą na x=160: prawa połowa jest odcięta od startu.
const geometry={width:320,height:320,blocked:[[160,0,192,320]],complete:true};
const map={id:'test-a',spawn:{x:48,y:48},geometry};

test('dragon balls only land where a player can walk',()=>{
 const tiles=reachableTiles(map);
 assert.ok(tiles.length>0);
 assert.ok(tiles.every(t=>t.x<160),'no tile behind or inside the wall');
 assert.deepEqual(reachableTiles({...map,geometry:{...geometry,complete:false}}),[]);
});

test('seven shared balls: pickup, fights, wishes, miniature balls and dragon coin deposit',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const make=async(login,power)=>{
   const account=await auth.register(login+suffix,'test-password'),hero=await chars.create(account.id,{name:login+' '+suffix,raceId:'saiyan'});
   for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=$3',[hero.id,stat,power]);
   return {account:account.id,id:hero.id};
  };
  const strong=await make('db_s',100000),weak=await make('db_w',1);
  const service=new DragonBallService(pool,{loadMaps:async()=>[{id:'test-a'},{id:planetMapId('ziemia')}],loadMap:async(_c,id)=>id==='test-a'?map:null});
  const quests=new QuestService(pool,{dragonBalls:service});
  const view=who=>service.view(who.account,who.id);
  const balls=async()=>(await pool.query('SELECT * FROM dragon_balls ORDER BY star')).rows;

  let v=await view(strong);
  assert.equal(v.balls.length,7);assert.ok(v.balls.every(b=>b.holder===null));assert.equal(v.canWish,false);
  assert.ok((await balls()).every(b=>b.map_id==='test-a'&&b.x<160),'never on a planet or behind a wall');

  // Podnoszenie z ziemi: tylko z bliska, a kula nie trafia do ekwipunku.
  const [first]=await balls();
  const stand=(who,x,y)=>pool.query("UPDATE character_world_location SET map_id='test-a',position_x=$2,position_y=$3 WHERE character_id=$1",[who.id,x,y]);
  await stand(weak,first.x,first.y);await stand(strong,first.x,first.y);
  assert.ok((await quests.pickups(weak.account,weak.id)).some(p=>p.id==='dragon-ball-1'&&p.image==='assets/items/smocza-kula-1.png'));
  // [M21] Kulę bez miejsca układa także pierwszy odczyt przedmiotów na mapie: to zapis, więc nie idzie odczytem tylko do czytania.
  await pool.query('UPDATE dragon_balls SET holder_id=NULL,map_id=NULL,x=NULL,y=NULL WHERE star=7');
  await quests.pickups(weak.account,weak.id);
  assert.equal((await balls())[6].map_id,'test-a');
  await stand(weak,first.x+100,first.y);
  await assert.rejects(quests.pickup(weak.account,weak.id,'dragon-ball-1'),/pickup_out_of_range/);
  await stand(weak,first.x,first.y);
  await quests.pickup(weak.account,weak.id,'dragon-ball-1');
  await assert.rejects(quests.pickup(strong.account,strong.id,'dragon-ball-1'),/pickup_missing/);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id LIKE 'smocza-kula-%'",[weak.id])).rows[0].n,0);
  v=await view(strong);
  assert.equal(v.balls[0].holder,'db_w '+suffix);assert.equal(v.balls[0].mine,false);

  // Atak: wygrana przejmuje kulę, po każdym ataku godzina przerwy.
  await assert.rejects(service.attack(weak.account,weak.id,1),/ball_own/);
  await assert.rejects(service.attack(strong.account,strong.id,2),/ball_not_held/);
  const won=await service.attack(strong.account,strong.id,1);
  assert.equal(won.won,true);
  assert.equal((await balls())[0].holder_id,strong.id);
  const lost=await service.attack(weak.account,weak.id,1);
  assert.equal(lost.won,false);
  assert.equal((await balls())[0].holder_id,strong.id);
  await assert.rejects(service.attack(weak.account,weak.id,1),e=>e.message==='attack_cooldown'&&e.retryAfter>3500);
  assert.ok((await view(weak)).cooldownSeconds>3500);

  // Życzenie: dopiero z 7 kulami; bonus na zawsze, potem 168 godzin przerwy.
  await assert.rejects(service.wish(strong.account,strong.id,'strength'),/balls_missing/);
  await pool.query('UPDATE dragon_balls SET holder_id=$1,map_id=NULL,x=NULL,y=NULL',[strong.id]);
  assert.equal((await view(strong)).canWish,true);
  const stat=async id=>Number((await pool.query('SELECT value FROM character_stats WHERE character_id=$1 AND stat_id=$2',[strong.id,id])).rows[0]?.value??0);
  await service.wish(strong.account,strong.id,'strength');
  assert.equal(await stat('strength'),100003,'level 1: 1×1+2×1');
  v=await view(strong);
  assert.ok(v.dormantSeconds>167*3600);assert.ok(v.balls.every(b=>b.holder===null));
  assert.equal(v.history[0].wish,'Większą siłę! +3');assert.equal(v.history[0].name,'db_s '+suffix);
  assert.ok((await balls()).every(b=>b.map_id===null),'sleeping balls are not on any map');
  await pool.query("UPDATE dragon_ball_state SET dormant_until=clock_timestamp()-interval '1 second'");
  await view(strong);
  assert.ok((await balls()).every(b=>b.map_id==='test-a'));

  // Kula po usuniętej postaci wraca na mapę.
  await pool.query('UPDATE dragon_balls SET holder_id=$1,map_id=NULL,x=NULL,y=NULL WHERE star=7',[weak.id]);
  await pool.query('UPDATE characters SET account_id=NULL,deleted_account_id=$2,deleted_at=now() WHERE id=$1',[weak.id,weak.account]);
  await view(strong);
  const seventh=(await balls())[6];
  assert.equal(seventh.holder_id,null);assert.equal(seventh.map_id,'test-a');

  // Bonusy HP i treningu są czytane przez statystyki postaci.
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const client=await pool.connect();
  try{
   const before=await loadPlayerSnapshot(client,strong.id,revision.id);
   for(const [id,value] of [['wishMaxHp',50],['wishTrainingBase',10]])await client.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[strong.id,id,value]);
   const after=await loadPlayerSnapshot(client,strong.id,revision.id);
   assert.ok(after.maxHp>before.maxHp);
   assert.equal((await loadTrainingModifiers(client,strong.id,revision.id)).flatBase,10);
  }finally{client.release();}

  // Miniaturowe kule z łupu trafiają do plecaka i stamtąd zużywa je życzenie.
  const battleId=randomUUID();
  await pool.query("INSERT INTO active_world_battles(id,character_id,encounter_id,revision_id,status,state) VALUES($1,$2,'test',$3,'finished',$4::jsonb)",[battleId,strong.id,revision.id,JSON.stringify({pendingLoot:[{definitionId:miniItemId,qualityId:'common',quantity:2}]})]);
  await claimWorldLoot(pool,{characterId:strong.id,battleId,accountId:strong.account});
  assert.equal((await view(strong)).mini.quantity,2);
  const inBag=async()=>Number((await pool.query('SELECT COALESCE(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND bag_slot IS NOT NULL',[strong.id,miniItemId])).rows[0].n);
  assert.equal(await inBag(),2);
  const client2=await pool.connect();
  try{await client2.query('UPDATE inventory_items SET quantity=quantity+13 WHERE character_id=$1 AND definition_id=$2',[strong.id,miniItemId]);}finally{client2.release();}
  await assert.rejects(service.miniWish(strong.account,strong.id,'ki',3),/balls_missing/);
  await assert.rejects(service.miniWish(strong.account,strong.id,'drop',1),/invalid_request/);
  const ki=await stat('ki');
  await service.miniWish(strong.account,strong.id,'ki',2);
  assert.equal(await stat('ki'),ki+4,'2 sets × (1+1)');
  assert.equal((await view(strong)).mini.quantity,1);
  assert.equal(await inBag(),1);

  // Karta w grze pyta przez HTTP, więc adres musi być wpięty w serwer.
  const server=makeServer({pool}).listen(0,'127.0.0.1');
  await once(server,'listening');
  try{
   const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/characters/'+strong.id+'/dragon-balls');
   assert.equal(response.status,401);
  }finally{server.close();}

  // Smocze Monety w Depozycie gildii.
  const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Kule '+suffix,'K'+suffix.slice(-3).toUpperCase(),strong.id]);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,strong.id]);
  const coins=await pool.connect();
  try{await coins.query('BEGIN');await changeWallet(coins,{characterId:strong.id,currencyId:'dragon_coin',delta:10n,operationId:randomUUID(),reason:'test'});await coins.query('COMMIT');}finally{coins.release();}
  const input={action:'deposit_dragon_coin',amount:'7',operationId:randomUUID()};
  await changeGuildEconomy(pool,strong.account,strong.id,input);
  assert.equal((await changeGuildEconomy(pool,strong.account,strong.id,input)).replayed,true);
  await assert.rejects(changeGuildEconomy(pool,strong.account,strong.id,{action:'deposit_dragon_coin',amount:'4',operationId:randomUUID()}),/Insufficient funds|insufficient_funds/);
  const economy=(await guildEconomy(pool,strong.account,strong.id)).economy;
  assert.equal(economy.coins,'7');assert.equal(economy.personalCoins,'7');assert.equal(economy.zeni,'0');
 }finally{await pool.end();}
});
