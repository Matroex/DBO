import {unpackKiStore} from './inventory-view.mjs';
// Server-authoritative player transport. Never stores passwords or progression; only the session token, so F5 keeps the player logged in.
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const combatMode=mode=>{if(!['story','pvp'].includes(mode))throw Error('invalid_combat_mode');return mode;};
export const sessionIdleMs=60*60*1000;
// [L40] Podgląd nagrody treningu pamiętamy per postać, atrybut i godziny (serwer liczy go pod blokadą postaci).
// Czyści go każdy zapis gracza i odczyt, który coś rozlicza (duch, trening, walka). Serwer podaje, jak długo wynik jest ważny (validForMs:
// wygasające efekty, przemiana, północ, medytacja), a TTL ogranicza zmiany z zewnątrz: ulepszenia gildii, inną kartę, publikację treści.
export const previewTtlMs=30000;
const settlingRead=/\/(spirit|training|world-battle)$/;
export function createPlayerApi({baseUrl='',fetchImpl=globalThis.fetch,storage=null,now=Date.now,monotonic=()=>performance.now()}={}){
 const key='dboidle_session';
 let token=null,activeAt=0,touchedAt=0;
 try{const saved=JSON.parse(storage?.getItem(key));if(typeof saved?.token==='string'&&now()-saved.activeAt<sessionIdleMs){token=saved.token;activeAt=saved.activeAt;}}catch{}
 const save=()=>{try{if(token)storage?.setItem(key,JSON.stringify({token,activeAt}));else storage?.removeItem(key);}catch{}};
 const expired=()=>!!token&&now()-activeAt>=sessionIdleMs;
 const previews=new Map();
 async function request(path,options={}){
  const stale=((options.method??'GET')!=='GET'&&!path.endsWith('/training/preview')&&path!=='/auth/touch')||settlingRead.test(path);
  // Przed i po: podgląd zapytany w trakcie zapisu mógł policzyć jeszcze stary stan.
  if(stale)previews.clear();
  try{return await send(path,options);}finally{if(stale)previews.clear();}
 }
 async function send(path,{method='GET',body,authenticated=true}={}){
  if(authenticated&&!token)throw Object.assign(Error('unauthorized'),{status:401});
  const response=await fetchImpl(baseUrl.replace(/\/$/,'')+'/api/v1'+path,{method,cache:'no-store',headers:{...(authenticated?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok){
   if(authenticated&&response.status===401){token=null;save();}
   throw Object.assign(Error(data.error??'request_failed'),{status:response.status,retryAfterSeconds:data.retryAfterSeconds});
  }
  return data.kiStore?unpackKiStore(data):data;
 }
 const character=(id,suffix='')=>{if(typeof id!=='string'||!uuid.test(id))throw Error('invalid_character');return '/characters/'+id+suffix;};
 const post=(path,body)=>request(path,{method:'POST',body});
 return {
  authenticated:()=>!!token,
  register:(login,password,email,acceptTerms)=>request('/auth/register',{method:'POST',body:{login,password,acceptTerms,...(email?{email}:{})},authenticated:false}),
  changePassword:(current,password)=>post('/auth/password',{current,password}),
  changeEmail:(password,email)=>post('/auth/email',{password,email}),
  verifyEmail:token=>request('/auth/email/verify',{method:'POST',body:{token},authenticated:false}),
  forgotPassword:email=>request('/auth/password/forgot',{method:'POST',body:{email},authenticated:false}),
  resetPassword:(token,password)=>request('/auth/password/reset',{method:'POST',body:{token,password},authenticated:false}),
  expired,
  // Wywoływane przy akcji gracza (nie przy odpytywaniu w tle); serwer dostaje sygnał najwyżej co 30 s.
  async activity(){
   if(!token||expired())return;
   activeAt=now();save();
   if(activeAt-touchedAt<30000)return;
   touchedAt=activeAt;
   try{await request('/auth/touch',{method:'POST'});}catch{}
  },
  async login(login,password,code){token=null;save();const data=await request('/auth/login',{method:'POST',body:{login,password,game:true,...(code?{code}:{})},authenticated:false});if(typeof data.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(data.token))throw Error('invalid_session');token=data.token;activeAt=touchedAt=now();save();},
  async logout(){try{if(token)await request('/auth/logout',{method:'POST'});}finally{token=null;save();}},
  me:()=>request('/auth/me'),
  searchGmMail:(kind,query)=>post('/gm/mail/search',{kind,query}),
  grantGmItem:input=>post('/gm/items/grant',input),
  getGmInventory:characterId=>post('/gm/inventory/read',{characterId}),
  editGmInventory:input=>post('/gm/inventory/edit',input),
  getGmHistory:characterId=>post('/gm/history',{characterId}),
  getGmStats:characterId=>post('/gm/stats/read',{characterId}),
  setGmStat:input=>post('/gm/stats/set',input),
  runtime:()=>request('/runtime',{authenticated:false}),
  worldBosses:id=>request(character(id,'/world-bosses')),
  groupBosses:id=>request(character(id,'/group-bosses')),
  claimGroupBoss:(id,bossId,cycle)=>post(character(id,'/group-bosses/claim'),{bossId,cycle}),
  travel:id=>request(character(id,'/travel')),
  startTravel:(id,mapId)=>post(character(id,'/travel'),{mapId}),
  cancelTravel:id=>post(character(id,'/travel/cancel')),
  forge:(id,smithId)=>request(character(id,'/forge/'+encodeURIComponent(smithId))),
  forgeExchange:(id,smithId,input)=>post(character(id,'/forge/'+encodeURIComponent(smithId)+'/exchange'),input),
  storage:(id,keeperId)=>request(character(id,'/storage/'+encodeURIComponent(keeperId))),
  storageAction:(id,keeperId,action,input)=>post(character(id,'/storage/'+encodeURIComponent(keeperId)+'/'+action),input),
  elderKai:id=>request(character(id,'/elder-kai/elder-kai')),
  elderKaiAscend:(id,techniqueId)=>post(character(id,'/elder-kai/elder-kai/ascend'),{techniqueId}),
  markTrader:(id,keeperId)=>request(character(id,'/mark-trader/'+encodeURIComponent(keeperId))),
  markTraderAction:(id,keeperId,action,input)=>post(character(id,'/mark-trader/'+encodeURIComponent(keeperId)+'/'+action),input),
  markItem:(id,input)=>post(character(id,'/inventory'),{action:'mark',...input}),
  capsule:id=>request(character(id,'/capsule/own')),
  unqueueTraining:id=>post(character(id,'/training/unqueue'),{}),
  premium:id=>request(character(id,'/premium/own')),
  powerTower:id=>request(character(id,'/power-tower')),
  powerTowerAction:(id,action,input={})=>post(character(id,'/power-tower/'+action),input),
  premiumBuy:(id,input)=>post(character(id,'/premium/own/buy'),input),
  payments:id=>request(character(id,'/payments')),
  checkout:(id,input)=>post(character(id,'/payments/checkout'),input),
  capsuleMove:(id,input)=>post(character(id,'/capsule/own/move'),input),
  hunterStatus:id=>request(character(id,'/hunter-status')),
  hunter:(id,hunterId)=>request(character(id,'/hunter/'+encodeURIComponent(hunterId))),
  hunterAction:(id,hunterId,action,input)=>post(character(id,'/hunter/'+encodeURIComponent(hunterId)+'/'+action),input),
  fishing:id=>request(character(id,'/fishing')),
  fishingAction:(id,action,input)=>post(character(id,'/fishing/'+action),input),
  shop:(id,traderId)=>request(character(id,'/shop/'+encodeURIComponent(traderId))),
  shopBuy:(id,traderId,input)=>post(character(id,'/shop/'+encodeURIComponent(traderId)+'/buy'),input),
  shopSell:(id,traderId,input)=>post(character(id,'/shop/'+encodeURIComponent(traderId)+'/sell'),input),
  gmDestinations:()=>request('/gm/character-tools/destinations'),
  grantGmLevels:input=>post('/gm/character-tools/levels',input),
  setGmProgress:input=>post('/gm/character-tools/progress',input),
  setGmBalance:input=>post('/gm/character-tools/wallet',input),
  gmTeleport:input=>post('/gm/character-tools/teleport',input),
  sendGmMail:input=>post('/gm/mail',input),
  broadcastGmMail:input=>post('/gm/mail/broadcast',input),
  characters:()=>request('/characters'),
  characterSlots:()=>request('/characters/slots'),
  buyCharacterSlot:(payerId,expectedLimit)=>post('/characters/slots',{payerId,expectedLimit}),
  races:()=>request('/characters/races'),
  knowledge:params=>request('/knowledge?'+new URLSearchParams(params)),
  create:(name,raceId,childCode='')=>post('/characters',{name,raceId,childCode}),
  profile:id=>request(character(id)),
  setAvatar:(id,base64)=>request(character(id,'/avatar'),{method:'PUT',body:{base64}}),
  removeAvatar:id=>request(character(id,'/avatar'),{method:'DELETE'}),
  deleteCharacter:(id,name)=>request(character(id),{method:'DELETE',body:{name}}),
  smith:(id,resource,method='GET',body)=>{if(!['upgrades','quality','crafting','plans'].includes(resource)||!['GET','POST'].includes(method))throw Error('invalid_smith_request');return request(character(id,'/'+resource),{method,...(method==='POST'?{body}:{})});},
  combatStats:id=>request(character(id,'/combat-stats')),
  guild:id=>request(character(id,'/guild')),
  chat:(id,channel)=>request(character(id,'/chat/'+channel)),
  chatUnread:(id,seen)=>request(character(id,'/chat/unread?'+new URLSearchParams(seen))),
  mailCounts:id=>request(character(id,'/mail/counts')),
  sendChat:(id,channel,body)=>post(character(id,'/chat/'+channel),{body}),
  moderate:input=>post('/gm/moderation',input),
  gmStaffTitle:input=>post('/gm/staff-title',input),
  setGuildArt:(id,kind,base64)=>request(character(id,'/guild/art/'+kind),{method:'PUT',body:{base64}}),
  removeGuildArt:(id,kind)=>request(character(id,'/guild/art/'+kind),{method:'DELETE'}),
  guildWars:id=>request(character(id,'/guild/wars')),
  declareWar:(id,tag)=>post(character(id,'/guild/wars'),{tag}),
  fightOnMap:(id,opponentId,operationId,instant=false)=>post(character(id,'/pvp'),{opponentId,operationId,...(instant?{instant:true}:{})}),
  createGuild:(id,name,tag,currency,expectedCost)=>post(character(id,'/guild'),{name,tag,currency,expectedCost}),
  guildHq:id=>request(character(id,'/guild/hq')),
  changeGuildHq:(id,body)=>post(character(id,'/guild/hq'),body),
  guildTraining:id=>request(character(id,'/guild/training')),
  changeGuildTraining:(id,body)=>post(character(id,'/guild/training'),body),
  guildTeleport:id=>request(character(id,'/guild/teleport')),
  changeGuildTeleport:(id,body)=>post(character(id,'/guild/teleport'),body),
  guildInvites:id=>request(character(id,'/guild/invites')),
  changeGuildInvite:(id,action,targetId)=>post(character(id,'/guild/invites'),{action,targetId}),
  guildMembers:id=>request(character(id,'/guild/members')),
  changeGuildMember:(id,action,targetId,permissions)=>post(character(id,'/guild/members'),{action,...(targetId?{targetId}:{}),...(permissions?{permissions}:{})}),
  renameInfo:id=>request(character(id,'/rename')),
  rename:(id,name,expectedCost)=>request(character(id,'/rename'),{method:'POST',body:{name,expectedCost}}),
  titles:id=>request(character(id,'/titles')),
  chooseTitle:(id,titleId)=>request(character(id,'/titles'),{method:'POST',body:{titleId}}),
  friends:id=>request(character(id,'/friends')),
  changeFriend:(id,action,targetId)=>request(character(id,'/friends'),{method:'POST',body:{action,targetId}}),
  publicGuild:id=>request('/community/guild/'+encodeURIComponent(id)),
  sendMail:(id,recipientId,subject,body)=>request(character(id,'/mail/send'),{method:'POST',body:{recipientId,subject,body}}),
  sendMailTo:(id,target,subject,body)=>request(character(id,'/mail/send'),{method:'POST',body:{...target,subject,body}}),
  deleteMail:(id,ids)=>post(character(id,'/mail/delete'),{ids}),
  publicProfile:id=>request('/community/profile/'+encodeURIComponent(id)),
  tournament:id=>request(character(id,'/tournament')),
  tournamentBracket:(id,category)=>request(character(id,'/tournament?category='+encodeURIComponent(category))),
  tournamentMatch:(id,tournamentId,round,match)=>request(character(id,'/tournament?'+new URLSearchParams({tournament:tournamentId,round,match}))),
  tournamentResult:(id,tournamentId)=>request(character(id,'/tournament/results/'+encodeURIComponent(tournamentId))),
  enrollTournament:(id,category,expectedRevisionId)=>post(character(id,'/tournament/enroll'),{category,expectedRevisionId}),
  arena:id=>request(character(id,'/arena')),
  refreshArena:(id,operationId)=>post(character(id,'/arena/refresh'),{operationId}),
  fightArena:(id,opponentId,operationId)=>post(character(id,'/arena/fight'),{opponentId,operationId}),
  market:(id,page=1)=>request(character(id,'/market/'+encodeURIComponent(page))),
  changeMarket:(id,input)=>post(character(id,'/market'),input),
  cards:id=>request(character(id,'/cards')),
  changeCards:(id,input)=>post(character(id,'/cards'),input),
  cardGame:id=>request(character(id,'/card-game')),
  playCards:(id,input)=>post(character(id,'/card-game'),input),
  cardRanking:id=>request(character(id,'/card-ranking')),
  ranking:(category,query,page=1)=>post('/community/ranking',{category,query,page}),
  inbox:(id,page=1,kind)=>request(character(id,'/mail/'+(kind?kind+'/':'')+'page/'+encodeURIComponent(page))),
  mailBattle:(id,messageId)=>request(character(id,'/mail/'+encodeURIComponent(messageId)+'/battle')),
  mailThread:(id,messageId)=>request(character(id,'/mail/'+encodeURIComponent(messageId)+'/thread')),
  markMailRead:(id,messageId)=>post(character(id,'/mail/'+encodeURIComponent(messageId)+'/read'),{}),
  claimAllMail:id=>post(character(id,'/mail/claim-all'),{}),
  claimMail:(id,messageId)=>post(character(id,'/mail/'+encodeURIComponent(messageId)+'/claim'),{}),
  sendGuildGroupMail:(id,subject,body,operationId)=>post(character(id,'/guild/group'),{subject,body,operationId}),
  guildActivity:id=>request(character(id,'/guild/activity')),
  guildEconomy:id=>request(character(id,'/guild/economy')),
  dragonBalls:id=>request(character(id,'/dragon-balls')),
  rebirth:id=>request(character(id,'/rebirth')),
  rebirthNow:(id,expectedCount)=>post(character(id,'/rebirth'),{expectedCount}),
  rebirthTree:(id,action,path,node,level)=>post(character(id,'/rebirth/tree'),{action,path,node,level}),
  dragonBallsAction:(id,input)=>post(character(id,'/dragon-balls'),input),
  changeGuildEconomy:(id,input)=>post(character(id,'/guild/economy'),input),
  guildPlanet:id=>request(character(id,'/guild/planet')),
  guildPresence:id=>post(character(id,'/guild/presence'),{}),
  guildNotes:id=>request(character(id,'/guild/notes')),
  saveGuildText:(id,field,text)=>post(character(id,'/guild/notes'),{field,text}),
  skills:id=>request(character(id,'/skills')),
  spendSkill:(id,skillId,expectedRank)=>post(character(id,'/skills'),{skillId,expectedRank}),
  inventory:id=>request(character(id,'/inventory')),
  characterBox:(id,input)=>post(character(id,'/inventory'),input),
  openItem:(id,itemId,operationId,quantity)=>post(character(id,'/inventory'),{action:'open',itemId,operationId,quantity}),
  buySenzu:(id,operationId,expectedPrice,offer)=>post(character(id,'/daily/buy'),{operationId,expectedPrice,offer}),
  kiAction:(id,input)=>post(character(id,'/inventory'),input),
  orbTransfer:(id,itemId,bar)=>post(character(id,'/inventory'),{action:'orbTransfer',itemId,bar}),
  orbUpgrade:(id,itemId)=>post(character(id,'/inventory'),{action:'orbUpgrade',itemId}),
  move:(id,itemId,destination)=>post(character(id,'/inventory'),{action:'move',itemId,destination}),
  destroy:(id,itemId,quantity,expected)=>post(character(id,'/inventory'),{action:'destroy',itemId,quantity,expected}),
  equip:(id,itemId,set,slot)=>post(character(id,'/inventory'),{action:'equip',itemId,set,slot}),
  unequip:(id,set,slot)=>post(character(id,'/inventory'),{action:'unequip',set,slot}),
  daily:id=>request(character(id,'/daily')),
  claimDaily:(id,day,taskId)=>post(character(id,'/daily/claim'),{day,taskId}),
  training:id=>request(character(id,'/training')),
  previewTraining(id,attribute,hours){
   const path=character(id,'/training/preview'),key=path+' '+attribute+' '+hours;
   const saved=previews.get(key);
   // Wiek z obu zegarów: cofnięcie zegara gracza nie zatrzymuje monotonicznego, a ten potrafi stać w uśpieniu.
   if(saved&&Math.max(monotonic()-saved.started,now()-saved.at)<saved.life)return saved.reply;
   const entry={started:monotonic(),at:now(),life:previewTtlMs,reply:post(path,{attribute,hours})};
   previews.set(key,entry);
   entry.reply.then(data=>{entry.life=Math.min(entry.life,data.preview?.validForMs??entry.life);},()=>{if(previews.get(key)===entry)previews.delete(key);});
   return entry.reply;
  },
  startTraining:(id,attribute,hours)=>post(character(id,'/training/start'),{attribute,hours}),
  finishTraining:(id,jobId,cancel=false)=>post(character(id,'/training/'+(cancel?'cancel':'claim')),{jobId}),
  spirit:id=>request(character(id,'/spirit')),
  startSpirit:(id,minutes)=>post(character(id,'/spirit/start'),{minutes}),
  cancelSpirit:id=>post(character(id,'/spirit/cancel'),{}),
  techniques:id=>request(character(id,'/techniques')),
  particles:id=>request(character(id,'/particles')),
  quickSlots:id=>request(character(id,'/quick-slots')),
  setTransformation:(id,techniqueId,action)=>post(character(id,'/transformations'),{techniqueId,action}),
  upgradeTechnique:(id,techniqueId,expectedRank,expectedRevisionId)=>post(character(id,'/techniques'),{techniqueId,expectedRank,expectedRevisionId}),
  buyFormBonus:(id,techniqueId,bonusId,expectedRank,expectedRevisionId)=>post(character(id,'/techniques'),{techniqueId,bonusId,expectedRank,expectedRevisionId}),
  combatLayout:(id,mode)=>request(character(id,'/combat-layout/'+combatMode(mode))),
  saveCombatLayout:(id,mode,moves)=>post(character(id,'/combat-layout/'+combatMode(mode)),{moves}),
  worldSettings:id=>request(character(id,'/world-settings')),
  saveWorldSettings:(id,settings)=>post(character(id,'/world-settings'),settings),
  battle:id=>request(character(id,'/world-battle')),
  stepManualTower:(id,battleId,expectedTick,inputs,loadout)=>post(character(id,'/world-battle/dungeon-step'),{battleId,expectedTick,inputs,...loadout&&{loadout}}),
  startBattle:(id,encounterId)=>post(character(id,'/world-battle/start'),{encounterId}),
  useBattleBean:(id,battleId,color,operationId)=>post(character(id,'/world-battle/bean'),{battleId,color,operationId}),
  settleBattle:(id,battleId)=>post(character(id,'/world-battle/settle'),{battleId}),
  stopBattle:(id,battleId)=>post(character(id,'/world-battle/stop'),{battleId}),
  claimBattle:(id,battleId,sell=[])=>post(character(id,'/world-battle/claim'),{battleId,sell}),
  worldMap:id=>request(character(id,'/world-map')),
  worldPresence:id=>post(character(id,'/world-presence'),{}),
  position:id=>request(character(id,'/world-position')),
  moveWorld:(id,x,y)=>post(character(id,'/world-position/move'),{x,y}),
  walkWorld:(id,dx,dy)=>post(character(id,'/world-position/move'),{dx,dy}),
  portal:(id,portalId)=>post(character(id,'/world-position/portal'),{portalId}),
  quests:id=>request(character(id,'/quests')),
  questCatalog:id=>request(character(id,'/quests/catalog')),
  gameStart:(id,questId,expectedStep)=>post(character(id,'/quests/game-start'),{questId,expectedStep}),
  gameTick:(id,questId,expectedStep,sessionId,expectedTick,inputs)=>post(character(id,'/quests/game-tick'),{questId,expectedStep,sessionId,expectedTick,inputs}),
  climbStart:(id,questId,expectedStep)=>post(character(id,'/quests/climb-start'),{questId,expectedStep}),
  climbTick:(id,questId,expectedStep,sessionId,expectedTick,inputs)=>post(character(id,'/quests/climb-tick'),{questId,expectedStep,sessionId,expectedTick,inputs}),
  pickups:id=>request(character(id,'/quests/pickups')),
  pickup:(id,pickupId)=>post(character(id,'/quests/pickup'),{pickupId}),
  ascension:id=>request(character(id,'/quests/ascension')),
  questUpgradeCandidates:(id,questId,expectedStep)=>post(character(id,'/quests/upgrade-candidates'),{questId,expectedStep}),
  startQuest:(id,questId)=>post(character(id,'/quests/start'),{questId}),
  claimQuest:(id,questId,expectedStep,itemId,choice)=>post(character(id,'/quests/claim'),{questId,expectedStep,...(itemId?{itemId}:{}),...(choice?{choice}:{})}),
  fightQuest:(id,questId,expectedStep)=>post(character(id,'/quests/fight'),{questId,expectedStep}),
  async worldSnapshot(id,settled){
   let battle=null;
   try{
    battle=(await this.battle(id)).battle;
    await settled;
    // Wszystko naraz: po kolei każde zapytanie dokładało opóźnienie sieci (np. po przejściu portalem).
    const [position,quests,map,catalog,pickups]=await Promise.all([this.position(id),this.quests(id),this.worldMap(id),this.questCatalog(id),this.pickups(id)]);
    return {available:true,battle,position:position.position,quests:quests.quests,map:map.map,catalog:catalog.catalog??[],pickups:pickups.pickups??[]};
   }catch(e){
    if(e.status!==404)throw e;
    return {available:false,battle,position:null,quests:[]};
   }
  },
  // Komplet do odświeżenia ekranu: dane postaci i świat.
  // Odczyty misji nie czekają na blokadę postaci, więc świat pytamy dopiero po rozliczeniach, które dopisują ich postęp.
  // Rozliczają: duch (GET /spirit) i trening z kolejką (GET /training), po kolei.
  load(id){
   const spirit=this.spirit(id),training=spirit.then(()=>this.training(id));
   return Promise.all([this.snapshot(id,spirit,training),this.worldSnapshot(id,training)]);
  },
  async snapshot(id,settling=this.spirit(id),training){
   // Spirit status can settle elapsed learning and mutate persisted bonuses. Read other panels afterwards.
   const spirit=await settling;
   const [profile,inventory,job,combat,skills]=await Promise.all([this.profile(id),this.inventory(id),training??this.training(id),this.combatStats(id),this.skills(id)]);
   return {profile,inventory,training:job.job,spirit,combat,skills};
  }
 };
}
