import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {PowerTowerService} from '../src/character/power-tower.mjs';
import {SpiritService} from '../src/character/spirit-session.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {FishingService} from '../src/character/fishing.mjs';
import {HunterService} from '../src/character/hunter.mjs';
import {DailyActivityService,recordDailyActivity} from '../src/character/daily-activities.mjs';
import {deliverMail,claimMailAttachment} from '../src/character/mail.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {changeCards} from '../src/character/cards.mjs';
import {playCards,cardPlayView} from '../src/character/card-play.mjs';
import {attemptCraft,listCrafts,finishCraft} from '../src/inventory/craft.mjs';
import {add} from '../src/inventory/usable-items.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {emptyHunterRules} from '../src/content/hunter-rules.mjs';
import {legacyTrainingRules} from '../src/character/training.mjs';
import {groupBossDefaults,groupBossStats} from '../src/content/world-boss-rules.mjs';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {tickGroupBosses,claimGroupBossReward} from '../src/battle/group-boss.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {settleTournament} from '../src/battle/tournament-settlement.mjs';
import {isEndlessEquipment} from '../dist/domain/item-scaling.js';
import {studioPublisher,patchDefinition} from './helpers/publish-during-activity.mjs';

// Rejestr wszystkiego, co trwa w chwili publikacji i trzyma treść ze startu. Każdy wpis: start, publikacja
// w trakcie, rozliczenie albo zakończenie. Bramka na końcu czyta schemat bazy: tabela, która może trzymać
// wersję treści albo migawkę (revision_id lub jsonb), musi mieć wpis w rejestrze albo powód zwolnienia.
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
test.after(()=>pool.end());
const rows=async(sql,args)=>(await pool.query(sql,args)).rows;
const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};

const publishedRevision=async()=>(await rows("SELECT id FROM content_revisions WHERE status='published'"))[0].id;
const definition=async(kind,id)=>(await rows('SELECT data FROM content_definitions WHERE revision_id=$1 AND kind=$2 AND definition_id=$3',[await publishedRevision(),kind,id]))[0]?.data;

let publisher;
async function publish(change){
 publisher??=studioPublisher(pool,(await new AuthService(pool).register('pub_'+randomUUID().slice(0,8),'test-password')).id);
 return (await publisher)(change);
}
const patch=(kind,id,data)=>publish(patchDefinition(kind,id,data));
const rules=(id,data)=>patch('combat_rules',id,data);

async function hero({level=50}={}){
 const account=await new AuthService(pool).register('ap_'+randomUUID().slice(0,8),'test-password');
 const {id}=await new CharacterService(pool).create(account.id,{name:'Ap '+randomUUID().slice(0,8),raceId:'saiyan'});
 await pool.query('UPDATE characters SET level=$2 WHERE id=$1',[id,level]);
 await pool.query('UPDATE character_stats SET value=100000 WHERE character_id=$1',[id]);
 return {account:account.id,id};
}
const give=(h,definitionId,quantity=1)=>tx(async c=>add(c,h.id,await publishedRevision(),definitionId,quantity));
const gold=(h,amount)=>tx(c=>changeWallet(c,{characterId:h.id,currencyId:'gold',delta:BigInt(amount),operationId:randomUUID(),reason:'test'}));
const owned=async(h,definitionId)=>Number((await rows('SELECT COALESCE(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[h.id,definitionId]))[0].n);
const place=(h,mapId,x=100,y=100)=>pool.query('INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,$3,$4,now()) ON CONFLICT(character_id) DO UPDATE SET map_id=excluded.map_id,position_x=excluded.position_x,position_y=excluded.position_y,position_at=now()',[h.id,mapId,x,y]);
const shift=(table,h,interval)=>pool.query(`UPDATE ${table} SET starts_at=starts_at-$2::interval,ends_at=ends_at-$2::interval WHERE character_id=$1`,[h.id,interval]);

// ---- Walki świata ----
const mountain={id:'mountainLake',name:'Górskie Jezioro',sizeX:50,sizeY:30,mobs:{x:320,y:320,label:'Moby'},dungeon:{x:100,y:100,label:'Wieża'}};
const world=new WorldService(pool,{buildStart:buildWorldStart,buildContext:buildWorldContext,calculateKill:calculateWorldKill});
const dungeonWorld=new WorldService(pool,{buildStart:(c,request,now)=>buildWorldStart(c,request,now,{enforceAccess:true,loadMap:async()=>mountain}),buildContext:buildWorldContext,calculateKill:calculateWorldKill});

// Broń z limitem ulepszeń na postaci; publikacja podnosi limit, a broń idzie ponad stary.
async function fighter(){
 const h=await hero();
 await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) VALUES($1,'forest-roshi',$2,1)",[h.id,await publishedRevision()]);
 const weapons=await rows("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND data->>'slot'='bron' AND data->>'stackable'='false' AND data->'qualityIds' ? 'common' AND coalesce(data->>'category','pvm')='pvm' AND NOT data ? 'requiredRaceId' ORDER BY definition_id",[await publishedRevision()]);
 const {definition_id:weapon}=weapons.find(w=>!isEndlessEquipment(w.data));
 await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot) VALUES($1,$2,'common',1,'main:bron')",[h.id,weapon]);
 return h;
}
async function raiseLimit(h){
 const {maxUpgrade}=await definition('combat_rules','item_scaling');
 await rules('item_scaling',{maxUpgrade:maxUpgrade+5});
 await pool.query("UPDATE inventory_items SET upgrade_level=$2 WHERE character_id=$1 AND equipment_slot='main:bron'",[h.id,maxUpgrade+3]);
}
const battleHold="SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'";
const battle=(service,begin,extra={})=>({
 holds:{active_world_battles:battleHold,...extra},
 hero:fighter,
 async start(h){
  const started=await begin(h);
  // Cofamy start o minutę, żeby rozliczenie miało co policzyć.
  await pool.query("UPDATE active_world_battles SET state=state||jsonb_build_object('started',(state->>'started')::numeric-60000,'processedThrough',(state->>'processedThrough')::numeric-60000) WHERE id=$1",[started.id]);
  return started;
 },
 change:raiseLimit,
 async finish(h,{id}){
  await service.settle(h.account,h.id,id);
  assert.equal((await service.stop(h.account,h.id,id)).status,'finished');
 },
});

const heldQuest="SELECT 1 FROM character_quest_progress WHERE character_id=$1 AND NOT completed";
const quests=new QuestService(pool,{loadMap:async(_c,id)=>({id,spawn:{x:100,y:100},geometry:{complete:true,width:640,height:480,blocked:[]}})});
const questStep=async(questId,index,data)=>{
 const quest=await definition('quest',questId),steps=quest.steps.slice();
 steps[index]={...steps[index],...data};
 await patch('quest',questId,{steps});
};

const cardList=Array.from({length:12},(_,i)=>({id:'p'+i,name:'p'+i,kind:'warrior',color:'yellow',cost:1,power:1000,rarity:'common',text:''}));
// Włączone karty wymagają po jednej karcie każdej losowanej rzadkości.
const spareCards=['uncommon','rare','very_rare','super_rare'].map((rarity,i)=>({...cardList[0],id:'r'+i,name:'r'+i,rarity}));
async function cardPlayers(){
 if(!(await definition('combat_rules','card_rules')).enabled)await rules('card_rules',{enabled:true,cards:[...cardList,...spareCards]});
 const make=async()=>{
  const h=await hero();
  await tx(c=>changeCards(c,h.account,h.id,{action:'starter'}));
  const [{id,name}]=await rows('SELECT d.id,ch.name FROM character_card_decks d JOIN characters ch ON ch.id=d.character_id WHERE ch.id=$1',[h.id]);
  return {...h,deck:id,name};
 };
 return {a:await make(),b:await make()};
}
const strongerCards=()=>rules('card_rules',{cards:[...cardList,...spareCards].map(card=>({...card,power:card.power+1000}))});
const send=(who,input,now)=>playCards(pool,who.account,who.id,input,now);
async function surrender(who,now){
 const {game}=await cardPlayView(pool,who.account,who.id,now);
 await send(who,{action:'move',gameId:game.id,move:{type:'surrender'}},now);
 assert.equal((await rows('SELECT status FROM card_games WHERE id=$1',[game.id]))[0].status,'finished');
}

const groupMap={id:'forest',name:'Las',sizeX:20,sizeY:15,portals:[{x:100,y:100,to:'laguna'}]};
const groupGeometry={complete:true,width:640,height:480,blocked:[]};
const groupCatalog={loadMaps:async()=>[groupMap],loadGeometry:async()=>groupGeometry};
const groupBoss=hp=>({...groupBossDefaults,id:'titan',name:'Tytan',image:'assets/ui/moby/buu.webp',maps:[],
 stats:{...Object.fromEntries(groupBossStats.map(k=>[k,0])),hp,attack:1},loot:[{itemId:'zen-bean-red',weight:1,quantity:1}]});
async function tickBoss(now){
 const errors=[];
 await tickGroupBosses(pool,groupCatalog,{now,random:()=>0.5,onError:e=>errors.push(e.message)});
 assert.deepEqual(errors,[]);
}

const fishing=new FishingService(pool,{loadMap:async()=>({npc:[{fisher:true,x:0,y:0}],fishing:[{x:10,y:0}]}),rng:()=>0});

const hunter=new HunterService(pool,{loadMap:async()=>({npc:[{hunterId:'test',x:0,y:0}]})});
hunter.npc=async()=>({rules:{...emptyHunterRules(),...await definition('combat_rules','headhunters')},hunter:{id:'test'}});

// Klucz holds to tabela, w której aktywność coś trzyma; zapytanie po starcie musi zwrócić wiersz ($1 to postać).
const activities={
 'walka na mapie':battle(world,h=>world.start(h.account,h.id,'forest:mob:0')),
 'dungeon':battle(dungeonWorld,async h=>{await place(h,'mountainLake');return dungeonWorld.start(h.account,h.id,'mountainlake:dungeon');}),
 'Wieża Mocy':battle(world,async h=>(await new PowerTowerService(pool).start(h.account,h.id)).battle),
 'World Boss':battle(world,async h=>{
  await pool.query("INSERT INTO world_boss_state(boss_id,map_id,path,since) VALUES('buu','forest','[[100,100],[140,100]]',$1) ON CONFLICT(boss_id) DO UPDATE SET map_id=excluded.map_id,path=excluded.path,since=excluded.since,battle_id=NULL,available_at=0",[Date.now()+3600000]);
  await place(h,'forest');
  return world.start(h.account,h.id,'worldboss:buu');
 },{world_boss_state:'SELECT 1 FROM world_boss_state b JOIN active_world_battles a ON a.id=b.battle_id WHERE a.character_id=$1'}),

 'boss grupowy':{
  holds:{group_boss_state:'SELECT 1 FROM group_boss_state WHERE hp>0',group_boss_damage:'SELECT 1 FROM group_boss_damage WHERE character_id=$1'},
  async start(h){
   await rules('group_bosses',{bosses:[groupBoss(1000000)]});
   const t0=Date.now();
   await tickBoss(t0);
   const [born]=await rows("SELECT x,y FROM group_boss_state WHERE boss_id='titan'");
   await place(h,'forest',born.x,born.y);
   await tickBoss(t0+61000);
   return {t0};
  },
  change:()=>rules('group_bosses',{bosses:[groupBoss(2000000)]}),
  async finish(h,{t0}){
   await pool.query("UPDATE group_boss_state SET hp=0.001 WHERE boss_id='titan'");
   await tickBoss(t0+122000);
   const [reward]=await rows('SELECT boss_id,cycle,items FROM group_boss_rewards WHERE character_id=$1',[h.id]);
   // Druga publikacja: nagroda czeka na odbiór.
   await patch('item','zen-bean-red',{name:'Fasolka po publikacji'});
   await claimGroupBossReward(pool,{characterId:h.id,accountId:h.account,bossId:reward.boss_id,cycle:Number(reward.cycle)});
   assert.equal(await owned(h,'zen-bean-red'),reward.items[0].quantity);
  },
  after:()=>rules('group_bosses',{bosses:[]}),
  alsoHolds:['group_boss_rewards'],
 },

 'sesja ducha':{
  holds:{training_jobs:"SELECT 1 FROM training_jobs WHERE character_id=$1 AND kind='spirit' AND status='active'"},
  hero:fighter,
  start:h=>new SpiritService(pool).start(h.account,h.id,5),
  change:raiseLimit,
  async finish(h){
   await shift('training_jobs',h,'10 minutes');
   await new SpiritService(pool).start(h.account,h.id,5);
   assert.deepEqual((await rows('SELECT status FROM training_jobs WHERE character_id=$1',[h.id])).map(j=>j.status).sort(),['active','completed']);
  },
 },
 'trening atrybutu':{
  holds:{training_jobs:"SELECT 1 FROM training_jobs WHERE character_id=$1 AND kind='attribute' AND status='active'"},
  async start(h){const job=await new TrainingService(pool).start(h.account,h.id,'strength',1);return {id:job.id,reward:job.parameters.reward};},
  change:()=>publish((c,draft)=>c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','training',$2::jsonb) ON CONFLICT(revision_id,kind,definition_id) DO UPDATE SET data=excluded.data",[draft,JSON.stringify({...legacyTrainingRules,hourMultiplier:1.5})])),
  async finish(h,{id,reward}){
   await shift('training_jobs',h,'2 hours');
   const done=await new TrainingService(pool).finish(h.account,h.id,id);
   assert.deepEqual([done.status,done.parameters.reward],['completed',reward]);
  },
 },

 'łowienie':{
  holds:{fishing_sessions:'SELECT 1 FROM fishing_sessions WHERE character_id=$1'},
  async start(h){
   await place(h,'test',0,0);
   await fishing.gift(h.account,h.id);
   await gold(h,100000);
   await fishing.buy(h.account,h.id,{itemId:'przyneta-kukurydza',quantity:100,price:100,operationId:randomUUID()});
   await fishing.start(h.account,h.id);
  },
  async change(){
   const {fish}=await definition('combat_rules','fishing');
   await rules('fishing',{fish:fish.map(f=>({...f,value:f.value+1}))});
  },
  async finish(h){
   await shift('fishing_sessions',h,'200 hours');
   assert.equal((await fishing.read(h.account,h.id)).session.finished,true);
   await fishing.claim(h.account,h.id);
   assert.equal((await rows('SELECT 1 FROM fishing_sessions WHERE character_id=$1',[h.id])).length,0);
  },
 },

 'kucie (nagroda do odbioru)':{
  holds:{craft_attempts:"SELECT 1 FROM craft_attempts WHERE character_id=$1 AND status='pending'"},
  async start(h){
   await gold(h,1000000);
   for(const id of ['smith-chi','smith-ki','smith-ore'])await give(h,id,20);
   for(let i=0;i<20;i++){
    const input={characterId:h.id,accountId:h.account,operationId:randomUUID(),recipeId:'chi'};
    const {recipes}=await listCrafts(pool,input);
    const result=await attemptCraft(pool,{...input,expectedQuote:recipes.find(r=>r.id==='chi').quoteKey});
    if(result.success)return {...input,definitionId:result.definitionId};
   }
   assert.fail('żadna próba kucia się nie udała');
  },
  async change(){
   const data=await definition('recipe','smith-crafting');
   await patch('recipe','smith-crafting',{chi:{...data.chi,chance:50,gold:data.chi.gold*2}});
  },
  async finish(h,{operationId,definitionId}){
   assert.equal((await finishCraft(pool,{characterId:h.id,accountId:h.account,operationId,action:'claim'})).status,'claimed');
   assert.equal(await owned(h,definitionId),1);
  },
 },

 'zadanie fabularne':{
  holds:{character_quest_progress:heldQuest},
  async start(h){
   await place(h,'forest');
   await quests.start(h.account,h.id,'forest-roshi');
   await pool.query("UPDATE character_quest_progress SET step_index=3 WHERE character_id=$1",[h.id]);
  },
  change:()=>questStep('forest-roshi',3,{rewards:[]}),
  async finish(h){
   await quests.claim(h.account,h.id,'forest-roshi',3);
   // Nagroda z wersji, na której zadanie się zaczęło.
   assert.equal(await owned(h,'white-amulet'),1);
   assert.equal((await rows('SELECT step_index,completed FROM character_quest_progress WHERE character_id=$1',[h.id]))[0].completed,true);
  },
 },
 'wieża zadania fabularnego':{
  holds:{character_tower_sessions:'SELECT 1 FROM character_tower_sessions WHERE character_id=$1',character_quest_progress:heldQuest},
  async start(h){
   await place(h,'highTowerForest');
   await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) VALUES($1,'high-tower-journey',$2,10)",[h.id,await publishedRevision()]);
   return quests.climbStart(h.account,h.id,'high-tower-journey',10);
  },
  change:()=>questStep('high-tower-journey',10,{rewards:[]}),
  // Sprawdzamy, że rozpoczęta wspinaczka dalej przyjmuje ruchy; wygranej nie rozgrywamy.
  async finish(h,{sessionId,state}){
   const next=await quests.climbTick(h.account,h.id,'high-tower-journey',10,sessionId,state.tick,[0,0]);
   assert.equal(next.state.tick,state.tick+2);
  },
 },

 'zadania dzienne':{
  holds:{character_daily_activities:'SELECT 1 FROM character_daily_activities WHERE character_id=$1',daily_activity_day_rules:'SELECT 1 FROM daily_activity_day_rules'},
  start:h=>tx(c=>recordDailyActivity(c,{characterId:h.id,kind:'kills',amount:10})),
  async change(){
   const {tasks}=await definition('combat_rules','daily_activities');
   await rules('daily_activities',{tasks:tasks.map(t=>({...t,reward:{...t.reward,items:[{itemId:'smith-symbol',quantity:5}]}}))});
  },
  async finish(h){
   const service=new DailyActivityService(pool),{day}=await service.status(h.account,h.id);
   await service.claim(h.account,h.id,day,0);
   // Dzień trzyma zasady z pierwszego wpisu.
   assert.equal(await owned(h,'smith-symbol'),1);
  },
 },
 'Łowca głów':{
  holds:{character_hunter_quests:'SELECT 1 FROM character_hunter_quests WHERE character_id=$1 AND accepted AND NOT claimed'},
  async start(h){
   await place(h,'test',0,0);
   const input={questId:'poszukiwacz',day:await hunter.today(pool)};
   await hunter.accept(h.account,h.id,'test',input);
   return input;
  },
  async change(){
   const {quests:list}=await definition('combat_rules','headhunters');
   await rules('headhunters',{quests:list.map(q=>q.id==='poszukiwacz'?{...q,pool:q.pool.map(p=>({...p,quantity:p.quantity*5}))}:q)});
  },
  async finish(h,input){
   const [{data}]=await rows('SELECT data FROM character_hunter_quests WHERE character_id=$1 AND quest_id=$2',[h.id,input.questId]);
   await give(h,data.target,data.count);
   await hunter.claim(h.account,h.id,'test',input);
   assert.equal(await owned(h,data.target),0);
  },
 },

 'turniej':{
  holds:{tournaments:'SELECT 1 FROM tournaments WHERE finished_at IS NULL',tournament_entrants:'SELECT 1 FROM tournament_entrants WHERE character_id=$1'},
  hero:fighter,
  async start(h){
   await gold(h,100000);
   await enrollTournament(pool,h.account,h.id,'21-50',{clock:async()=>({day:'2000-01-01',phase:'open'})});
  },
  change:raiseLimit,
  async finish(){
   const {result}=await settleTournament(pool,'2000-01-01','21-50',{clock:async()=>({day:'2000-01-01',phase:'closed'}),random:()=>0.5});
   assert.ok(result.winner);
  },
 },

 'kolejka do gry w karty':{
  holds:{card_queue:'SELECT 1 FROM card_queue WHERE character_id=$1'},
  async players(){const {a,b}=await cardPlayers();return {h:a,b};},
  async start(a,{b}){const now=new Date();await send(a,{action:'queue',deckId:a.deck},now);return {b,now};},
  change:strongerCards,
  async finish(a,{b,now}){
   await send(b,{action:'queue',deckId:b.deck},now);
   await surrender(a,now);
  },
 },
 'zaproszenie do gry w karty':{
  holds:{card_invites:'SELECT 1 FROM card_invites WHERE from_id=$1'},
  async players(){const {a,b}=await cardPlayers();return {h:a,b};},
  async start(a,{b}){const now=new Date();await send(a,{action:'invite',deckId:a.deck,name:b.name},now);return {b,now};},
  change:strongerCards,
  async finish(a,{b,now}){
   const [{id}]=await rows('SELECT id FROM card_invites WHERE from_id=$1',[a.id]);
   await send(b,{action:'accept',inviteId:id,deckId:b.deck},now);
   await surrender(b,now);
  },
 },
 'partia kart':{
  holds:{card_games:"SELECT 1 FROM card_games WHERE (a_id=$1 OR b_id=$1) AND status='active'"},
  async players(){const {a,b}=await cardPlayers();return {h:a,b};},
  async start(a,{b}){
   const now=new Date();
   await send(a,{action:'queue',deckId:a.deck},now);
   await send(b,{action:'queue',deckId:b.deck},now);
   return {b,now};
  },
  change:strongerCards,
  async finish(a,{now}){await surrender(a,now);},
 },

 'oferta na rynku':{
  holds:{market_offers:"SELECT 1 FROM market_offers WHERE seller_id=$1 AND status='open'"},
  async start(h){
   await give(h,'smith-ore',5);
   const [{id}]=await rows("SELECT id FROM inventory_items WHERE character_id=$1 AND definition_id='smith-ore'",[h.id]);
   const list=()=>changeMarket(pool,h.account,h.id,{action:'list',itemId:id,quantity:2,price:1000,operationId:randomUUID()});
   return {bought:(await list()).offerId,cancelled:(await list()).offerId};
  },
  async change(){
   const {commissionBps}=await definition('combat_rules','market_rules');
   await rules('market_rules',{commissionBps:commissionBps+500});
  },
  async finish(h,{bought,cancelled}){
   const buyer=await hero();
   await gold(buyer,100000);
   const sale=await changeMarket(pool,buyer.account,buyer.id,{action:'buy',offerId:bought,operationId:randomUUID()});
   assert.equal(sale.status,'sold');
   // Prowizja z chwili wystawienia.
   const [{commission_bps:bps}]=await rows('SELECT commission_bps FROM market_offers WHERE id=$1',[bought]);
   assert.equal(sale.fee,String(1000*bps/10000));
   assert.equal((await changeMarket(pool,h.account,h.id,{action:'cancel',offerId:cancelled,operationId:randomUUID()})).status,'cancelled');
   assert.equal(await owned(h,'smith-ore'),3);
  },
 },
 'załącznik na poczcie':{
  holds:{character_mail:'SELECT 1 FROM character_mail WHERE recipient_id=$1 AND attachment IS NOT NULL AND claimed_at IS NULL'},
  start:h=>tx(c=>deliverMail(c,{recipientId:h.id,senderLabel:'Test',subject:'Nagroda',body:'',attachment:{definitionId:'zen-bean-red',qualityId:'common',quantity:2}})),
  change:()=>patch('item','zen-bean-red',{name:'Fasolka po zmianie'}),
  async finish(h){
   const [{id}]=await rows('SELECT id FROM character_mail WHERE recipient_id=$1 AND attachment IS NOT NULL',[h.id]);
   await claimMailAttachment(pool,h.account,h.id,id);
   assert.equal(await owned(h,'zen-bean-red'),2);
  },
 },
};

for(const [name,activity] of Object.entries(activities))test('publikacja w trakcie: '+name,async()=>{
 const players=activity.players?await activity.players():{h:await (activity.hero??hero)()};
 const {h}=players;
 const context=await activity.start(h,players);
 for(const [table,sql] of Object.entries(activity.holds))assert.ok((await rows(sql,sql.includes('$1')?[h.id]:[])).length,'start niczego nie zostawił w '+table);
 const before=await publishedRevision();
 await activity.change(h,context);
 assert.notEqual(await publishedRevision(),before,'publikacja w trakcie nie przeszła');
 await activity.finish(h,context);
 // Żaden posiadany przedmiot nie zostaje poza opublikowaną treścią.
 assert.deepEqual(await rows("SELECT definition_id FROM inventory_items i WHERE character_id=$1 AND NOT EXISTS(SELECT 1 FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE d.kind='item' AND d.definition_id=i.definition_id)",[h.id]),[]);
 await activity.after?.();
});

// Tabele, które mają revision_id albo jsonb, a nie trzymają aktywności w toku. Nowa tabela nie trafia tu
// bez powodu: jeśli coś w niej czeka na rozliczenie, dopisz scenariusz do rejestru.
const exempt={
 'sama treść i jej historia publikacji':['content_definitions','content_revisions','content_studio_publication_log','world_editor_head','world_editor_publications','world_editor_revisions'],
 'wersja treści z chwili założenia postaci, nic na niej nie czeka':['characters'],
 'zapis zakończonej operacji (dziennik, pokwitowanie, historia)':['admin_audit','battle_records','battle_reward_claims','character_item_operation_receipts','character_map_pickup_claims','character_rebirths','guild_activity','idempotency_keys','inventory_plan_operations','legacy_test_spirit_history','market_operations','pvp_map_fights','quest_stat_claims','upgrade_attempts'],
 'stan i ustawienia postaci lub gildii, czytane zawsze z aktualną treścią':['character_card_decks','character_combat_layouts','character_rebirth','character_spirit_progress','character_world_settings','guilds','legacy_arena_state'],
 'posiadane przedmioty: publikację w trakcie sprawdzają upgrade-limit-publication-db i studio-published-items-db':['inventory_items','stored_items'],
 'tabela z pierwszej migracji, nieużywana przez grę':['quest_progress'],
};

test('każda tabela, która może trzymać starą treść, ma test „publikacja w trakcie”',async()=>{
 const found=(await rows(`SELECT DISTINCT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
  WHERE n.nspname='public' AND c.relkind IN ('r','p') AND (a.attname LIKE '%revision_id' OR a.atttypid='jsonb'::regtype)`)).map(r=>r.name);
 const covered=new Set(Object.values(activities).flatMap(a=>[...Object.keys(a.holds),...a.alsoHolds??[]]));
 const excused=Object.values(exempt).flat();
 assert.deepEqual(found.filter(t=>!covered.has(t)&&!excused.includes(t)),[],'nowe miejsce na trwający stan: dopisz scenariusz w activities (albo, gdy nic tam nie czeka, powód w exempt)');
 assert.deepEqual(excused.filter(t=>covered.has(t)),[],'tabela jest i w rejestrze, i w zwolnieniach');
 const all=new Set((await rows("SELECT tablename FROM pg_tables WHERE schemaname='public'")).map(r=>r.tablename));
 assert.deepEqual([...covered,...excused].filter(t=>!all.has(t)),[],'wpis o tabeli, której nie ma');
});
